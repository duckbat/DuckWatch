import { cn, ui } from '../ui/styles';

/** Used by every section of the menu. */
export const menuPane = {
  title: 'mt-0 mb-3 text-[13px] font-semibold tracking-normal text-accent-text',
  back: cn(ui.button, 'mb-2 -ml-3'),
};

export const siteMenu = {
  section: 'flex w-full items-center justify-between py-2.5 text-left text-[19px] font-semibold hover:text-accent-text',
  sectionOpen: 'min-[761px]:text-accent-text',
  sectionArrow: 'text-muted min-[761px]:hidden',
  menu: 'contents [--edge:max(32px,50vw-608px)] max-[760px]:[--edge:16px]',
  close: 'absolute top-[13px] left-[calc(var(--edge)-12px)] z-1 max-[760px]:top-2.5',
  panels:
    'flex h-full w-[min(888px+var(--edge),100vw-90px)] motion-safe:animate-slide-right motion-safe:in-data-closing:animate-slide-left max-[760px]:w-full',
  sections:
    'flex min-w-0 flex-1 flex-col overflow-y-auto border-t-[70px] border-transparent bg-white pt-[18px] pr-10 pb-8 pl-(--edge) max-[760px]:border-t-[64px] max-[760px]:pr-4',
  sectionNote: 'ml-2 text-[15px] text-muted',
  region: 'mt-8 flex w-full items-center gap-2 py-2 text-left text-[15px] hover:text-accent-text',
  duck: 'mx-auto mt-auto pt-8',
  socials: 'mt-3 flex items-center justify-center gap-1',
  social: 'grid size-11 place-items-center rounded-full text-ink-2 hover:text-accent-text',
  pane: 'w-[min(534px,58%)] shrink-0 overflow-y-auto overscroll-contain bg-[#f7f6f3]/95 px-7 pt-[88px] pb-10 max-[760px]:w-full max-[760px]:border-t-[64px] max-[760px]:border-transparent max-[760px]:px-4 max-[760px]:pt-[18px]',
};

export const brandsPane = {
  brand:
    'flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[15px] font-medium hover:text-accent-text',
  list: 'm-0 grid list-none grid-cols-2 gap-x-2 p-0 max-[400px]:grid-cols-1',
  search:
    'mb-6 flex items-center gap-2.5 rounded-full bg-white px-4 text-muted focus-within:outline-2 focus-within:outline-accent-strong',
  input:
    'w-full border-0 bg-transparent px-0 py-2.5 text-[14px] text-ink outline-none focus-visible:outline-none max-[760px]:text-[16px]',
};

export const marketPane = {
  option:
    'flex min-h-11 items-center justify-between gap-1.5 px-3 text-left text-[14px] text-ink-2 hover:bg-white aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-accent-text',
  regions: 'mb-8 grid grid-cols-2 gap-1',
  currencies: 'grid grid-cols-3 gap-1 max-[400px]:grid-cols-2',
};

export const infoPanes = {
  text: 'mt-0 mb-3 text-[14px] leading-[1.65] text-ink-2',
  link: 'font-medium text-ink underline hover:text-accent-text',
};

export const modelsPane = {
  title: 'mt-0 mb-4 flex items-baseline justify-between gap-3 text-[20px] font-semibold',
};

export const photoTiles = {
  tile: 'group relative h-[170px] overflow-hidden bg-[#efeeeb] text-ink max-[760px]:h-[150px]',
  photo:
    'absolute inset-x-0 top-3 mx-auto h-[calc(100%-60px)] w-[86%] p-0 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none',
  label:
    'absolute inset-x-1.5 bottom-1.5 bg-white/70 px-2 py-1.5 text-center text-[13px] leading-tight font-semibold backdrop-blur-sm group-hover:text-accent-text',
  grid: 'grid grid-cols-2 gap-2',
};

export const popularPane = {
  tiles: 'gap-x-9 gap-y-10 px-2 pt-3 max-[760px]:gap-x-6 max-[760px]:gap-y-8',
  watch: 'group block min-w-0 self-start text-left text-ink focus-visible:outline-offset-[10px]',
  canvas:
    'aspect-[300/364] origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none',
  label: 'mt-6 w-[calc(100%-20px)] max-[760px]:mt-5 max-[760px]:w-full',
};

export const questions = {
  question: 'group flex min-h-14 w-full items-center gap-3 py-3 text-left text-[15px] leading-snug font-medium',
  plus: 'shrink-0 opacity-40 transition duration-500 group-hover:opacity-100 motion-reduce:transition-none',
  answer:
    'pb-6 pl-7 text-[14px] leading-[1.65] text-ink-2 [&_a]:text-ink [&_a]:underline [&_a:hover]:text-accent-text [&_p]:m-0 [&_p+p]:mt-3',
};
