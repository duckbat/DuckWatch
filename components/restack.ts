'use client';

const DURATION_MS = 650;
/** The cards leave one after the other, but a long list must not take longer than a short one. */
const STAGGER_MS = 22;
const LAST_START_MS = 260;

const cardsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-watch]')];

/** Where a card lies on the page, apart from its own transform, which may be halfway through a move. */
const placeOf = (card: HTMLElement) => {
  const { transform, zIndex } = getComputedStyle(card);
  return {
    x: card.offsetLeft,
    y: card.offsetTop,
    transform: transform === 'none' ? '' : transform,
    zIndex,
  };
};

/**
 * Remembers where the cards ([data-watch]) in `root` lie. Call the result once they are laid out anew, before that is
 * painted, and each card moves from its old place to its new one.
 */
export function pickUp(root: HTMLElement): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const places = new Map(
    cardsIn(root).map((card) => [card.dataset.watch, { ...placeOf(card), behind: card.hasAttribute('data-behind') }]),
  );

  return () => {
    const cards = cardsIn(root).flatMap((card) => {
      const from = places.get(card.dataset.watch);
      return from ? [{ card, from, behind: card.hasAttribute('data-behind') }] : [];
    });
    // The labels are new elements: they fade only if the first style they get is the one they had before.
    for (const { card, from } of cards) card.toggleAttribute('data-behind', from.behind);
    // All read before anything moves, or every card would cost a new layout.
    const moves = cards.map((move) => ({ ...move, to: placeOf(move.card) }));
    for (const { card, behind } of cards) card.toggleAttribute('data-behind', behind);

    moves.forEach(({ card, from, to }, i) => {
      const still = {
        // The order in the pile holds on the way in and on the way out.
        zIndex: to.zIndex === 'auto' ? from.zIndex : to.zIndex,
        // A card flying under the pointer must not open its pile.
        pointerEvents: 'none',
      };
      card.animate(
        // Without an end, so it lands where the card belongs even if that changes on the way.
        [{ ...still, transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) ${from.transform}` }, still],
        {
          duration: DURATION_MS,
          delay: Math.min(i * STAGGER_MS, LAST_START_MS),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      );
    });

    // A pile scrolls sideways, and would cut off the cards on their way in.
    for (const pile of root.querySelectorAll('[data-pile]'))
      pile.animate({ overflow: ['visible', 'visible'] }, DURATION_MS + LAST_START_MS);
    for (const title of root.querySelectorAll('h2'))
      title.animate({ opacity: [0, 1] }, { duration: DURATION_MS, easing: 'ease-out' });
  };
}
