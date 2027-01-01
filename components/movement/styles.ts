import { cardShadow, cn, ui } from '../ui/styles';

export const movementCaption = {
  caption:
    'pointer-events-none absolute inset-x-[max(32px,calc(50vw-608px))] bottom-7 grid grid-cols-[1fr_auto] items-center gap-x-4 max-[760px]:inset-x-4 max-[760px]:bottom-6',
  title: 'm-0 max-w-[340px] animate-fade-in text-[19px] leading-tight',
  about:
    'col-start-1 mt-1.5 mb-0 max-w-[340px] animate-fade-in text-[14px] leading-[1.6] text-ink-2 max-[760px]:col-span-2 max-[760px]:mt-0.5 max-[760px]:max-w-none',
  more: 'pointer-events-auto col-start-1 mt-1 hidden min-h-11 items-center text-[18px] leading-none text-ink-2 max-[760px]:inline-flex',
  actions:
    'pointer-events-auto col-start-2 row-span-3 row-start-1 flex items-center gap-2 self-end justify-self-end max-[760px]:row-end-2 max-[760px]:gap-0',
};

export const movementWatches = {
  watches:
    'col-start-1 mt-2 max-w-[340px] animate-fade-in text-[13px] leading-[1.6] max-[760px]:col-span-2 max-[760px]:mt-1 max-[760px]:max-w-none',
  title: 'm-0 text-[13px] font-semibold',
  toggle: 'pointer-events-auto hidden min-h-11 items-center text-[13px] font-semibold max-[760px]:inline-flex',
  list: 'm-0 flex list-none flex-wrap gap-x-3 p-0 text-ink-2',
  link: 'pointer-events-auto underline decoration-line underline-offset-3 hover:text-accent-text',
};

export const movementSettings = {
  option:
    'min-h-9 flex-1 rounded-full border border-line bg-page px-2.5 text-[13px] max-[760px]:min-h-11 max-[360px]:flex-none max-[360px]:px-3',
  optionOn: 'border-accent-strong bg-accent text-on-accent hover:text-on-accent',
  rowTitle: 'm-0 mb-1.5 max-[760px]:mb-1 text-[13px] font-semibold',
  options: 'flex gap-1.5 max-[360px]:flex-wrap',
  note: 'mt-1.5 mb-0 text-[12px] leading-normal text-ink-2 max-[760px]:hidden [@media(max-height:560px)]:hidden',
  panel:
    'pointer-events-auto flex max-h-[min(100%,460px)] w-[340px] max-w-full animate-fade-in flex-col gap-3.5 overflow-y-auto overscroll-contain p-4 max-[760px]:gap-2 max-[760px]:p-3 max-[760px]:portrait:w-full [@media(max-height:560px)]:gap-2 [@media(max-height:560px)]:p-3',
  playButton:
    'grid size-9 flex-none place-items-center rounded-full border border-line hover:text-accent-text max-[760px]:size-11',
  roomOnly: 'max-[760px]:hidden [@media(max-height:560px)]:hidden',
  slider: cn(
    'h-9 w-full cursor-pointer appearance-none border-0 bg-transparent p-0',
    '[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-line',
    '[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-strong',
    '[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-line',
    '[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent-strong',
  ),
};

export const movementView = {
  tool: cn(
    ui.button,
    'rounded-full border border-line bg-page max-[760px]:size-11 max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:px-0',
  ),
  inset: 'absolute inset-x-[max(32px,calc(50vw-608px))] max-[760px]:inset-x-4',
  view: 'relative h-[calc(100svh-70px)] overflow-hidden max-[760px]:h-[calc(100svh-64px)]',
  canvas:
    'size-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-strong select-none',
  canvasFade: 'transition-opacity duration-700',
  loader: 'absolute inset-0 grid place-items-center',
  fade: 'pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-linear-to-t from-page from-55% to-transparent transition-opacity duration-300',
  toolbar: 'pointer-events-none top-2 grid grid-cols-[1fr_auto_1fr] items-center',
  close: 'pointer-events-auto justify-self-start',
  closeButton: 'border border-line bg-page max-[760px]:w-11 max-[760px]:justify-center max-[760px]:px-0',
  back: 'pointer-events-auto justify-self-start rounded-full border border-line bg-page max-[760px]:w-11 max-[760px]:px-0',
  stages: 'pointer-events-auto flex gap-1.5',
  night:
    'pointer-events-auto justify-self-end rounded-full border border-line bg-page max-[760px]:w-11 max-[760px]:px-0',
  jump: 'relative grid rounded-full hover:text-accent-text has-focus-visible:outline-2 has-focus-visible:outline-accent-strong max-[760px]:size-11 max-[760px]:place-items-center',
  jumpSelect:
    'max-w-[220px] appearance-none truncate rounded-full border border-line bg-page pr-10 pl-4 max-[760px]:absolute max-[760px]:inset-0 max-[760px]:w-full max-[760px]:opacity-0',
  jumpArrow: 'pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 max-[760px]:hidden',
  toolIcon: 'size-4 max-[760px]:size-5',
  settings:
    'pointer-events-none top-[60px] bottom-[88px] flex items-end justify-end max-[760px]:bottom-[74px] [@media(max-height:560px)]:bottom-[74px]',
  name: 'pointer-events-none absolute -translate-x-1/2 px-2 py-1 text-[12px] whitespace-nowrap',
};

export const movement = {
  story: 'relative left-1/2 h-[500vh] w-screen -translate-x-1/2',
  stage: 'sticky top-[70px] h-[calc(100svh-70px)] overflow-hidden max-[760px]:top-16 max-[760px]:h-[calc(100svh-64px)]',
  canvas:
    'size-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-strong transition-opacity duration-700 select-none',
  open: 'rounded-full border border-line bg-page px-4 max-[760px]:size-11 max-[760px]:px-0',
  up: cn(
    'absolute right-[max(32px,calc(50vw-608px))] bottom-[92px] size-11 rounded-full bg-page px-0 max-[760px]:top-3 max-[760px]:right-4 max-[760px]:bottom-auto',
    cardShadow,
  ),
};
