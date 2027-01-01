import { cn } from '../ui/styles';

export const favoritesView = {
  head: 'mt-3 mb-[18px] flex items-baseline justify-between gap-5',
  stackWord: 'relative inline-block text-left',
  stacks: 'mt-8 grid gap-10 max-[760px]:gap-6',
  pack: 'relative min-w-0 origin-[50%_36%]',
  emptyDuck: 'mb-4 h-auto w-44 max-[760px]:w-36',
};

export const favoriteButton = {
  button: 'absolute top-1 right-1 grid size-11 place-items-center text-ink',
};

export const stackIcon = {
  card: cn(
    'origin-center fill-page stroke-current [transform-box:fill-box]',
    'transition-transform duration-450 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
  ),
};

export const watchStack = {
  scroller:
    '-mx-6 overflow-x-auto overflow-y-hidden px-6 pt-7 pb-6 [scrollbar-width:none] max-[760px]:-mx-4 max-[760px]:px-4',
  list: 'm-0 grid list-none p-0',
  card: cn(
    'relative origin-[50%_36%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [grid-area:1/1]',
    'motion-reduce:transition-none',
  ),
};
