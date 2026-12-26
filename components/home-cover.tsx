import type { ReactNode } from 'react';
import { cn } from './ui';

/** The painting behind the top of the main page. It fades into the page. */
export function CoverPainting() {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 top-0 -z-10 h-[260px] animate-fade-in bg-[#2c473a] bg-[url(/painting.avif)] bg-cover bg-center [mask-image:linear-gradient(#000_25%,rgb(0_0_0/0.72)_52%,rgb(0_0_0/0.26)_74%,transparent)] max-[760px]:h-[210px]"
    />
  );
}

// They keep clear of the search field: beside it on wide screens, above and below it on phones.
const emblems = [
  {
    name: 'rolex',
    place:
      'w-[54px] left-[calc(50%-27px)] bottom-[5%] max-[760px]:bottom-[8%] max-[760px]:left-[calc(50%-21px)] max-[760px]:w-[42px]',
  },
  {
    name: 'omega',
    place:
      'w-[52px] right-[calc(50%-350px)] top-[15%] max-[1000px]:right-[14%] max-[760px]:right-[6%] max-[760px]:top-[7%] max-[760px]:w-[40px]',
  },
  {
    name: 'cartier',
    place:
      'w-[31px] left-[calc(50%-450px)] top-[42%] max-[1000px]:left-[3%] max-[760px]:top-[5%] max-[760px]:left-[34%] max-[760px]:w-[23px]',
  },
  {
    name: 'grand-seiko',
    place:
      'w-[58px] right-[calc(50%-462px)] top-[43%] max-[1000px]:right-[1%] max-[760px]:top-[5%] max-[760px]:right-[30%] max-[760px]:w-[44px]',
  },
  {
    name: 'vacheron-constantin',
    place:
      'w-[50px] left-[calc(50%-300px)] bottom-[12%] max-[1000px]:left-[18%] max-[760px]:bottom-[8%] max-[760px]:left-[5%] max-[760px]:w-[40px]',
  },
  {
    name: 'audemars-piguet',
    place:
      'w-[54px] left-[calc(50%-350px)] top-[14%] max-[1000px]:left-[14%] max-[760px]:left-[6%] max-[760px]:top-[6%] max-[760px]:w-[42px]',
  },
  {
    name: 'patek-philippe',
    place:
      'w-[56px] right-[calc(50%-300px)] bottom-[11%] max-[1000px]:right-[18%] max-[760px]:right-[5%] max-[760px]:bottom-[7%] max-[760px]:w-[44px]',
  },
];

/** Metal brand emblems, as applied to watch dials, drifting around the search field. */
export function FloatingEmblems({ children }: { children: ReactNode }) {
  return (
    <div className="relative mb-9 flex h-[290px] items-center justify-center max-[760px]:mb-6 max-[760px]:h-[232px]">
      {emblems.map(({ name, place }, i) => (
        <img
          key={name}
          src={`/emblems/${name}.avif`}
          alt=""
          className={cn(
            'pointer-events-none absolute animate-float select-none drop-shadow-[0_9px_10px_rgb(31_30_27/0.22)] motion-reduce:animate-none',
            place,
          )}
          // Every emblem drifts at its own pace, already under way when it appears.
          style={{ animationDuration: `${4.6 + ((i * 7) % 5) * 0.7}s`, animationDelay: `${-1.3 * i}s` }}
        />
      ))}
      {children}
    </div>
  );
}
