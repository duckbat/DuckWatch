export const siteHeader = {
  iconButton: 'relative grid size-11 place-items-center rounded-full hover:text-bronze',
  header: 'sticky top-0 z-40 translate-z-0 transition-[color] duration-300',
  // Blur stays constant; only the layer's opacity follows the scroll, which phones can composite smoothly.
  glass:
    'pointer-events-none absolute inset-0 -z-10 bg-white/50 opacity-[var(--glass,1)] backdrop-blur-xl backdrop-saturate-150',
  menuButton:
    '-ml-3 flex h-11 items-center gap-3 justify-self-start rounded-full px-3 text-[14px] font-medium hover:text-bronze',
  menuLines: 'flex w-5 flex-col gap-[6px]',
  actions: '-mr-3 flex gap-2 justify-self-end max-[760px]:gap-0',
  count:
    'absolute top-0.5 right-0 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent',
};
