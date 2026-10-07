/** Pixels a mouse must move before a press becomes a drag instead of a click. */
export const DRAG_THRESHOLD_PX = 5;

export type ScrollDirection = -1 | 1;

export function hasDragStarted(startX: number, currentX: number) {
  return Math.abs(currentX - startX) > DRAG_THRESHOLD_PX;
}

export function dragScrollLeft(
  startScrollLeft: number,
  startX: number,
  currentX: number,
) {
  return startScrollLeft - (currentX - startX);
}

export function keyToDirection(key: string): ScrollDirection | undefined {
  if (key === "ArrowLeft") return -1;
  if (key === "ArrowRight") return 1;
  return undefined;
}

/** Scroll by roughly a viewport, keeping one card visible for context. */
export function pageScrollAmount(clientWidth: number, cardStep: number) {
  return Math.max(cardStep, clientWidth - cardStep);
}

export function scrollEdges(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
) {
  return {
    canScrollLeft: scrollLeft > 1,
    canScrollRight: scrollLeft + clientWidth < scrollWidth - 1,
  };
}
