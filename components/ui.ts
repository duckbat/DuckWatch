// Shared Tailwind class sets for elements that look the same across views. Extend one at the use site with cn():
// later classes win over earlier ones (tailwind-merge), so `cn(ui.button, 'px-2')` only changes the padding.
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const ui = {
  /** Every button looks like the header's Menu button: `button` stands alone, `textBtn` sits next to text. */
  button:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-[14px] font-medium whitespace-nowrap text-ink hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink',
  textBtn:
    'inline-flex items-center gap-1.5 py-[3px] text-[13px] font-medium text-ink hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink',
  eyebrow: 'mb-2 text-[11px] font-[650] tracking-[1.6px] text-muted',
  countPill: 'ml-1.5 rounded border border-line bg-line-2 px-[7px] py-[2px] align-[2px] text-xs font-normal text-muted',
  fine: 'text-xs leading-[1.6] text-muted',
  mutedLine: 'm-0 px-[22px] pt-1 pb-[22px] text-[13px] text-muted',
  panel: 'mb-5 overflow-hidden rounded-xl border border-line bg-white',
  sectionHead: 'mb-4 flex items-baseline gap-3 [&_h2]:text-[19px] [&_p]:m-0 [&_p]:text-[13px] [&_p]:text-muted',
  accountHead: 'mt-3 mb-[18px] flex items-end justify-between gap-5 max-[760px]:flex-col max-[760px]:items-stretch',
  headSubtitle: 'm-0 text-[14px] text-ink-2 max-[600px]:leading-[1.8]',
  /** Title row at the top of a panel; its paragraph is the muted description. */
  panelHead:
    'flex items-start justify-between gap-4 px-[22px] pt-[22px] pb-3.5 [&_p]:mt-[5px] [&_p]:mb-0 [&_p]:text-[13px] [&_p]:text-muted',
  modal: cn(
    'relative max-h-[90vh] w-[510px] max-w-full overflow-y-auto rounded-xl border border-line bg-page p-[30px] shadow-[0_20px_60px_#1c1b1935]',
    'max-[600px]:max-h-[92vh] max-[600px]:px-5 max-[600px]:py-6',
    '[&_input]:w-full [&_input]:p-[11px] [&_input]:text-xs [&_select]:w-full [&_select]:p-[11px] [&_select]:text-xs',
    '[&_form_label]:mb-[15px] [&_form_label]:flex [&_form_label]:flex-col [&_form_label]:gap-[7px] [&_form_label]:text-xs [&_form_label]:text-ink-2',
  ),
  modalClose: 'absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-full text-ink hover:text-accent-text',
  /** Hover card on charts, placed right of the point; add chartTipLeft near the right edge. */
  chartTip: cn(
    'absolute z-5 w-[250px] translate-x-3.5 -translate-y-1/2 rounded-[10px] border border-line bg-white px-3.5 py-3 shadow-[0_14px_40px_#25242030] max-[760px]:w-[200px]',
    '[&_strong]:my-[3px] [&_strong]:block [&_strong]:text-xl [&_small]:block [&_small]:text-xs [&_small]:text-muted',
    '[&_p]:mt-0 [&_p]:mb-1 [&_p]:text-[13px] [&_p]:leading-[1.4] [&_p]:text-ink',
    '[&_a]:mt-2 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-1 [&_a]:text-[13px] [&_a]:font-semibold [&_a]:text-accent-text',
  ),
  chartTipLeft: '-translate-x-[calc(100%+14px)]',
  tipKind: 'inline-flex items-center gap-[5px] text-xs font-bold',
  axis: 'fill-muted text-xs',
  /** A thin moving bar along the top edge while newer data loads. */
  refreshing:
    "relative before:absolute before:inset-x-0 before:top-0 before:z-2 before:h-[3px] before:animate-loading-bar before:rounded-t-xl before:bg-[linear-gradient(90deg,transparent,var(--color-accent-strong),transparent)] before:bg-[length:40%_100%] before:bg-no-repeat before:content-[''] motion-reduce:before:animate-none",
  tileGrid:
    'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] items-stretch gap-x-4 gap-y-10 transition-opacity duration-200 max-[760px]:grid-cols-2 max-[760px]:gap-x-2.5 max-[760px]:gap-y-7',
  tileRow: 'grid auto-cols-[minmax(210px,1fr)] grid-flow-col items-stretch gap-4 overflow-x-auto pb-1.5',
  /** Placeholder for one loading value: a light shimmer moving across the line. */
  skeletonLine:
    'inline-block h-3.5 w-full max-w-full animate-shimmer rounded-md bg-[linear-gradient(90deg,#ebebea,#f8f7f6,#ebebea)] bg-[length:200%_100%] align-middle motion-reduce:animate-none',
  empty: cn(
    'flex flex-col items-center px-5 py-11 text-center text-muted [&_svg]:size-[30px]',
    '[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-[19px] [&_h3]:font-semibold [&_h3]:text-ink',
    '[&_p]:mb-[15px] [&_p]:text-[13px] [&_p]:leading-[1.7]',
  ),
};
