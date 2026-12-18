import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  clampScroll,
  dragMode,
  dragOffset,
  scrollLimit,
  swipeIntent,
  type StepOrientation,
} from '../core/layout';

export interface StepPagerProps {
  index: number;
  orientation: StepOrientation;
  canGoBack: boolean;
  canGoNext: boolean;
  /** Validates and moves on; false when the page is not valid. */
  onNext: () => Promise<boolean>;
  onBack: () => boolean;
  /** The current page. */
  children: ReactNode;
}

const SLIDE_MS = 220;
/** How quickly a flung page slows down (close to ScrollView's normal deceleration). */
const DECELERATION = 0.998;

/**
 * Shows the current step and moves between steps with a swipe, using React Native's own
 * PanResponder and Animated (no gesture library), so it works on Android, iOS and web.
 * Swipe up or left to move on and down or right to go back; the page follows the finger,
 * held back where it cannot go. A new page slides in from the direction of travel, also after
 * a button or key, except when the system asks for reduced motion.
 *
 * A page taller than the pager has no scroll view (and so no scroll bars): the same drag
 * scrolls it, with momentum, and on web the mouse wheel does too. In the vertical layout a
 * drag scrolls to the page's end, and the next drag from there changes the page. With a screen
 * reader on, the page is a native scroll view instead (bars hidden), which the screen reader
 * can move to show what it focuses; its users change steps with Next and Back.
 */
