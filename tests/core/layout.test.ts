import {
  FORM_LAYOUTS,
  SWIPE_START,
  clampScroll,
  dragMode,
  dragOffset,
  isFormLayout,
  progressLabel,
  resolveLayout,
  scrollLimit,
  stepOrientation,
  swipeIntent,
} from '../../src/core/layout';

describe('resolveLayout', () => {
  it('uses the app prop, then the user preference, then full', () => {
    expect(resolveLayout('steps-vertical', 'steps-horizontal')).toBe('steps-vertical');
    expect(resolveLayout(undefined, 'steps-horizontal')).toBe('steps-horizontal');
    expect(resolveLayout()).toBe('full');
    expect(resolveLayout('full', 'steps-vertical')).toBe('full');
  });

  it('skips values it does not know', () => {
    expect(resolveLayout('carousel', 'steps-vertical')).toBe('steps-vertical');
    expect(resolveLayout(undefined, 'grid')).toBe('full');
    expect(resolveLayout(3, null)).toBe('full');
  });

  it('knows the three layouts', () => {
    expect(FORM_LAYOUTS).toEqual(['full', 'steps-vertical', 'steps-horizontal']);
    expect(FORM_LAYOUTS.every(isFormLayout)).toBe(true);
    expect(isFormLayout('toString')).toBe(false);
  });

  it('gives the step direction', () => {
    expect(stepOrientation('steps-vertical')).toBe('vertical');
    expect(stepOrientation('steps-horizontal')).toBe('horizontal');
    expect(stepOrientation('full')).toBeUndefined();
  });
});

describe('swipeIntent', () => {
  const page = 600;
  const still = { vx: 0, vy: 0 };

  it('moves on when swiping up (vertical) or left (horizontal) far enough', () => {
    expect(swipeIntent({ dx: 0, dy: -130, ...still }, 'vertical', page)).toBe('next');
    expect(swipeIntent({ dx: -130, dy: 0, ...still }, 'horizontal', page)).toBe('next');
  });

  it('goes back when swiping down or right', () => {
    expect(swipeIntent({ dx: 0, dy: 130, ...still }, 'vertical', page)).toBe('back');
    expect(swipeIntent({ dx: 130, dy: 0, ...still }, 'horizontal', page)).toBe('back');
  });

  it('springs back from a short, slow drag', () => {
    expect(swipeIntent({ dx: 0, dy: -100, ...still }, 'vertical', page)).toBeUndefined();
    expect(swipeIntent({ dx: 0, dy: 0, ...still }, 'vertical', 0)).toBeUndefined();
  });

  it('follows a quick flick even when it is short', () => {
    expect(swipeIntent({ dx: 0, dy: -20, vx: 0, vy: -0.8 }, 'vertical', page)).toBe('next');
    expect(swipeIntent({ dx: 20, dy: 0, vx: 0.8, vy: 0 }, 'horizontal', page)).toBe('back');
  });

  it('cancels when a long drag ends with a flick the other way', () => {
    expect(swipeIntent({ dx: 0, dy: -200, vx: 0, vy: 0.9 }, 'vertical', page)).toBeUndefined();
  });

  it('ignores movement across the axis', () => {
    expect(swipeIntent({ dx: -300, dy: 0, vx: -2, vy: 0 }, 'vertical', page)).toBeUndefined();
  });
});

describe('dragOffset', () => {
  it('follows the finger when the move is allowed', () => {
    expect(dragOffset(-90, true, true)).toBe(-90);
    expect(dragOffset(90, true, false)).toBe(90);
  });

  it('holds back forward drags from a page that is not valid, and drags past the ends', () => {
    expect(dragOffset(-90, true, false)).toBe(-30);
    expect(dragOffset(90, false, true)).toBe(30);
  });
});

describe('progressLabel', () => {
  it('counts from one', () => {
    expect(progressLabel(2, 7)).toBe('3 of 7');
  });
});

describe('scrolling a tall page', () => {
  it('scrolls as far as the page overflows', () => {
    expect(scrollLimit(900, 600)).toBe(300);
    expect(scrollLimit(400, 600)).toBe(0);
    expect(clampScroll(-5, 300)).toBe(0);
    expect(clampScroll(120, 300)).toBe(120);
    expect(clampScroll(400, 300)).toBe(300);
  });

  it('ignores drags that have not moved far enough', () => {
    expect(dragMode({ dx: 0, dy: -SWIPE_START }, 'vertical', 0, 300)).toBeUndefined();
  });

  it('horizontal layout: across changes page, up and down scroll a tall page', () => {
    expect(dragMode({ dx: -40, dy: 5 }, 'horizontal', 0, 300)).toBe('page');
    expect(dragMode({ dx: -40, dy: 5 }, 'horizontal', 0, 0)).toBe('page');
    expect(dragMode({ dx: 5, dy: -40 }, 'horizontal', 0, 300)).toBe('scroll');
    expect(dragMode({ dx: 5, dy: -40 }, 'horizontal', 0, 0)).toBeUndefined();
  });

  it('vertical layout: scrolls to the end first, then a new drag changes page', () => {
    expect(dragMode({ dx: 0, dy: -40 }, 'vertical', 0, 0)).toBe('page');
    expect(dragMode({ dx: 0, dy: -40 }, 'vertical', 0, 300)).toBe('scroll');
    expect(dragMode({ dx: 0, dy: -40 }, 'vertical', 300, 300)).toBe('page');
    expect(dragMode({ dx: 0, dy: 40 }, 'vertical', 300, 300)).toBe('scroll');
    expect(dragMode({ dx: 0, dy: 40 }, 'vertical', 0, 300)).toBe('page');
    expect(dragMode({ dx: -40, dy: 5 }, 'vertical', 0, 300)).toBeUndefined();
  });
});
