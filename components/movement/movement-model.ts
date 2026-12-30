import { BufferAttribute, BufferGeometry } from 'three';

type Vec3 = [number, number, number];

export type Carrier = 'base' | 'gallery' | 'cage3' | 'cage2' | 'cage1' | 'escape' | 'fork' | 'balance';
/** What it takes to draw a part. */
export type Drawn = {
  name: string;
  shape: string;
  /** The point of the shape that goes to `at`. */
  pivot: Vec3;
  at: Vec3;
  /** A coil that stands up: from and to which height, and how many times it goes round. */
  helix?: Vec3;
  /** Inner and outer radius of a flat hairspring, if not those of the 3235. */
  coil?: [number, number];
  /** What carries it in a tourbillon, and where its own z axis points there, if not up. */
  on?: Carrier;
  axis?: '-x';
  /** On the escape wheel: how often it turns for each turn of that wheel, if it only runs along with it. */
  turns?: number;
};
/** One thing that moves on its own. Places are in millimetres, seen from the back: x right, y to the balance, z up. */
export type Part = Drawn & {
  /** What a visitor reads when pointing at it. */
  label: string;
  /** The system it belongs to, and what it does there. */
  group: string;
  about: string;
  /** When it comes off, from 0 (first) to 1 (last), and how far along the axis. */
  order: number;
  lift: number;
  /** Where it goes sideways as it comes off: the stem is pulled out. */
  slide?: [number, number];
  /** Its place on the page, x and y from the middle and its turn in degrees, and when it goes there. */
  wide: Vec3;
  tall: Vec3;
  layOrder: number;
  /** 1 lies the way it was seen in the movement, -1 on its back, like the dial. */
  face: 1 | -1;
  /** Degrees its top leans towards the viewer when it is seen by itself, for a part whose best side is its end. */
  tip?: number;
  /** Its lowest point from the pivot, and half its width and height, all as it lies. */
  under: number;
  half: [number, number];
  /** Degrees it swings with the balance. */
  swing?: number;
  /** Degrees the hairspring's inner end is wound. */
  wind?: number;
  /** Degrees the pallet fork tips over with every beat. */
  fork?: number;
  /** Degrees a wheel moves with every beat. */
  step?: number;
  /** Degrees it turns in a second of the chronograph, which starts from zero when the movement is first shown. */
  chrono?: number;
  /** Degrees it turns for a degree of the rotor: with it both ways, or always the same way round. */
  rotor?: number;
  wound?: number;
  /** Which way its heavy side points, in degrees. */
  heavy?: number;
  /** Degrees it jumps once a day. */
  jump?: number;
};
export type Chapter = { from: number; title: string; text: string };
type Layout = { width: number; height: number };
/** What a model file holds for the scene. */
export type Drawing<P extends Drawn = Drawn> = {
  parts: P[];
  finishes: number[][];
  /** Brightness of the studio in every direction, in hundredths: see studioFragment. */
  light: { size: number; values: number[] };
  geometries: Map<string, BufferGeometry>;
};
export type Model = Drawing<Part> & {
  groups: string[];
  chapters: Chapter[];
  /** What the hands and the date window were built to show: seconds since midnight, and the day of the month. */
  shown: { time: number; date: number };
  /** Width of the whole movement. */
  whole: number;
  layouts: { wide: Layout; tall: Layout };
  /** For one unlike the usual pallet fork at 8 beats a second: two wheels that push in turn, or a co-axial wheel. */
  escapement?: 'twin' | 'coaxial';
  /** The way of the power, as points on one part after the other, measured from where the part sits. */
  flow: { part: string; points: Vec3[] }[];
};

const STEP = 1 / 2000; // mm

/** Reads the file ../movement-maker/pack.mjs writes: columns of differences, low and high bytes apart. */
export async function loadModel<M extends Drawing = Model>(url: string, signal?: AbortSignal): Promise<M> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`Movement model: ${response.status}`);
  const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(plain).arrayBuffer();
  const jsonSize = new DataView(buffer).getUint32(0, true);
  const { shapes, vertices, indices, ...head } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, jsonSize)),
  );
  let at = 4 + jsonSize;
  const column = (count: number) => {
    const bytes = new Uint8Array(buffer, at, count * 3);
    at += count * 3;
    const values = new Int32Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      const z = bytes[i] | (bytes[i + count] << 8) | (bytes[i + 2 * count] << 16);
      value += z & 1 ? -(z + 1) / 2 : z / 2;
      values[i] = value;
    }
    return values;
  };
  const [x, y, z, u, v, finish] = Array.from({ length: 6 }, () => column(vertices));
  const index = column(indices);

  const geometries = new Map<string, BufferGeometry>();
  for (const [name, [start, count, first, length]] of Object.entries(shapes as Record<string, number[]>)) {
    const position = new Float32Array(count * 3);
    const normal = new Int16Array(count * 4);
    for (let i = 0; i < count; i++) {
      const from = start + i;
      position[i * 3] = x[from] * STEP;
      position[i * 3 + 1] = y[from] * STEP;
      position[i * 3 + 2] = z[from] * STEP;
      // Two numbers for a direction: an octahedron folded open.
      let nx = (u[from] - 2048) / 2047;
      let ny = (v[from] - 2048) / 2047;
      const nz = 1 - Math.abs(nx) - Math.abs(ny);
      if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1)];
      const l = 32767 / Math.hypot(nx, ny, nz);
      normal[i * 4] = nx * l;
      normal[i * 4 + 1] = ny * l;
      normal[i * 4 + 2] = nz * l;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('finish', new BufferAttribute(new Uint8Array(finish.subarray(start, start + count)), 1));
    const own = index.subarray(first, first + length);
    geometry.setIndex(new BufferAttribute(count < 65536 ? new Uint16Array(own) : new Uint32Array(own), 1));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    geometries.set(name, geometry);
  }
  return { ...head, geometries };
}
