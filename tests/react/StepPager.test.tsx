import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import type { JSONSchema } from '../../src/core/types';
import { SchemaForm } from '../../src/react/SchemaForm';

const schema: JSONSchema = {
  type: 'object',
  required: ['from'],
  properties: {
    from: { type: 'string', title: 'From' },
    to: { type: 'string', title: 'To' },
  },
};

const PAGE = { width: 400, height: 600 };

/**
 * Calls an element's own handler. RNTL's fireEvent first asks the nearest touch responder
 * whether it wants the touch, with no event; PanResponder then declines, and the event is
 * dropped. On a device the responder system passes real events, so call the handler directly.
 */
async function call(testID: string, handler: string, event: unknown): Promise<unknown> {
  const props = screen.getByTestId(testID).props as Record<string, (e: unknown) => unknown>;
  let result: unknown;
  await act(() => {
    result = props[handler]?.(event);
  });
  return result;
}

const layoutEvent = (width: number, height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width, height } },
});

async function renderPager(layout: 'steps-horizontal' | 'steps-vertical', formData = {}) {
  await render(
    <SchemaForm schema={schema} layout={layout} formData={formData} onSubmit={jest.fn()} />,
  );
  await call('steps-pager', 'onLayout', layoutEvent(PAGE.width, PAGE.height));
}

/** A touch event as the responder system sends it: one finger, moved from prev to cur. */
function touch(prev: [number, number, number], cur: [number, number, number], active = 1) {
  const [px, py, pt] = prev;
  const [x, y, t] = cur;
  return {
    nativeEvent: { touches: active ? [{}] : [], changedTouches: [{}] },
    touchHistory: {
      numberActiveTouches: active,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: t,
      touchBank: [
        {
          touchActive: true,
          startPageX: 200,
          startPageY: 300,
          startTimeStamp: 1,
          currentPageX: 200 + x,
          currentPageY: 300 + y,
          currentTimeStamp: t,
          previousPageX: 200 + px,
          previousPageY: 300 + py,
          previousTimeStamp: pt,
        },
      ],
    },
  };
}

/** Drags through the points ([dx, dy, ms] from the start), then lets go. */
async function drag(first: [number, number, number], ...points: [number, number, number][]) {
  // As the responder system does: the first move goes through the capture phase, then the
  // pager is asked whether it wants the touch. Only if it does is it granted the rest.
  const start: [number, number, number] = [0, 0, 1];
  await call('steps-pager', 'onMoveShouldSetResponderCapture', touch(start, first));
  if (!(await call('steps-pager', 'onMoveShouldSetResponder', touch(start, first)))) return;
  await call('steps-pager', 'onResponderGrant', touch(first, first));
  let last = first;
  for (const point of points) {
    await call('steps-pager', 'onResponderMove', touch(last, point));
    last = point;
  }
  await call('steps-pager', 'onResponderRelease', touch(last, last, 0));
}

/** A slow, steady drag of the given distance (well under the flick speed). */
const slow = (dx: number, dy: number) =>
  drag([dx / 3, dy / 3, 201], [(2 * dx) / 3, (2 * dy) / 3, 401], [dx, dy, 601]);

const progress = () => screen.getByTestId('steps-progress');
const page = () => screen.getByTestId('steps-page');

// Native-driver animations run outside JavaScript, so in Jest they never move. Run them on the
// JavaScript driver here, as on web, so the tests can watch pages slide and settle.
beforeEach(() => {
  for (const name of ['spring', 'timing'] as const) {
    const original = Animated[name];
    jest
      .spyOn(Animated, name)
      .mockImplementation((value, config) =>
        original(value, { ...config, useNativeDriver: false }),
      );
  }
});

