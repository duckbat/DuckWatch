import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DataTexture,
  FloatType,
  FramebufferTexture,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RedFormat,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Drawing, Drawn, Part } from './movement-model';
import {
  blurFragment,
  copyFragment,
  depthFragment,
  depthVertex,
  dotFragment,
  dotVertex,
  FINISHES,
  floorFragment,
  glowFragment,
  haloFragment,
  metalFragment,
  metalVertex,
  nameFragment,
  occlusionFragment,
  screenVertex,
  shadeFragment,
  shadeVertex,
  smoothFragment,
  studioFragment,
} from './movement-shader';

/**
 * fade: 1 is fully there. through: like glass over the others, as strong as its fade. held: drawn over all others, which
 * are fading around it.
 */
export type Piece<P extends Drawn = Part> = {
  part: P;
  body: Group;
  coil: Vector4;
  fade: { value: number };
  through: boolean;
  held: boolean;
};

/**
 * How sharp the picture is: the most pixels it has, all in all and for one of CSS, and the share of them the shading in
 * corners is worked out for. The fine one is for machines that keep up with it.
 */
const PLAIN = { pixels: 3_600_000, ratio: 2, corners: 0.5 };
const FINE = { pixels: 6_000_000, ratio: 3, corners: 1 };
/** How many pictures make the one shown when nothing moves, each off by a part of a pixel. */
const SHOTS = 16;
/** How far lume lights up what is around it, in millimetres of the movement. */
const HALO = 1.1;
/** How far away other parts still take light from a point, in millimetres of the movement, and at most in CSS pixels. */
const REACH = 3;
const WIDEST = 250;
/** Written where there is no part: further away than any. */
const NOTHING = new Color(1e4, 0, 0);
const FOV = 24;
/** How many dots show the power on its way, in how many groups with a tail, and their least size in CSS pixels. */
const DOTS = 168;
const GROUPS = 7;
const DOT = 7;
/** Distance of the camera from the page, in millimetres. */
export const DISTANCE = 120;
/** The layers of the picture. */
const REST = 0;
const HELD = 1;
const THROUGH = 2;

