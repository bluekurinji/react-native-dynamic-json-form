import { render, screen } from '@testing-library/react-native';
import { act } from 'react';
import { Platform, Text } from 'react-native';
import { ChoicePressable } from '../../src/widgets/ChoicePressable';

type KeyDown = (event: { key: string; preventDefault: () => void }) => void;

async function renderChoice(disabled = false) {
  const onPress = jest.fn();
  await render(
    <ChoicePressable
      testID="choice"
      accessibilityRole="radio"
      disabled={disabled}
      onPress={onPress}
    >
      <Text>Window</Text>
    </ChoicePressable>,
  );
  return onPress;
}

const keyDown = (key: string) => {
  const preventDefault = jest.fn();
  const handler = screen.getByTestId('choice').props.onKeyDown as KeyDown | undefined;
  act(() => {
    handler?.({ key, preventDefault });
  });
  return preventDefault;
};

describe('ChoicePressable', () => {
  it('on web, chooses with Space (React Native Web only does that for buttons)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const onPress = await renderChoice();
    expect(keyDown(' ')).toHaveBeenCalled();
    expect(keyDown('Spacebar')).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('on web, leaves other keys alone, and does nothing when disabled', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const onPress = await renderChoice(true);
    expect(keyDown('a')).not.toHaveBeenCalled();
    expect(keyDown(' ')).toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('on Android and iOS, is a plain Pressable', async () => {
    await renderChoice();
    expect(screen.getByTestId('choice').props.onKeyDown).toBeUndefined();
  });
});