describe('swiping between steps', () => {
  it('moves on with a swipe right to left, and back with left to right', async () => {
    await renderPager('steps-horizontal', { from: 'YYC' });
    await slow(-150, 0);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
    await slow(150, 0);
    expect(progress()).toHaveTextContent('1 of 2');
  });

  it('moves on with a swipe up, and back with a swipe down, in the vertical layout', async () => {
    await renderPager('steps-vertical', { from: 'YYC' });
    await slow(0, -200);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
    await slow(0, 200);
    expect(progress()).toHaveTextContent('1 of 2');
  });

  it('springs back from a short drag, and from a drag along the wrong axis', async () => {
    await renderPager('steps-vertical', { from: 'YYC' });
    await slow(0, -60);
    await slow(-300, 0);
    expect(progress()).toHaveTextContent('1 of 2');
    await waitFor(() => {
      expect(page()).toHaveStyle({ transform: [{ translateY: 0 }] });
    });
  });

  it('takes a drag along its axis from the start, and leaves sideways drags alone', async () => {
    await renderPager('steps-vertical');
    const start: [number, number, number] = [0, 0, 1];
    const claims = async (to: [number, number, number]) => {
      // As the responder system does: the capture phase records the move, then the claim.
      await call('steps-pager', 'onMoveShouldSetResponderCapture', touch(start, to));
      return call('steps-pager', 'onMoveShouldSetResponder', touch(start, to));
    };
    expect(await claims([2, -30, 51])).toBe(true);
    await call('steps-pager', 'onResponderRelease', touch(start, start, 0));
    expect(await claims([-30, 2, 51])).toBe(false);
  });

  it('follows a quick flick even when it is short', async () => {
    await renderPager('steps-horizontal', { from: 'YYC' });
    await drag([-12, 0, 11], [-40, 0, 31]);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
  });

  it('follows the finger, held back where it cannot go', async () => {
    await renderPager('steps-horizontal');
    await call('steps-pager', 'onResponderGrant', touch([0, 0, 1], [0, 0, 1]));
    await call('steps-pager', 'onResponderMove', touch([0, 0, 1], [90, 0, 301]));
    // Back from the first page: a third of the way.
    expect(page()).toHaveStyle({ transform: [{ translateX: 30 }] });
    await call('steps-pager', 'onResponderMove', touch([90, 0, 301], [-90, 0, 601]));
    // Forward is allowed until the field is checked on release.
    expect(page()).toHaveStyle({ transform: [{ translateX: -90 }] });
    await call('steps-pager', 'onResponderTerminate', touch([-90, 0, 601], [-90, 0, 601], 0));
    await waitFor(() => {
      expect(page()).toHaveStyle({ transform: [{ translateX: 0 }] });
    });
  });

  it('will not swipe past a field that is not valid, and shows why', async () => {
    await renderPager('steps-horizontal');
    await slow(-150, 0);
    await waitFor(() => {
      expect(screen.getByTestId('from-error')).toBeOnTheScreen();
    });
    expect(progress()).toHaveTextContent('1 of 2');
    await waitFor(() => {
      expect(page()).toHaveStyle({ transform: [{ translateX: 0 }] });
    });
  });

  it('does not swipe past the summary or before the first field', async () => {
    await renderPager('steps-horizontal', { from: 'YYC' });
    await slow(150, 0);
    expect(progress()).toHaveTextContent('1 of 2');
    await fireEvent.press(screen.getByTestId('steps-next'));
    await fireEvent.press(screen.getByTestId('steps-next'));
    await waitFor(() => {
      expect(screen.getByTestId('steps-summary')).toBeOnTheScreen();
    });
    await slow(-150, 0);
    expect(screen.getByTestId('steps-summary')).toBeOnTheScreen();
  });

  it('slides the new page in from the side it is coming from', async () => {
    await renderPager('steps-horizontal', { from: 'YYC' });
    await fireEvent.press(screen.getByTestId('steps-next'));
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
    expect(page()).not.toHaveStyle({ transform: [{ translateX: 0 }] });
    await waitFor(() => {
      expect(page()).toHaveStyle({ transform: [{ translateX: 0 }] });
    });
  });

  it('does not slide when the system asks for reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValueOnce(true);
    await renderPager('steps-horizontal', { from: 'YYC' });
    await fireEvent.press(screen.getByTestId('steps-next'));
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
    expect(page()).toHaveStyle({ transform: [{ translateX: 0 }] });
  });

  it('still swipes to the next field when the field is taller than the page', async () => {
    await renderPager('steps-horizontal', { from: 'YYC' });
    await call('steps-content', 'onLayout', layoutEvent(400, 900));
    await slow(-150, 0);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
  });

  it('has no scroll view, so no scroll bars, on a tall page', async () => {
    await renderPager('steps-vertical', { from: 'YYC' });
    await call('steps-content', 'onLayout', layoutEvent(400, 900));
    expect(screen.queryByTestId('steps-scroll')).toBeNull();
    // No native scroll view anywhere in the rendered tree.
    expect(JSON.stringify(screen.toJSON())).not.toContain('RCTScrollView');
  });
});

