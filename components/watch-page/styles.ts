import { cn, ui } from '../ui/styles';

/** For a loader that stays long enough not to flash. */
export const loaderAtOnce = '[animation-delay:0ms]';

/** A thin moving bar along the top edge while newer data loads. */
export const refreshing =
  "relative before:absolute before:inset-x-0 before:top-0 before:z-2 before:h-[3px] before:animate-loading-bar before:bg-[linear-gradient(90deg,transparent,var(--color-accent-strong),transparent)] before:bg-[length:40%_100%] before:bg-no-repeat before:content-[''] motion-reduce:before:animate-none";

export const watchPage = {
  header: 'mb-7 flex items-end justify-between gap-5 border-b border-line pb-5',
  name: 'mt-0 mb-1 text-xl font-semibold text-ink-2',
  reference:
    'm-0 text-[44px] leading-[1.05] font-[650] tracking-[-1px] min-[761px]:max-[900px]:text-[30px] max-[760px]:text-[32px]',
  /** The photo on the left, the prices on the right. */
  top: 'mb-5 grid grid-cols-[minmax(260px,0.85fr)_minmax(0,1.15fr)] items-start gap-[clamp(24px,3vw,40px)] max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-6',
  canvas: 'mx-auto aspect-square w-full max-[760px]:max-w-[320px]',
  underPhoto: 'mx-auto mt-4 w-full max-[760px]:max-w-[320px]',
  photo: 'absolute inset-0 m-auto size-[86%] animate-fade-in p-0 motion-reduce:animate-none',
  photoShadow: 'drop-shadow-[0_12px_16px_rgba(30,28,20,0.2)]',
  fullName: 'mt-2.5 mb-0 text-center text-[13px] text-muted',
  labels: 'grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4',
  /**
   * A plaster molding on the wall. Its picture is only light and shadow, so it has the color of the page. It reaches
   * 8 px over the edge for its shadow, and its corners are longer than its rails are wide.
   */
  graph: cn(
    'border-[26px] border-transparent [border-image:url(/frames/molding.avif)_307/72.6px/8px_stretch] max-[760px]:border-[12px] max-[760px]:[border-image-width:33.5px] max-[760px]:[border-image-outset:3.7px]',
    'relative mt-11 mb-5 p-[22px] max-[760px]:px-2 max-[760px]:py-2.5',
  ),
  back: '-mt-2 mb-2 -ml-3',
  loader: 'absolute inset-0 min-h-0',
  favorite: 'static -mr-3 -mb-1.5 shrink-0',
};

export const labels = {
  priceLoading: cn(ui.skeletonLine, 'h-8 w-[150px] rounded-lg'),
  marketPrice: 'text-[34px] tracking-[-0.6px]',
  storePrice: 'text-[26px] tracking-[-0.6px]',
  updating: 'animate-soft-pulse motion-reduce:animate-none',
  change: 'font-semibold',
  rise: 'text-live',
  fall: 'text-danger',
};

export const historyCard = {
  card: 'mt-4 px-5 pt-2.5 pb-[18px]',
  head: 'relative mb-1 flex items-center gap-1',
  title: 'm-0 mr-auto shrink-0 text-[15px] font-bold',
  regions: 'right-2 w-[210px] px-4 py-2.5',
  /** The room of the chart, also while it loads. */
  chart: 'mt-2 mb-1 h-[240px]',
  facts:
    'mt-3 mb-0 flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs [&_dd]:m-0 [&_dd]:font-semibold [&_dt]:text-ink-2 [&>div]:flex [&>div]:items-baseline [&>div]:gap-1.5 max-[760px]:text-[11px]',
};

export const status = {
  dot: 'inline-block size-2 shrink-0 rounded-full bg-live shadow-[0_0_0_3px_#2f7d5726]',
  dotLoading: 'animate-blink bg-accent-strong',
  dotError: 'bg-[#b8604a] shadow-[0_0_0_3px_#b8604a26]',
};

export const listingsCard = {
  card: 'relative mt-11 mb-5 px-5 pt-2.5',
  head: 'relative flex items-center justify-between gap-x-2 pb-2',
  title: 'text-[15px] font-bold whitespace-nowrap',
  tools: 'ml-auto flex shrink-0 items-center',
  similar: 'border-t border-line-2 pt-3.5 pb-[18px]',
  threads:
    'm-0 mb-1.5 list-none p-0 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[3px] [&_a]:text-accent-text [&_li]:flex [&_li]:flex-wrap [&_li]:justify-between [&_li]:gap-3 [&_li]:border-t [&_li]:border-line-2 [&_li]:py-1.5 [&_li]:text-[13px] [&_small]:text-muted',
};

