import { cn, paper } from '../ui/styles';

export const museumView = {
  head: 'mt-3 mb-10 max-[760px]:mb-7',
  intro: 'mt-2 mb-0 max-w-[560px] text-[15px] leading-[1.6] text-ink-2 max-[760px]:text-[14px]',
  room: 'mb-14 grid grid-cols-[240px_1fr] gap-x-10 gap-y-4 max-[1000px]:grid-cols-1 max-[760px]:mb-9',
  roomTitle: 'text-[19px]',
  roomAbout: 'mt-1.5 mb-0 max-w-[560px] text-[14px] leading-[1.6] text-ink-2',
  shelf: 'm-0 grid list-none grid-cols-2 content-start gap-5 p-0 max-[760px]:gap-3 max-[600px]:grid-cols-1',
  shelfSmall: 'grid-cols-3 gap-4 max-[600px]:grid-cols-2',
};

export const exhibitCard = {
  card: cn(paper, 'relative flex flex-col overflow-hidden rounded-xl'),
  canvas: 'block aspect-[6/5] w-full cursor-pointer transition-opacity duration-700 select-none',
  running: 'opacity-100',
  failed: 'pointer-events-none absolute top-[18%] left-1/2 h-auto w-28 -translate-x-1/2 max-[760px]:w-24',
  failedSmall: 'top-[16%] w-16 max-[760px]:w-14',
  text: 'px-5 pt-1 pb-5 max-[760px]:px-4 max-[760px]:pb-4',
  textSmall: 'px-4 pb-4 max-[760px]:px-3 max-[760px]:pb-3',
  name: 'm-0 text-[16px] leading-snug font-semibold',
  nameSmall: 'text-[14px]',
  link: 'hover:text-accent-text',
  about: 'mt-1.5 mb-0 text-[13px] leading-[1.6] text-ink-2 max-[760px]:line-clamp-2',
  aboutSmall: 'mt-1 text-[12px] leading-normal max-[760px]:line-clamp-2 max-[600px]:hidden',
};
