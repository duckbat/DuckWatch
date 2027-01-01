import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Shared Tailwind class sets for elements that look the same across views. Extend one at the use site with cn():
// later classes win over earlier ones (tailwind-merge), so `cn(ui.button, 'px-2')` only changes the padding.

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** Of a thick card lying on the page: the museum labels and the panels next to them. */
export const cardShadow = 'shadow-[inset_0_1px_0_#fff,0_1px_0_#d3d0c8,0_5px_9px_-3px_rgb(60_44_20/0.3)]';

/** The card of the labels. Its lines are darker than on the page, or they would not show on it. */
export const paper = cn(
  'paper block bg-[#f4f3ef] [--color-line-2:#e6e3dc] [--color-line:#dbd8d0] [--color-page:#f4f3ef]',
  cardShadow,
);

export const ui = {
  /** Every button looks like the header's Menu button: `button` stands alone, `textBtn` sits next to text. */
  button:
    'inline-flex min-h-11 items-center justify-center gap-2 px-3 text-[14px] font-medium whitespace-nowrap text-ink hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink',
  textBtn:
    'inline-flex items-center gap-1.5 py-[3px] text-[13px] font-medium text-ink hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink',
  /** The row at the top of the page. The search panel lays its own exactly over the header's. */
  topBar:
    'mx-auto grid h-[70px] max-w-[1280px] grid-cols-[1fr_auto_1fr] items-center px-8 max-[760px]:h-16 max-[760px]:px-4',
  countPill: 'ml-1.5 rounded border border-line bg-line-2 px-[7px] py-[2px] align-[2px] text-xs font-normal text-muted',
  fine: 'text-xs leading-[1.6] text-muted',
  mutedLine: 'm-0 px-[22px] pt-1 pb-[22px] text-[13px] text-muted',
  sectionHead: 'mb-4 flex items-baseline gap-3 [&_h2]:text-[19px] [&_p]:m-0 [&_p]:text-[13px] [&_p]:text-muted',
  /** Placeholder for one loading value: a light shimmer moving across the line. */
  skeletonLine:
    'inline-block h-3.5 w-full max-w-full animate-shimmer rounded-md bg-[linear-gradient(90deg,#ebebea,#f8f7f6,#ebebea)] bg-[length:200%_100%] align-middle motion-reduce:animate-none',
  /** The name of a group of filters. */
  filterLegend: 'mb-2.5 text-[14px] font-semibold',
  empty: cn(
    'flex flex-col items-center px-5 py-11 text-center text-muted [&_svg]:size-[30px]',
    '[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-[19px] [&_h3]:font-semibold [&_h3]:text-ink',
    '[&_p]:mb-[15px] [&_p]:text-[13px] [&_p]:leading-[1.7]',
  ),
};

export const errorView = {
  view: 'flex flex-col items-center px-5 py-16 text-center max-[760px]:py-10',
  duck: 'h-auto w-52 max-[760px]:w-40',
  text: 'm-0 max-w-[420px] text-[15px] leading-[1.6] text-balance text-ink-2',
};

export const filterMenu = {
  check: 'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-[14px] text-ink-2 min-[761px]:min-h-9',
  amount: 'w-full px-3 py-2.5 text-[14px] max-[760px]:text-[16px]',
  group: 'm-0 border-0 p-0',
  amounts: 'grid grid-cols-2 gap-2',
  panel:
    'absolute top-[calc(100%+4px)] right-0 z-20 max-h-[min(560px,70dvh)] overflow-y-auto border border-line bg-white p-5 shadow-[0_18px_50px_#25242026]',
  menu: '-mr-3 max-[760px]:relative max-[760px]:mr-0 max-[760px]:w-full min-[761px]:relative',
  menuPanel: 'w-[min(380px,calc(100vw-24px))] max-[760px]:inset-x-3 max-[760px]:w-auto min-[761px]:right-3',
  count: 'grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[11px] text-white',
};