export const offers = {
  intro: 'mt-0 mb-3.5 text-[13px] text-muted',
  regions:
    'mt-0 mb-1 flex-wrap px-0 [&_button]:flex [&_button]:flex-col [&_button]:items-start [&_button]:gap-0.5 [&_small]:text-[11px] [&_small]:font-medium [&_small]:text-muted',
  row: 'flex items-center gap-4 border-t border-line-2 py-4 hover:text-accent-text [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:leading-[1.6] [&_small]:text-ink-2 [&_strong]:text-[14px] [&_strong]:font-[550]',
  rowGone: 'opacity-60',
  gone: 'border-t border-line-2 pt-3.5 pb-[18px]',
  title: 'mt-0 mr-8 mb-1.5',
  none: 'px-0 pt-4 pb-1',
};

export const listingTable = {
  small: 'block text-xs leading-[1.5] text-ink-2',
  /** Column layout of the listings table on a wide screen. */
  grid: 'grid grid-cols-[56px_minmax(210px,1fr)_104px_96px_84px_104px_120px] gap-x-5',
  filter: 'w-auto max-[760px]:inset-x-3 max-[760px]:max-h-[min(70dvh,520px)] min-[761px]:w-[340px]',
  filterMenu: 'relative mr-0 w-auto max-[760px]:static max-[760px]:w-auto',
  filterBtn:
    'max-w-full px-2 max-[760px]:size-11 max-[760px]:min-h-11 max-[760px]:w-11 max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0',
  filterGroup: 'm-0 mt-5 border-0 p-0',
  photo: 'grid aspect-square place-items-center self-start overflow-hidden text-muted',
  photoImage: 'size-full object-cover mix-blend-multiply',
  scroller: 'max-h-[min(720px,76dvh)] overflow-auto overscroll-x-contain border-t border-line-2',
  table: 'min-w-[894px]',
  head: 'sticky top-0 z-1 border-b border-line bg-page',
  sort: 'inline-flex h-11 items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-accent-text focus-visible:-outline-offset-2',
  row: 'group relative items-center border-b border-line-2 py-2.5 text-[13px]',
  item: 'col-span-2 grid grid-cols-subgrid items-center',
  title:
    'line-clamp-2 text-[14px] leading-[1.4] group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-strong',
  price: 'text-right whitespace-nowrap tabular-nums',
  amount: 'text-[15px] leading-tight font-semibold',
  deal: 'font-semibold text-[#a65a1f]',
  nowrap: 'whitespace-nowrap tabular-nums',
  desktop: 'max-[760px]:hidden',
  phone: 'min-[761px]:hidden',
  phoneSort: 'relative grid size-11 shrink-0 place-items-center text-ink min-[761px]:hidden',
  phoneSortSelect: 'absolute inset-0 cursor-pointer opacity-0',
  cards: 'm-0 list-none divide-y divide-line-2 p-0',
  card: 'relative grid grid-cols-[56px_minmax(0,1fr)_auto] items-start gap-x-3 py-3',
  cardTitle: 'line-clamp-3 text-[14px] leading-[1.35] text-ink',
  cardMeta: 'mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-ink-2',
};

export const modelSpecs = {
  options: 'flex flex-wrap gap-x-2.5 gap-y-1.5',
  option: 'min-h-11 px-0 text-[14px] text-accent-text hover:underline min-[761px]:min-h-0',
  optionOn: 'cursor-default font-semibold text-ink hover:no-underline',
  table:
    'w-full border-collapse text-[14px] [&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-2.5 [&_td]:text-left [&_td]:align-top [&_th]:w-[34%] [&_th]:border [&_th]:border-line [&_th]:bg-surface-2 [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-left [&_th]:align-top [&_th]:font-semibold max-[760px]:[&_td]:block max-[760px]:[&_td]:border-t-0 max-[760px]:[&_th]:block max-[760px]:[&_th]:w-full max-[760px]:[&_tr]:block',
};

