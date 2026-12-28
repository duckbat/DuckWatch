export const museumLabel = {
  small: 'px-2 pt-1.5 pb-2 text-[12px]',
  large: 'px-2.5 pt-2 pb-2.5 text-[13.5px]',
  brand: 'block truncate font-bold',
  materials: 'block truncate text-[12px]',
  fine: 'block truncate text-[11px] text-ink-2',
};

export const scrollRow = {
  /** See-through like the header, a little whiter to stay readable over a dark watch. At the middle of the canvases. */
  button:
    'absolute z-2 grid size-11 -translate-y-1/2 place-items-center bg-white/75 text-ink shadow-[0_1px_0_#d3d0c8,0_5px_9px_-3px_rgb(60_44_20/0.3)] backdrop-blur-xl backdrop-saturate-150 hover:text-accent-text max-[760px]:hidden',
  row: 'grid snap-x snap-mandatory grid-flow-col gap-5 overflow-x-auto scroll-smooth pt-1.5 pb-4 [scrollbar-width:none] *:snap-start max-[760px]:gap-3.5 [&::-webkit-scrollbar]:hidden',
  large: 'auto-cols-[200px] max-[760px]:auto-cols-[160px]',
  small: 'auto-cols-[150px] max-[760px]:auto-cols-[124px]',
};

export const watchCanvas = {
  /** Woven white canvas, whiter than the page. The picture has far more detail than shows here, for zooming in. */
  cloth: 'overflow-clip bg-[#fdfdfc] bg-[url(/canvas.avif)] bg-size-[360px]',
  /** The picture of a frame has a margin with its shadow on the wall: 24 px beside and 40 px below a card of 300 by 364. */
  framePicture: 'pointer-events-none absolute -inset-x-[8%] top-0 -bottom-[11%] bg-size-[100%_100%]',
  bare: 'absolute inset-0 rounded-[3px]',
  bareEdge:
    'pointer-events-none absolute inset-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(90_70_30/0.08),inset_0_-10px_14px_-12px_rgb(90_70_30/0.22),0_1px_2px_rgb(60_44_20/0.12),0_22px_34px_-18px_rgb(60_44_20/0.32)]',
  photo: 'absolute inset-0 m-auto p-0',
};

export const watchCard = {
  focusRing: 'rounded-xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent-strong',
  canvasButton: 'group block w-full min-w-0 self-start p-0 text-left text-inherit',
  lift: 'transition-transform duration-300 ease-out group-hover:-translate-y-1 motion-reduce:transition-none',
  recentCanvas: 'h-[168px] max-[760px]:h-[140px]',
  smallCanvas: 'h-[224px] max-[760px]:h-[180px]',
  canvas: 'h-[270px] max-[760px]:h-[200px]',
  label: 'mt-4 w-[calc(100%-14px)]',
  framedLabel:
    'mt-7 w-[calc(100%-40px)] transition-opacity duration-300 in-data-behind:opacity-0 max-[760px]:mt-5 max-[760px]:w-full max-[760px]:[&>strong]:pr-7',
  facts: 'block whitespace-normal *:whitespace-nowrap',
  market: 'mt-1 block truncate',
  noPrice: 'mt-1 block font-medium text-ink',
  /** Next to the label of a framed canvas: the height of the canvas, then the gap above the label. */
  favorite:
    'top-[calc(100cqw*364/300+30px)] -right-2 transition-opacity duration-300 in-data-behind:opacity-0 max-[760px]:top-[calc(100cqw*364/300+15px)] max-[760px]:-right-1',
};

export const watchPhoto = {
  cutout: 'absolute inset-0 size-full scale-[1.03] object-contain',
  icon: 'size-[64%] [&_*]:[vector-effect:non-scaling-stroke]',
  missing: 'absolute inset-0 grid place-items-center text-muted',
  frame: 'grid place-items-center [container-type:size]',
  photo: 'size-full object-contain px-[26px] py-[17px] mix-blend-multiply',
  credit: 'absolute bottom-1 left-2 text-[7px] text-muted',
};
