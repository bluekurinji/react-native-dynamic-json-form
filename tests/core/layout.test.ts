import {
  FORM_LAYOUTS,
  SWIPE_START,
  claimsDrag,
  dragOffset,
  isFormLayout,
  progressLabel,
  resolveLayout,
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

describe('claimsDrag', () => {
  it('takes drags along the axis once they move far enough', () => {
    expect(claimsDrag({ dx: 0, dy: -(SWIPE_START + 1) }, 'vertical')).toBe(true);
    expect(claimsDrag({ dx: 0, dy: -SWIPE_START }, 'vertical')).toBe(false);
    expect(claimsDrag({ dx: 30, dy: 2 }, 'horizontal')).toBe(true);
  });

  it('leaves drags across the axis to others', () => {
    expect(claimsDrag({ dx: 40, dy: 20 }, 'vertical')).toBe(false);
    expect(claimsDrag({ dx: 20, dy: 40 }, 'horizontal')).toBe(false);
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
