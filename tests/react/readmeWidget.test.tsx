import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';
import {
  FieldShell,
  SchemaForm,
  ariaState,
  useFieldAccessibility,
  type WidgetProps,
} from '../../src';

// The custom widget example from the README, kept here so it is known to compile and work.

function StarsWidget(props: WidgetProps) {
  const { name, label, value, onChange, onBlur, required, help, error, disabled, theme } = props;
  const a11y = useFieldAccessibility({ required, help, error });
  const stars = typeof value === 'number' ? value : 0;
  return (
    <FieldShell
      ids={a11y.ids}
      name={name}
      label={label}
      required={required}
      help={help}
      error={error}
      theme={theme}
    >
      <View
        ref={props.inputRef}
        testID={`${name}-input`}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 5, now: stars, text: `${String(stars)} of 5 stars` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
          onChange(Math.max(0, Math.min(5, stars + step)));
          onBlur();
        }}
        {...a11y.control}
        style={{ flexDirection: 'row' }}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${String(n)} stars`}
            {...ariaState({ disabled })}
            disabled={disabled}
            onPress={() => {
              onChange(n);
              onBlur();
            }}
            style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 28, color: theme.colors.primary }}>
              {n <= stars ? '★' : '☆'}
            </Text>
          </Pressable>
        ))}
      </View>
    </FieldShell>
  );
}

describe('README custom widget example', () => {
  it('renders, takes a value by tap or by screen-reader action, and submits it', async () => {
    const save = jest.fn();
    await render(
      <SchemaForm
        schema={{
          type: 'object',
          required: ['rating'],
          properties: { rating: { type: 'integer', title: 'Rating', minimum: 1 } },
        }}
        uiSchema={{ rating: { 'ui:widget': 'stars' } }}
        widgets={{ stars: StarsWidget }}
        onSubmit={save}
      />,
    );
    const input = screen.getByTestId('rating-input');
    expect(input).toHaveProp('accessibilityHint', 'Required');
    await fireEvent.press(screen.getByRole('button', { name: '4 stars' }));
    await fireEvent(input, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(save).toHaveBeenCalledWith({ rating: 3 });
    });
  });
});
