/**
 * Form layouts (requirements feature 10): the whole form, or one field at a time with a
 * swipe top to bottom or right to left. Pure functions, so the rules are tested without React.
 */

export const FORM_LAYOUTS = ['full', 'steps-vertical', 'steps-horizontal'] as const;
export type FormLayout = (typeof FORM_LAYOUTS)[number];
export type StepOrientation = 'vertical' | 'horizontal';

export function isFormLayout(value: unknown): value is FormLayout {
  return typeof value === 'string' && (FORM_LAYOUTS as readonly string[]).includes(value);
}

/**
 * The layout to use: the app's `layout` prop, then the user's preference, then `full`.
 * Unknown values (say, a preference saved by a newer app version) are skipped.
 */
export function resolveLayout(appLayout?: unknown, userLayout?: unknown): FormLayout {
  if (isFormLayout(appLayout)) return appLayout;
  if (isFormLayout(userLayout)) return userLayout;
  return 'full';
}

export function stepOrientation(layout: FormLayout): StepOrientation | undefined {
  if (layout === 'steps-vertical') return 'vertical';
  if (layout === 'steps-horizontal') return 'horizontal';
  return undefined;
}

/** A finished drag: distance and speed (points per millisecond), as PanResponder reports. */
export interface Drag {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
}

/** A page change needs a drag over this share of the page, or a flick at this speed. */
export const SWIPE_DISTANCE = 0.2;
export const SWIPE_VELOCITY = 0.5;
/** Movement (points) before a drag counts as a swipe rather than a tap. */
export const SWIPE_START = 10;

/**
 * Whether a drag along the pager's axis should take the gesture: it has moved far enough,
 * and more along the axis than across it (so a sideways drag in a vertical pager does not).
 */
export function claimsDrag(drag: Pick<Drag, 'dx' | 'dy'>, orientation: StepOrientation): boolean {
  const along = Math.abs(orientation === 'vertical' ? drag.dy : drag.dx);
  const across = Math.abs(orientation === 'vertical' ? drag.dx : drag.dy);
  return along > SWIPE_START && along > across;
}

/**
 * What a finished drag means. Swiping up (vertical) or left (horizontal) moves to the next
 * page, as in short-video feeds and card stacks; the opposite moves back. Too short and too
 * slow, it means nothing and the page springs back.
 */
export function swipeIntent(
  drag: Drag,
  orientation: StepOrientation,
  pageSize: number,
): 'next' | 'back' | undefined {
  const distance = orientation === 'vertical' ? drag.dy : drag.dx;
  const velocity = orientation === 'vertical' ? drag.vy : drag.vx;
  const far = pageSize > 0 && Math.abs(distance) >= pageSize * SWIPE_DISTANCE;
  const fast = Math.abs(velocity) >= SWIPE_VELOCITY;
  if (!far && !fast) return undefined;
  // A flick against the drag direction cancels it.
  const direction = fast ? Math.sign(velocity) : Math.sign(distance);
  if (far && fast && Math.sign(velocity) !== Math.sign(distance)) return undefined;
  return direction < 0 ? 'next' : 'back';
}

/**
 * How far the page follows the finger. Past the first or last page, or forward from a page
 * that is not valid yet, it moves only a third as far, so the swipe feels held back.
 */
export function dragOffset(distance: number, canGoBack: boolean, canGoNext: boolean): number {
  const resisted = distance > 0 ? !canGoBack : !canGoNext;
  return resisted ? distance / 3 : distance;
}

/** "3 of 7". */
export function progressLabel(index: number, total: number): string {
  return `${index + 1} of ${total}`;
}
