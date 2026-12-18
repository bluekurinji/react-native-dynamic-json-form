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
import { claimsDrag, dragOffset, swipeIntent, type StepOrientation } from '../core/layout';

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

/**
 * Shows the current step and moves between steps with a swipe, using React Native's own
 * PanResponder and Animated (no gesture library), so it works on Android, iOS and web.
 * Swipe up or left to move on and down or right to go back; the page follows the finger,
 * held back where it cannot go. A new page slides in from the direction of travel, also after
 * a button or key, except when the system asks for reduced motion.
 */
export function StepPager(props: StepPagerProps) {
  const { index, orientation, children } = props;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = useState(0);
  const reduceMotion = useReduceMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const pageSize = orientation === 'vertical' ? size.height : size.width;
  const useNativeDriver = Platform.OS !== 'web';

  // Handlers read the latest props through a ref; the responder is created once.
  const latest = useRef({ ...props, pageSize, reduceMotion });
  latest.current = { ...props, pageSize, reduceMotion };

  const settle = () => {
    Animated.spring(offset, { toValue: 0, useNativeDriver, bounciness: 0 }).start();
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, drag) => claimsDrag(drag, latest.current.orientation),
        onPanResponderMove: (_, drag) => {
          const { orientation: axis, canGoBack, canGoNext } = latest.current;
          const distance = axis === 'vertical' ? drag.dy : drag.dx;
          offset.setValue(dragOffset(distance, canGoBack, canGoNext));
        },
        onPanResponderRelease: (_, drag) => {
          const current = latest.current;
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
      }),
    // offset and settle are stable for the component's life.
    [],
  );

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

  // A page taller than the pager scrolls inside itself; swiping then leaves it to scroll.
  const tall = size.height > 0 && contentHeight > size.height;
  const translate = orientation === 'vertical' ? { translateY: offset } : { translateX: offset };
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

  return (
    <View
      testID="steps-pager"
      style={styles.pager}
      onLayout={onLayout}
      {...(tall ? {} : responder.panHandlers)}
    >
      <Animated.View testID="steps-page" style={[styles.page, { transform: [translate] }]}>
        {tall ? (
          <ScrollView testID="steps-scroll" keyboardShouldPersistTaps="handled">
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </Animated.View>
    </View>
  );
}

/** Whether the system asks for less motion (iOS, Android, and prefers-reduced-motion on web). */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduce(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}

const styles = StyleSheet.create({
  pager: { flex: 1, overflow: 'hidden' },
  page: { flex: 1 },
});