export function StepPager(props: StepPagerProps) {
  const { index, orientation, children } = props;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = useState(0);
  const reduceMotion = useAccessibilitySetting('reduceMotionChanged');
  const screenReader = useAccessibilitySetting('screenReaderChanged');
  const offset = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const scroll = useRef({ position: 0, start: 0 });
  const mode = useRef<'page' | 'scroll' | undefined>(undefined);
  // The distance moved before the pager took the touch; the grant starts again from 0.
  const claimed = useRef({ dx: 0, dy: 0 });
  const pageSize = orientation === 'vertical' ? size.height : size.width;
  const limit = screenReader ? 0 : scrollLimit(contentHeight, size.height);
  const useNativeDriver = Platform.OS !== 'web';

  // Handlers read the latest values through a ref; the responder is created once.
  const latest = useRef({ ...props, pageSize, limit });
  latest.current = { ...props, pageSize, limit };

  const responder = useMemo(() => {
    const withClaimed = <T extends { dx: number; dy: number }>(drag: T): T => ({
      ...drag,
      dx: drag.dx + claimed.current.dx,
      dy: drag.dy + claimed.current.dy,
    });
    const settle = () => {
      claimed.current = { dx: 0, dy: 0 };
      Animated.spring(offset, { toValue: 0, useNativeDriver, bounciness: 0 }).start();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, drag) => {
        const current = latest.current;
        mode.current = dragMode(drag, current.orientation, scroll.current.position, current.limit);
        claimed.current = mode.current ? { dx: drag.dx, dy: drag.dy } : { dx: 0, dy: 0 };
        return mode.current !== undefined;
      },
      onPanResponderGrant: () => {
        scrollY.stopAnimation();
        scroll.current.start = scroll.current.position;
      },
      onPanResponderMove: (_, move) => {
        const { orientation: axis, canGoBack, canGoNext, limit: max } = latest.current;
        const drag = withClaimed(move);
        if (mode.current === 'scroll') {
          scroll.current.position = clampScroll(scroll.current.start - drag.dy, max);
          scrollY.setValue(scroll.current.position);
          return;
        }
        const distance = axis === 'vertical' ? drag.dy : drag.dx;
        offset.setValue(dragOffset(distance, canGoBack, canGoNext));
      },
      onPanResponderRelease: (_, move) => {
        const current = latest.current;
        const drag = withClaimed(move);
        claimed.current = { dx: 0, dy: 0 };
        if (mode.current === 'scroll') {
          // Keep going after a fling; the listener below stops it at the ends.
          Animated.decay(scrollY, {
            velocity: -drag.vy,
            deceleration: DECELERATION,
            useNativeDriver: false,
          }).start();
          return;
        }
        const intent = swipeIntent(drag, current.orientation, current.pageSize);
        if (intent === 'next' && current.canGoNext) {
          void current.onNext().then((moved) => {
            if (!moved) settle();
          });
        } else if (!(intent === 'back' && current.canGoBack && current.onBack())) {
          settle();
        }
      },
      onPanResponderTerminate: settle,
      onPanResponderTerminationRequest: () => true,
    });
    // offset, scrollY and useNativeDriver are fixed for the component's life.
  }, []);

  // Momentum moves scrollY on its own; keep it inside the page and remember where it is.
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => {
      const clamped = clampScroll(value, latest.current.limit);
      scroll.current.position = clamped;
      if (clamped !== value) {
        scrollY.stopAnimation();
        scrollY.setValue(clamped);
      }
    });
    return () => {
      scrollY.removeListener(id);
    };
  }, [scrollY]);

  // A new page starts at its top.
  useEffect(() => {
    scrollY.stopAnimation();
    scroll.current.position = 0;
    scrollY.setValue(0);
  }, [index, scrollY]);

  // A page that got shorter, or a pager that got taller, keeps the page in view.
  useEffect(() => {
    if (scroll.current.position > limit) {
      scroll.current.position = limit;
      scrollY.setValue(limit);
    }
  }, [limit, scrollY]);

  // Slide the new page in from where the user was heading.
  const previous = useRef(index);
  useEffect(() => {
    const direction = Math.sign(index - previous.current);
    previous.current = index;
    if (direction === 0) return;
    if (reduceMotion || pageSize === 0) {
      offset.setValue(0);
      return;
    }
    offset.setValue(direction * pageSize);
    Animated.timing(offset, { toValue: 0, duration: SLIDE_MS, useNativeDriver }).start();
  }, [index, pageSize, reduceMotion, offset, useNativeDriver]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };

  const onWheel = (event: { deltaY?: number; preventDefault?: () => void }) => {
    if (limit === 0 || !event.deltaY) return;
    event.preventDefault?.();
    scrollY.stopAnimation();
    scroll.current.position = clampScroll(scroll.current.position + event.deltaY, limit);
    scrollY.setValue(scroll.current.position);
  };

  // The key gives each step fresh widget state. It sits here, not on the Animated.View,
  // which must stay mounted: a remount would leave a running animation on the old node.
  const content = (
    <View
      key={index}
      testID="steps-content"
      onLayout={(event) => {
        setContentHeight(event.nativeEvent.layout.height);
      }}
    >
      {children}
    </View>
  );

  const translate = orientation === 'vertical' ? { translateY: offset } : { translateX: offset };
  return (
    <View
      testID="steps-pager"
      style={styles.pager}
      onLayout={onLayout}
      {...(screenReader ? {} : responder.panHandlers)}
      // React Native Web passes wheel events through; React Native ignores the prop.
      {...({ onWheel } as object)}
    >
      <Animated.View testID="steps-page" style={[styles.page, { transform: [translate] }]}>
        {screenReader ? (
          <ScrollView
            testID="steps-scroll"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : (
          <Animated.View
            testID="steps-scroller"
            style={{ transform: [{ translateY: Animated.multiply(scrollY, -1) }] }}
          >
            {content}
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

const SETTINGS = {
  reduceMotionChanged: () => AccessibilityInfo.isReduceMotionEnabled(),
  screenReaderChanged: () => AccessibilityInfo.isScreenReaderEnabled(),
};

/**
 * An accessibility setting, kept current: reduced motion (iOS, Android, and
 * prefers-reduced-motion on web), or whether TalkBack, VoiceOver or another screen reader is on.
 */
function useAccessibilitySetting(event: keyof typeof SETTINGS): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let mounted = true;
    void SETTINGS[event]().then((value) => {
      if (mounted) setOn(value);
    });
    const subscription = AccessibilityInfo.addEventListener(event, setOn);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [event]);
  return on;
}

const styles = StyleSheet.create({
  pager: { flex: 1, overflow: 'hidden' },
  page: { flex: 1 },
});
