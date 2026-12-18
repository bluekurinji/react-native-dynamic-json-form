import type { ComponentProps } from 'react';
import { Platform, Pressable, type GestureResponderEvent } from 'react-native';

/**
 * A Pressable for radio buttons and checkboxes. In the browser, Space is how a keyboard user
 * ticks a checkbox or chooses a radio button, but React Native Web presses a Pressable with
 * Space only when its role is button; this adds Space for the others (Enter already works).
 * On Android and iOS it is a plain Pressable.
 */
export function ChoicePressable(props: ComponentProps<typeof Pressable>) {
  if (Platform.OS !== 'web') return <Pressable {...props} />;
  const { onPress, disabled } = props;
  const onKeyDown = (event: { key: string; preventDefault: () => void }) => {
    if (event.key !== ' ' && event.key !== 'Spacebar') return;
    // Space would otherwise scroll the page.
    event.preventDefault();
    if (!disabled) onPress?.(event as unknown as GestureResponderEvent);
  };
  // React Native's types do not list onKeyDown; React Native Web passes it to the element.
  return <Pressable {...props} {...({ onKeyDown } as object)} />;
}