export const peel = {
  shadow: 'size-full [filter:drop-shadow(-3px_6px_6px_rgb(60_44_20/0.28))]',
  back: 'overflow-hidden bg-[#fbfaf6]',
  bend: 'w-[260px] bg-[linear-gradient(90deg,rgb(90_74_44/0.42),rgb(90_74_44/0.1)_9px,rgb(255_255_255/0.95)_20px,rgb(120_100_66/0.13)_44px,rgb(120_100_66/0.05)_120px,transparent)]',
};

export const priceHistory = {
  empty: 'pt-9 pb-6 text-center text-muted [&_p]:mt-0 [&_p]:mb-1 [&_p]:text-[14px] [&_p]:text-ink-2',
  summary:
    'mb-1.5 flex min-h-[44px] flex-wrap content-end items-baseline gap-x-2.5 text-xs text-muted @[420px]:min-h-[26px]',
  change: 'text-[18px] leading-[26px] font-semibold',
  compared: 'leading-[18px] text-ink-2',
  chart: 'relative [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:cursor-crosshair [&>svg]:overflow-visible',
  tip: 'pointer-events-none w-[210px]',
};

export const chart = {
  axis: 'fill-muted text-xs',
  /** Hover card on charts, placed right of the point; add tipLeft near the right edge. */
  tip: cn(
    'absolute z-5 w-[250px] translate-x-3.5 -translate-y-1/2 rounded-[10px] border border-line bg-white px-3.5 py-3 shadow-[0_14px_40px_#25242030] max-[760px]:w-[200px]',
    '[&_strong]:my-[3px] [&_strong]:block [&_strong]:text-xl [&_small]:block [&_small]:text-xs [&_small]:text-muted',
    '[&_p]:mt-0 [&_p]:mb-1 [&_p]:text-[13px] [&_p]:leading-[1.4] [&_p]:text-ink',
    '[&_a]:mt-2 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-1 [&_a]:text-[13px] [&_a]:font-semibold [&_a]:text-accent-text',
  ),
  tipLeft: '-translate-x-[calc(100%+14px)]',
  tipKind: 'inline-flex items-center gap-[5px] text-xs font-bold',
};

export const priceLabel = {
  label: 'relative min-h-[202px] px-5 pt-4 pb-[18px]',
  title: 'm-0 mr-7 text-[15px] font-bold',
  tip: 'absolute top-2 right-2',
  price: 'mt-1 mb-1.5 flex h-11 items-center',
  foot: 'mt-2 flex flex-col items-start gap-0.5 text-xs text-ink-2',
};

export const scatterFilter = {
  panel:
    'w-auto max-[760px]:inset-x-0 max-[760px]:w-auto max-[760px]:max-h-[min(70dvh,560px)] max-[760px]:p-4 min-[761px]:w-[400px]',
  menu: 'relative ml-auto mr-0 w-auto max-[760px]:static max-[760px]:ml-auto max-[760px]:w-auto',
  trigger:
    'max-[760px]:size-8 max-[760px]:min-h-8 max-[760px]:w-8 max-[760px]:rounded-none max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0',
  reset: 'absolute top-[18px] right-5 max-[760px]:top-3',
  group: 'm-0 border-0 p-0',
  nextGroup: 'm-0 mt-4 border-0 p-0',
  source: 'flex min-w-0 items-center gap-2 max-[760px]:min-h-11',
};

