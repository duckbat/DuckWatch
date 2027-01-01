import { cardShadow, cn } from '../ui/styles';

/** They keep clear of the search field: beside it on wide screens, above and below it on phones. */
export const emblemPlaces = {
  rolex:
    'w-[44px] left-[calc(50%-22px)] bottom-[5%] max-[760px]:bottom-[8%] max-[760px]:left-[calc(50%-17px)] max-[760px]:w-[34px]',
  omega:
    'w-[42px] right-[calc(50%-350px)] top-[15%] max-[1000px]:right-[14%] max-[760px]:right-[6%] max-[760px]:top-[7%] max-[760px]:w-[32px]',
  cartier:
    'w-[25px] left-[calc(50%-450px)] top-[42%] max-[1000px]:left-[3%] max-[760px]:top-[5%] max-[760px]:left-[34%] max-[760px]:w-[19px]',
  'grand-seiko':
    'w-[47px] right-[calc(50%-462px)] top-[43%] max-[1000px]:right-[1%] max-[760px]:top-[5%] max-[760px]:right-[30%] max-[760px]:w-[36px]',
  'vacheron-constantin':
    'w-[41px] left-[calc(50%-300px)] bottom-[12%] max-[1000px]:left-[18%] max-[760px]:bottom-[8%] max-[760px]:left-[5%] max-[760px]:w-[32px]',
  'audemars-piguet':
    'w-[44px] left-[calc(50%-350px)] top-[14%] max-[1000px]:left-[14%] max-[760px]:left-[6%] max-[760px]:top-[6%] max-[760px]:w-[34px]',
  'patek-philippe':
    'w-[45px] right-[calc(50%-300px)] bottom-[11%] max-[1000px]:right-[18%] max-[760px]:right-[5%] max-[760px]:bottom-[7%] max-[760px]:w-[36px]',
};

export const homeCover = {
  painting:
    'absolute inset-x-0 top-0 -z-10 h-[260px] animate-fade-in bg-[#2c473a] bg-[url(/painting.avif)] bg-cover bg-center [mask-image:linear-gradient(#000_25%,rgb(0_0_0/0.72)_52%,rgb(0_0_0/0.26)_74%,transparent)] max-[760px]:h-[210px]',
  cover: 'relative mb-9 flex h-[290px] items-center justify-center max-[760px]:mb-6 max-[760px]:h-[232px]',
  emblem:
    'pointer-events-none absolute animate-float select-none drop-shadow-[0_9px_10px_rgb(31_30_27/0.22)] motion-reduce:animate-none',
};

export const homeView = {
  search:
    'relative flex h-12 w-full max-w-[520px] items-center gap-3 rounded-full border border-white/70 bg-white/45 px-5 text-left text-[16px] font-light text-ink-2 shadow-[0_14px_28px_-10px_rgb(31_30_27/0.28)] backdrop-blur-xl backdrop-saturate-150 transition-colors hover:bg-white/65 max-[1000px]:max-w-[360px] max-[760px]:max-w-none',
};

export const resultFilter = {
  chip: cn(
    'inline-flex min-h-9 items-center gap-1.5 border border-line bg-white px-3 text-[13px] text-ink-2 hover:border-[#f1d77a]',
    'aria-pressed:border-[#f1d77a] aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-ink',
    cardShadow,
  ),
  chipIcon: '-ml-1 size-5 shrink-0',
  group: 'm-0 mt-5 border-0 p-0',
  chips: 'flex flex-wrap gap-2',
  note: 'mt-5 mb-2 text-xs text-ink-2',
};

export const searchResults = {
  title: 'mt-2 mb-6 text-center max-[760px]:text-[26px]',
  toolbar: 'relative mb-3 flex items-center justify-between gap-3',
  count: 'm-0 text-[14px] whitespace-nowrap text-ink-2',
  grid: 'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] items-stretch gap-x-4 gap-y-10 transition-opacity duration-200 max-[760px]:grid-cols-2 max-[760px]:gap-x-2.5 max-[760px]:gap-y-7',
};

export const watchCarousel = {
  stage:
    'relative left-1/2 m-0 h-[585px] w-screen -translate-x-1/2 cursor-grab touch-pan-y list-none overflow-x-clip p-0 select-none active:cursor-grabbing max-[760px]:h-[490px]',
  slide: 'absolute top-8 left-1/2 w-[300px] origin-[50%_80%] will-change-transform max-[760px]:w-[232px]',
  watch: 'group block w-full rounded-xl p-0 text-left focus-visible:outline-offset-[14px]',
  canvas:
    'h-[364px] origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none max-[760px]:h-[282px]',
  label: 'mt-7 w-[calc(100%-40px)] opacity-(--near)',
  favorite: 'top-[394px] -right-2 max-[760px]:top-[312px]',
  scrubber: 'relative mx-auto mt-3 max-w-[520px]',
  ticks: 'absolute inset-x-2 top-1/2 flex h-1.5 -translate-y-1/2 justify-between',
  line: 'absolute inset-x-0 top-1/2 h-px bg-[#d9d6cf]',
  range:
    'relative block h-8 w-full cursor-grab appearance-none rounded-full border-0 bg-transparent p-0 active:cursor-grabbing [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent-strong [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-strong',
};
