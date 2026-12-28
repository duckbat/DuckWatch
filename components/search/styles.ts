export const searchPanel = {
  groupLabel: 'px-3 pt-6 pb-2 text-[14px] font-semibold text-accent-text',
  thumb: 'relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f3f2f1]',
  optionText: 'min-w-0 flex-1 truncate [&_small]:mt-0.5 [&_small]:block [&_small]:text-xs [&_small]:text-muted',
  match: 'bg-transparent font-bold text-accent-text',
  top: 'absolute inset-x-0 top-0 z-1',
  panel:
    'flex max-h-dvh flex-col bg-white pt-[70px] motion-safe:animate-unroll motion-safe:in-data-closing:animate-roll-up max-[760px]:pt-16',
  scroller: 'overflow-y-auto overscroll-contain pb-9',
  content: 'mx-auto mt-[72px] max-w-[520px] px-4 max-[760px]:mt-6',
  form: 'flex items-center gap-3 rounded-full bg-[#f5f4f2] pr-2 pl-5 text-muted focus-within:outline-1 focus-within:outline-[#d9d6cf]',
  input:
    'h-11 w-full min-w-0 flex-1 border-0 bg-transparent px-0 text-[16px] font-light text-ink placeholder:text-muted outline-none focus-visible:outline-none',
  clear: 'grid size-8 shrink-0 place-items-center',
  clearIcon: 'grid size-[18px] place-items-center rounded-full bg-accent-text text-white',
  list: 'm-0 list-none p-0',
  groupHead: 'flex items-baseline justify-between',
  option: 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-[15px] text-ink-2',
  price: 'text-[13px] font-[650] whitespace-nowrap text-ink',
  note: 'm-0 px-3 pt-4 text-[13px] text-muted',
};