/** Draws the movement over the page. The page itself is the table the parts lie on, at z = 0. */
export function createScene<P extends Drawn>(canvas: HTMLCanvasElement, model: Drawing<P>) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.autoClear = false;
  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const camera = new PerspectiveCamera(FOV, 1, 40, 260);
  camera.position.z = DISTANCE;

  const finishes = Array.from({ length: FINISHES * 3 }, () => new Vector4());
  model.finishes.forEach((f, i) => {
    for (let k = 0; k < 3; k++) finishes[i * 3 + k].fromArray(f, k * 4);
  });
  const target = (options: ConstructorParameters<typeof WebGLRenderTarget>[2]) =>
    new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
      ...options,
    });
  // Half floats store a height in steps, which show as stripes in the shading once it is looked at from close by.
  const type = renderer.extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType;
  const depths = target({ type, format: RedFormat, depthBuffer: true });
  const occlusion = target({ type, format: RGFormat });
  const smoothed = target({ type, format: RGFormat });
  const shades = [0, 1].map(() => target({ depthBuffer: true, minFilter: undefined, magFilter: undefined }));
  shades.forEach((s) => s.setSize(512, 512));

  const studio = new WebGLRenderTarget(256, 256, {
    type: HalfFloatType,
    format: RedFormat,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  const screen = { value: new Vector2() };
  const exposure = { value: 1 };
  const night = { value: 0 };
  const shot = { value: 0 };
  const lens = { value: new Vector4() };
  const middle = { value: DISTANCE - 14 };

  const pieces = new Map<string, Piece<P>>();
  type Look = 'metal' | 'depth' | 'shade' | 'name' | 'glow';
  const meshes: ({ mesh: Mesh; piece: Piece<P> } & Record<Look, ShaderMaterial>)[] = [];
  const still = new Vector4(0, 0, 0, 0);
  const depthPlain = new ShaderMaterial({
    vertexShader: depthVertex,
    fragmentShader: depthFragment,
    uniforms: { coil: { value: still }, middle },
    blending: NoBlending,
  });
  const shadePlain = new ShaderMaterial({
    vertexShader: shadeVertex,
    fragmentShader: shadeFragment,
    uniforms: { coil: { value: still } },
    blending: NoBlending,
  });
  const copy = (m: ShaderMaterial, coil: Vector4) => {
    const own = m.clone();
    own.uniforms = { ...m.uniforms, coil: { value: coil } };
    return own;
  };
  model.parts.forEach((part, i) => {
    const body = new Group();
    const { helix } = part;
    const winds = part.shape === 'hairspring' || !!helix;
    // Where its coils begin and end, in millimetres from the balance staff, or in height if they stand up.
    const coil = helix
      ? new Vector4(helix[0], helix[1], 0, helix[2])
      : winds
        ? new Vector4(...(part.coil ?? [0.55, 2.67]), 0, 0)
        : new Vector4(0, 0, 0, 0);
    const fade = { value: 1 };
    const metal = new ShaderMaterial({
      vertexShader: metalVertex,
      fragmentShader: metalFragment,
      uniforms: {
        coil: { value: coil },
        middle,
        finishes: { value: finishes },
        turn: { value: new Matrix3() },
        occlusion: { value: smoothed.texture },
        studio: { value: studio.texture },
        screen,
        exposure,
        night,
        shot,
        fade,
      },
      blending: NoBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    const mesh = new Mesh(model.geometries.get(part.shape), metal);
    mesh.position.fromArray(part.pivot).negate();
    body.position.fromArray(part.at);
    body.add(mesh);
    root.add(body);
    const piece = { part, body, coil, fade, through: false, held: false };
    pieces.set(part.name, piece);
    meshes.push({
      mesh,
      piece,
      metal,
      depth: winds ? copy(depthPlain, coil) : depthPlain,
      shade: winds ? copy(shadePlain, coil) : shadePlain,
      name: new ShaderMaterial({
        vertexShader: depthVertex,
        fragmentShader: nameFragment,
        uniforms: { coil: { value: coil }, middle, name: { value: i + 1 } },
        blending: NoBlending,
      }),
      glow: new ShaderMaterial({
        vertexShader: metalVertex,
        fragmentShader: glowFragment,
        uniforms: { coil: { value: coil }, middle, finishes: { value: finishes }, fade },
        blending: NoBlending,
      }),
    });
  });

  // Passes over the whole picture.
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  const stage = new Scene();
  stage.add(quad);
  const pass = (fragmentShader: string, uniforms: ShaderMaterial['uniforms']) =>
    new ShaderMaterial({
      vertexShader: screenVertex,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
  const size = { value: new Vector2() };
  const widest = { value: 1 };
  const occlude = pass(occlusionFragment, { depths: { value: depths.texture }, size, lens, middle, shot, widest });
  const even = pass(smoothFragment, { source: { value: occlusion.texture }, size });
  const blur = pass(blurFragment, { source: { value: null }, stepBy: { value: new Vector2() } });
  const run = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(stage, flat);
  };

  const { size: cells, values } = model.light;
  const light = new DataTexture(new Uint8Array(values), cells, cells, RedFormat);
  light.needsUpdate = true;
  const setUp = pass(studioFragment, { light: { value: light }, cells: { value: cells } });
  run(setUp, studio);

  const above = new OrthographicCamera(-40, 40, 40, -40, 1, 300);
  above.position.z = 200;
  above.layers.enable(THROUGH);
  const floor = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: floorFragment,
      uniforms: { source: { value: shades[0].texture }, strength: { value: 1 }, night },
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  const ground = new Scene();
  ground.add(floor);

  const toView = new Matrix4();
  const spot = new Vector3();
  const wear = (look: Look) => {
    for (const m of meshes) m.mesh.material = m[look];
  };
  const show = (layer: number) => {
    camera.layers.set(layer);
    renderer.render(scene, camera);
  };
  /** Which layers have parts in them. */
  const sort = () => {
    const filled = [false, false, false];
    for (const { mesh, piece } of meshes) {
      const layer = piece.held ? HELD : piece.through ? THROUGH : REST;
      mesh.layers.set(layer);
      if (piece.fade.value > 0) filled[layer] = true;
    }
    return filled;
  };
  /** Draws the parts into the current target, the held ones over the others. */
  const draw = (look: Look) => {
    const [rest, held, through] = sort();
    // Only what is seen gets the costly metal.
    if (rest && look === 'metal') cover(REST);
    wear(look);
    if (rest) show(REST);
    // Parts seen through hide nothing, unless there is nothing else.
    if (through && look === 'metal') showThrough();
    else if (through && !rest) show(THROUGH);
    if (held) {
      renderer.clearDepth();
      if (look === 'metal') cover(HELD);
      wear(look);
      show(HELD);
    }
  };
  /** Marks how near the nearest parts of a layer are, and draws nothing. */
  const cover = (layer: number) => {
    for (const { depth } of meshes) {
      depth.colorWrite = false;
      depth.polygonOffset = true;
      depth.polygonOffsetFactor = depth.polygonOffsetUnits = 1;
    }
    wear('depth');
    show(layer);
    for (const { depth } of meshes) {
      depth.colorWrite = true;
      depth.polygonOffset = false;
    }
  };
  /** Only the nearest of them, as one thin layer over the solid parts. */
  const showThrough = () => {
    cover(THROUGH);
    for (const m of meshes) m.metal.blending = CustomBlending;
    wear('metal');
    show(THROUGH);
    for (const m of meshes) m.metal.blending = NoBlending;
  };

  // The power on its way, drawn over everything.
  const dots = new Points(
    new BufferGeometry(),
    new ShaderMaterial({
      vertexShader: dotVertex,
      fragmentShader: dotFragment,
      uniforms: { dot: { value: 1 }, strength: { value: 0 } },
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  dots.geometry.setAttribute('position', new BufferAttribute(new Float32Array(DOTS * 3), 3));
  const perGroup = DOTS / GROUPS;
  dots.geometry.setAttribute(
    'bright',
    new BufferAttribute(
      new Float32Array(DOTS).map((_, i) => ((i % perGroup) / perGroup) ** 1.6),
      1,
    ),
  );
  dots.frustumCulled = false;
  const power = new Scene();
  power.add(dots);
  const spotted = new WebGLRenderTarget(1, 1);
  const pixel = new Uint8Array(4);
  let broken = '';
  renderer.debug.onShaderError = (gl, _, vertex, fragment) => {
    broken = gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment) || 'does not link';
  };
  let width = 1;
  let height = 1;
  let detail = PLAIN;

  // The light around the lume, a quarter as sharp as the picture.
  const glows = [0, 1].map(() => target({ depthBuffer: true, minFilter: undefined, magFilter: undefined }));
  const adds = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor };
  const halo = pass(haloFragment, { source: { value: glows[0].texture }, night });
  Object.assign(halo, adds);
  const blurred = ([from, to]: WebGLRenderTarget[], x: number, y: number) => {
    blur.uniforms.source.value = from.texture;
    blur.uniforms.stepBy.value.set(x, 0);
    run(blur, to);
    blur.uniforms.source.value = to.texture;
    blur.uniforms.stepBy.value.set(0, y);
    run(blur, from);
  };

  // Pictures of the same moment, added up.
  let taken = 0;
  let last = new FramebufferTexture(1, 1);
  const sum = target({});
  const add = pass(copyFragment, { source: { value: last }, strength: { value: 1 } });
  Object.assign(add, adds);
  const average = pass(copyFragment, { source: { value: sum.texture }, strength: { value: 1 } });

  return {
    pieces,
    root,
    exposure,
    /** How dark it is, 0 to 1. */
    night,
    shadow: floor.material.uniforms.strength as { value: number },
    /** Millimetres that fit the canvas at the height of the page, and how many of them a pixel is. */
    view: new Vector2(),
    pixel: 1,
    /** The dots of the power, and how clearly they show. */
    dots: dots.geometry.attributes.position as BufferAttribute,
    power: dots.material.uniforms.strength as { value: number },
    /** Size of a dot in millimetres. */
    dot: 1,
    /** The graphics chip forgets the light when it is reset. */
    relight: () => run(setUp, studio),
    /** Whether the picture is as sharp as it gets. Takes effect with the next `resize`. */
    get fine() {
      return detail === FINE;
    },
    set fine(on: boolean) {
      detail = on ? FINE : PLAIN;
    },
    resize(cssWidth: number, cssHeight: number, ratio = Math.min(detail.ratio, devicePixelRatio)) {
      const limit = Math.sqrt(detail.pixels / (cssWidth * cssHeight));
      renderer.setPixelRatio(Math.min(ratio, limit));
      renderer.setSize(cssWidth, cssHeight, false);
      renderer.getDrawingBufferSize(screen.value);
      width = Math.ceil(screen.value.x * detail.corners);
      height = Math.ceil(screen.value.y * detail.corners);
      for (const t of [depths, occlusion, smoothed]) t.setSize(width, height);
      for (const t of glows) t.setSize(Math.ceil(screen.value.x / 4), Math.ceil(screen.value.y / 4));
      taken = 0;
      size.value.set(width, height);
      widest.value = (WIDEST * height) / cssHeight;
      camera.aspect = cssWidth / cssHeight;
      const y = Math.tan((FOV * Math.PI) / 360);
      this.aim();
      this.view.set(2 * y * camera.aspect * DISTANCE, 2 * y * DISTANCE);
      this.pixel = this.view.y / cssHeight;
    },
    /** Shows the picture this many times larger, with the camera moved sideways by x, y millimetres. */
    aim(zoom = camera.zoom, x = camera.position.x, y = camera.position.y) {
      camera.zoom = zoom;
      camera.position.set(x, y, DISTANCE);
      camera.updateProjectionMatrix();
      const reach = Math.tan((FOV * Math.PI) / 360) / zoom;
      lens.value.set(reach * camera.aspect, reach, height / 2 / reach, lens.value.w);
    },
    /**
     * While nothing moves: adds another picture, off by a part of a pixel, and shows the average of all so far. Returns
     * whether there was one left to add.
     */
    refine() {
      if (taken === SHOTS) return false;
      const { x: w, y: h } = screen.value;
      if (last.image.width !== w || last.image.height !== h) {
        last.dispose();
        last = new FramebufferTexture(w, h);
        add.uniforms.source.value = last;
        sum.setSize(w, h);
      }
      const shots = taken;
      // Steps that cover the pixel evenly, however many there are. The first is right in its middle.
      const off = (by: number) => ((0.5 + shots * by) % 1) - 0.5;
      camera.setViewOffset(w, h, off(0.7548777), off(0.5698403), w, h);
      shot.value = shots;
      this.render();
      shot.value = 0;
      camera.clearViewOffset();
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(last);
      if (!shots) {
        renderer.setRenderTarget(sum);
        renderer.clear();
      }
      run(add, sum);
      taken = shots + 1;
      average.uniforms.strength.value = 1 / taken;
      run(average, null);
      return true;
    },
    render() {
      taken = 0;
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      let scale = 0;
      for (const { mesh, metal } of meshes) {
        scale = Math.max(scale, mesh.matrixWorld.getMaxScaleOnAxis());
        toView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
        metal.uniforms.turn.value.setFromMatrix4(toView);
      }
      lens.value.w = REACH * scale;
      renderer.setRenderTarget(depths);
      renderer.setClearColor(NOTHING, 1);
      renderer.clear();
      renderer.setClearColor(0, 0);
      draw('depth');
      run(occlude, occlusion);
      run(even, smoothed);

      if (floor.material.uniforms.strength.value > 0) {
        // Seen a little past the edges, so a shadow does not end where the picture does.
        const w = this.view.x * 1.25;
        const h = this.view.y * 1.25;
        Object.assign(above, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
        above.updateProjectionMatrix();
        spot.set(-2.2, 2.6, 0).multiplyScalar(0.22);
        floor.position.set(-spot.x, -spot.y, 0);
        floor.scale.set(w, h, 1);
        wear('shade');
        renderer.setRenderTarget(shades[0]);
        renderer.clear();
        renderer.render(scene, above);
        const reach = 2.6 / 12;
        blurred(shades, reach / w, reach / h);
      }
      if (night.value) {
        renderer.setRenderTarget(glows[0]);
        renderer.clear();
        draw('glow');
        const reach = (HALO / 5) * scale * camera.zoom;
        blurred(glows, reach / this.view.x, reach / this.view.y);
      }

      renderer.setRenderTarget(null);
      renderer.clear();
      camera.layers.set(REST);
      if (floor.material.uniforms.strength.value > 0) renderer.render(ground, camera);
      draw('metal');
      if (dots.material.uniforms.strength.value > 0) {
        const zoom = Math.min(camera.zoom, Math.sqrt(camera.zoom));
        const across = Math.max(DOT, (this.dot / this.pixel) * zoom);
        dots.material.uniforms.dot.value = across * renderer.getPixelRatio();
        camera.layers.set(REST);
        renderer.render(power, camera);
      }
      if (night.value) run(halo, null);
      if (broken) throw new Error(`Movement shader: ${broken}`);
    },
    /** The part seen at this point of the canvas, in CSS pixels from its upper left corner. */
    partAt(x: number, y: number) {
      camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, x, y, 1, 1);
      renderer.setRenderTarget(spotted);
      renderer.clear();
      draw('name');
      renderer.readRenderTargetPixels(spotted, 0, 0, 1, 1, pixel);
      // Glass is only met where nothing solid is behind it.
      if (!pixel[0] && sort()[THROUGH]) {
        show(THROUGH);
        renderer.readRenderTargetPixels(spotted, 0, 0, 1, 1, pixel);
      }
      camera.clearViewOffset();
      return model.parts[pixel[0] - 1] ?? null;
    },
    dispose() {
      for (const g of model.geometries.values()) g.dispose();
      for (const m of meshes) for (const look of [m.metal, m.depth, m.shade, m.name, m.glow]) look.dispose();
      dots.geometry.dispose();
      dots.material.dispose();
      for (const t of [depths, occlusion, smoothed, ...shades, ...glows, sum, last, studio, spotted]) t.dispose();
      light.dispose();
      renderer.dispose();
      // A canvas that stays, as after an edit in development, is drawn on again.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
export type MovementScene = ReturnType<typeof createScene<Part>>;
