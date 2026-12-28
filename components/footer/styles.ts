export const floatingToy = {
  water: 'pointer-events-none absolute inset-x-0 top-0 h-0 overflow-x-clip',
  toy: 'pointer-events-auto absolute top-0 max-w-none cursor-grab touch-none select-none will-change-transform active:cursor-grabbing',
};

export const siteFooter = {
  item: 'inline-flex items-center gap-2 py-[3px] text-[15px] text-ink hover:text-accent-text hover:underline',
  columnTitle: 'mb-1.5 text-[21px] leading-tight font-bold',
  list: 'm-0 list-none p-0',
  shore: 'pointer-events-none absolute inset-x-0 bottom-0 -z-10 drop-shadow-[0_-5px_9px_rgb(31_30_27/0.16)]',
  painting:
    'size-full bg-[#f4f2ed] bg-[url(/painting-footer.avif)] bg-cover bg-center [mask:url(/wave.svg)_calc(50%+var(--shift))_0/720px_40px_repeat-x,linear-gradient(#000_0_0)_0_39px/100%_100%_no-repeat] max-[760px]:bg-size-[auto_560px]',
  footer: 'relative isolate mt-12 pt-10 text-ink',
  content:
    'mx-auto max-w-[1280px] px-8 pt-12 pb-7 max-[760px]:flex max-[760px]:flex-col max-[760px]:px-4 max-[760px]:pt-9 max-[760px]:text-right',
  top: 'mb-14 flex items-start justify-between gap-8 max-[760px]:contents',
  columns: 'flex gap-x-20 gap-y-9 max-[1000px]:gap-x-10 max-[760px]:mb-10 max-[760px]:flex-col',
  duck: 'h-auto w-26 shrink-0 max-[760px]:order-last max-[760px]:mt-9 max-[760px]:self-center',
  bottom: 'border-t border-ink/15 pt-6',
  region: 'flex items-center gap-2 text-[13px] hover:text-accent-text max-[760px]:ml-auto',
  legal: 'mt-9 mb-0 text-center text-[13px] leading-[1.6] max-[760px]:mt-7 max-[760px]:text-right',
  legalLink: 'underline hover:text-accent-text',
};