export const infoTip = {
  button: 'grid size-8 place-items-center rounded-full text-muted hover:text-ink',
  tip: 'absolute right-4 z-20 w-[260px] max-w-[calc(100%-32px)] border border-line bg-white px-3.5 py-2.5 text-[13px] leading-[1.45] font-normal text-ink shadow-[0_14px_40px_#25242030]',
};

export const loadFailed = {
  row: 'my-8 flex flex-wrap items-center justify-center gap-3 text-[14px] text-danger',
};

export const modal = {
  room: 'flex h-full items-center justify-center p-[25px] max-[600px]:p-3',
  fade: 'motion-safe:animate-fade-in motion-safe:in-data-closing:animate-fade-out',
  modal: cn(
    'relative max-h-[90vh] w-[510px] max-w-full overflow-y-auto rounded-xl border border-line bg-page p-[30px] shadow-[0_20px_60px_#1c1b1935]',
    'max-[600px]:max-h-[92vh] max-[600px]:px-5 max-[600px]:py-6',
    '[&_input]:w-full [&_input]:p-[11px] [&_input]:text-xs [&_select]:w-full [&_select]:p-[11px] [&_select]:text-xs',
    '[&_form_label]:mb-[15px] [&_form_label]:flex [&_form_label]:flex-col [&_form_label]:gap-[7px] [&_form_label]:text-xs [&_form_label]:text-ink-2',
  ),
  close: 'absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-full text-ink hover:text-accent-text',
};

export const overlay = {
  line: 'absolute inset-x-0 h-[2px] bg-current motion-safe:animate-lines-cross motion-safe:in-data-closing:animate-lines-part',
  close: 'flex h-11 items-center gap-3 rounded-full px-3 text-[14px] font-medium hover:text-accent-text',
  cross: 'relative h-2.5 w-5',
  lineDown: 'top-0 translate-y-1 rotate-45',
  lineUp: 'bottom-0 -translate-y-1 -rotate-45',
  dialog: cn(
    'h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent text-ink outline-none',
    'backdrop:bg-[#23221f4d] backdrop:backdrop-blur-[6px] motion-safe:backdrop:animate-fade-in motion-safe:data-closing:backdrop:animate-fade-out',
  ),
};

export const sourceList = {
  list: 'm-0 list-none divide-y divide-line p-0',
  source: 'group flex items-center justify-between gap-3 py-2.5',
  name: 'block text-[15px] font-medium group-hover:text-accent-text',
  detail: 'block text-[13px] text-ink-2',
  arrow: 'shrink-0 text-muted group-hover:text-accent-text',
  compact: '@container overflow-hidden',
  compactList: '-mt-px mb-0 grid list-none gap-x-5 p-0 @xs:grid-cols-2 @lg:grid-cols-3',
  compactItem: 'min-w-0 border-t border-line',
  compactLink:
    'flex items-baseline justify-between gap-2 py-[5px] text-[13px] leading-[1.45] hover:text-accent-text focus-visible:-outline-offset-2 max-[760px]:py-1.5',
  compactDetail: 'shrink-0 text-xs text-muted',
  foot: 'mx-0.5 mt-5 mb-0 flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-[13px] text-muted',
  updated: 'flex min-w-0 items-center gap-3',
  chevron: 'transition-transform duration-500 motion-reduce:transition-none',
};

export const tabs = {
  tabs: 'ml-0 overflow-x-auto border-b border-line',
  tab: cn(
    'relative px-2 font-medium whitespace-nowrap text-ink-2 transition-colors duration-150 hover:text-ink focus-visible:-outline-offset-2',
    "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:content-['']",
  ),
  tabOn: 'font-semibold text-ink after:bg-accent-strong',
};

export const unfold = {
  fold: 'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none',
  closed: 'grid-rows-[0fr] opacity-0',
  content: 'min-h-0 min-w-0 overflow-y-clip',
};