export const priceScatter = {
  toolbar: 'relative mb-2 flex items-center gap-1',
  title: 'm-0 mr-auto text-[22px] max-[760px]:text-[20px]',
  reset:
    'grid size-8 shrink-0 place-items-center text-ink hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink',
  corner: 'ml-auto flex shrink-0 items-center',
  expand: 'grid size-8 shrink-0 place-items-center text-ink hover:text-accent-text',
  yearRow: 'mb-3 flex items-center gap-2',
  years: 'min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] max-[760px]:hidden [&::-webkit-scrollbar]:hidden',
  yearPhone: 'hidden max-[760px]:block',
  yearIcon: 'relative grid size-8 shrink-0 place-items-center text-ink',
  yearSelect: 'absolute inset-0 cursor-pointer opacity-0',
  zooms: 'ml-auto flex shrink-0 items-center gap-1 max-[760px]:gap-0.5',
  opened: 'w-full',
  dialog: cn(
    'flex w-[min(1180px,100%)] max-h-[min(94dvh,960px)] flex-col overflow-visible p-4 pt-14',
    'max-[600px]:px-2 max-[600px]:pt-14 max-[600px]:pb-3',
    '[&_input]:h-auto [&_input]:w-auto [&_input]:p-0 [&_input]:text-[length:inherit]',
    '[&_select]:h-auto [&_select]:w-auto [&_select]:p-0 [&_select]:text-[length:inherit]',
  ),
  dialogPhone:
    'max-[760px]:h-[min(96dvh,920px)] max-[760px]:w-full max-[760px]:max-h-[96dvh] max-[760px]:overflow-y-auto',
  dialogTurn:
    'fixed top-1/2 left-1/2 flex h-[100dvw] w-[100dvh] max-h-none max-w-none flex-col overflow-hidden px-3 pt-10 pb-4 [transform:translate(-50%,-50%)_rotate(90deg)]',
  chart: 'relative [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:overflow-visible',
  svg: 'cursor-grab touch-none select-none active:cursor-grabbing',
  dot: 'cursor-pointer outline-none [&:focus-visible_path]:stroke-ink [&:focus-visible_path]:[stroke-width:14] [&:focus-visible_path]:[paint-order:stroke]',
  marketLine: 'stroke-live opacity-80 [stroke-dasharray:5_5] [stroke-width:1.5]',
  marketLabel:
    'pointer-events-none fill-live stroke-white text-xs font-semibold [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4]',
};

export const variantPicker = {
  option:
    'relative flex w-full items-center gap-3.5 px-4 py-2 text-left hover:bg-[#faf9f6] focus-visible:-outline-offset-2',
  stroke:
    'absolute inset-y-0 -left-[21px] my-auto h-[22px] w-[38px] max-[760px]:-left-4 max-[760px]:h-[18px] max-[760px]:w-[31px]',
  thumb: 'relative grid size-12 shrink-0 place-items-center overflow-hidden',
  currentThumb: 'relative grid size-12 shrink-0 place-items-center overflow-hidden max-[760px]:size-8',
  name: 'block text-[14px] leading-[1.3] font-semibold',
  detail: 'block text-xs leading-[1.45] text-ink-2',
  prices: 'shrink-0 text-right text-xs leading-[1.45] text-ink-2 tabular-nums',
  price: 'block text-[15px] leading-[1.3] font-semibold text-ink',
  picker: 'border border-line bg-white',
  current:
    'flex w-full items-center gap-3.5 px-4 py-3 text-left text-ink max-[760px]:gap-2.5 max-[760px]:px-3 max-[760px]:py-1.5',
  photo: 'absolute inset-0 p-0',
  currentHint: 'block text-[13px] text-ink-2 max-[760px]:text-[11px] max-[760px]:leading-[1.2]',
  currentName:
    'line-clamp-2 text-[17px] leading-[1.25] font-semibold max-[760px]:text-[14px] max-[760px]:leading-[1.2]',
  changeHint: 'flex shrink-0 items-center gap-1 text-[14px] font-medium max-[760px]:text-[12px]',
  chevron: 'transition-transform duration-200 motion-reduce:transition-none',
  unfold: 'duration-200',
  search:
    'mx-4 mt-1 mb-3 flex items-center gap-2 rounded-full border border-line px-3.5 text-muted focus-within:border-ink-2',
  input:
    'h-10 w-full min-w-0 border-0 bg-transparent p-0 text-[14px] text-ink outline-none max-[760px]:text-[16px] [&::-webkit-search-cancel-button]:grayscale',
  count: 'm-0 px-4 pb-2 text-right text-xs text-muted',
  list: 'm-0 -ml-6 max-h-[min(400px,60dvh)] list-none overflow-y-auto p-0 pl-6 [scrollbar-width:thin]',
  none: 'm-0 border-t border-line-2 px-4 py-6 text-center text-[14px] text-ink-2',
};

export const zoomControl = {
  button:
    'grid size-7 shrink-0 place-items-center rounded-full text-ink hover:bg-white hover:text-accent-text disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink',
  bar: 'inline-flex h-8 items-center rounded-full border border-line bg-[#f7f6f2] px-0.5 text-ink',
  label: 'min-w-[2.5rem] px-0.5 text-center text-[11px] font-semibold tracking-[0.01em]',
};