describe('a field taller than the page', () => {
  const scrolled = () => screen.getByTestId('steps-scroller');
  const at = (y: number) => ({ transform: [{ translateY: -y }] });
  async function tall(layout: 'steps-horizontal' | 'steps-vertical') {
    await renderPager(layout, { from: 'YYC' });
    // 300 points more than the 600-point pager.
    await call('steps-content', 'onLayout', layoutEvent(400, 900));
  }

  it('vertical layout: scrolls to the end first, then the next swipe moves on', async () => {
    await tall('steps-vertical');
    await slow(0, -200);
    expect(progress()).toHaveTextContent('1 of 2');
    expect(scrolled()).toHaveStyle(at(200));
    await slow(0, -200);
    expect(progress()).toHaveTextContent('1 of 2');
    expect(scrolled()).toHaveStyle(at(300));
    await slow(0, -200);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
  });

  it('vertical layout: scrolls back to the top before a swipe down goes back', async () => {
    await tall('steps-vertical');
    await slow(0, -150);
    await slow(0, 200);
    expect(scrolled()).toHaveStyle(at(0));
    expect(progress()).toHaveTextContent('1 of 2');
  });

  it('horizontal layout: up and down scroll, left and right change page', async () => {
    await tall('steps-horizontal');
    await slow(0, -120);
    expect(scrolled()).toHaveStyle(at(120));
    expect(progress()).toHaveTextContent('1 of 2');
    await slow(-150, 0);
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 2');
    });
    // A new page starts at its top.
    expect(scrolled()).toHaveStyle(at(0));
  });

  it('keeps scrolling after a fling, and stops at the end', async () => {
    await tall('steps-horizontal');
    // Animated's clock is Date.now(), and Jest runs animation frames back to back: two frames
    // in the same millisecond look like a stop. Make each reading one 16 ms frame later.
    let now = Date.now();
    jest.spyOn(Date, 'now').mockImplementation(() => (now += 16));
    await drag([0, -20, 11], [0, -60, 31]);
    await waitFor(() => {
      expect(scrolled()).toHaveStyle(at(300));
    });
    jest.mocked(Date.now).mockRestore();
    expect(progress()).toHaveTextContent('1 of 2');
  });

  it('scrolls with the mouse wheel on web, within the page', async () => {
    await tall('steps-vertical');
    const preventDefault = jest.fn();
    await call('steps-pager', 'onWheel', { deltaY: 100, preventDefault });
    expect(scrolled()).toHaveStyle(at(100));
    expect(preventDefault).toHaveBeenCalled();
    await call('steps-pager', 'onWheel', { deltaY: 1000 });
    expect(scrolled()).toHaveStyle(at(300));
    await call('steps-pager', 'onWheel', { deltaY: 0 });
    expect(scrolled()).toHaveStyle(at(300));
  });

  it('leaves the wheel to the browser when the page fits', async () => {
    await renderPager('steps-vertical');
    const preventDefault = jest.fn();
    await call('steps-pager', 'onWheel', { deltaY: 100, preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('stays in view when the page gets shorter, for example when the keyboard opens', async () => {
    await tall('steps-vertical');
    await slow(0, -200);
    await call('steps-content', 'onLayout', layoutEvent(400, 700));
    expect(scrolled()).toHaveStyle(at(100));
  });

  it('with a screen reader on, scrolls natively with no bars, and leaves swipes alone', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValueOnce(true);
    await renderPager('steps-vertical', { from: 'YYC' });
    const scroll = screen.getByTestId('steps-scroll');
    expect(scroll).toHaveProp('showsVerticalScrollIndicator', false);
    expect(scroll).toHaveProp('showsHorizontalScrollIndicator', false);
    expect(screen.getByTestId('steps-pager').props).not.toHaveProperty('onResponderMove');
  });
});
