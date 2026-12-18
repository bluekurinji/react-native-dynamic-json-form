import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { StepOrientation } from '../core/layout';

export interface StepPagerProps {
  index: number;
  orientation: StepOrientation;
  canGoBack: boolean;
  canGoNext: boolean;
  onNext: () => Promise<boolean>;
  onBack: () => boolean;
  /** The current page. */
  children: ReactNode;
}

/** Shows the current step's page. Swiping is added on top of this. */
export function StepPager({ index, children }: StepPagerProps) {
  return (
    <View key={index} testID="steps-page" style={styles.page}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
});
