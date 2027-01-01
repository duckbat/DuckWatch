export const mobile = {
  tabBar: [
    'fixed inset-x-3 z-40 hidden grid-cols-5 items-stretch rounded-[28px] px-1.5 py-1.5',
    'bottom-[max(10px,env(safe-area-inset-bottom))]',
    'max-[760px]:grid',
    'liquid-glass-strong',
  ].join(' '),
  tab: 'relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 text-[10px] font-medium text-ink-2',
  tabOn: 'bg-white/55 text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.8)]',
  icon: 'size-[22px]',
  count:
    'absolute top-1 right-[calc(50%-18px)] grid h-[16px] min-w-[16px] place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-on-accent',
  searchHead: 'mx-auto hidden max-w-[520px] items-center justify-between px-4 pt-1 max-[760px]:flex',
  searchClose: 'liquid-glass grid size-11 place-items-center rounded-full text-ink',
};
