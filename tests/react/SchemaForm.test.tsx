import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createRef, type RefObject } from 'react';
import { Text, useColorScheme } from 'react-native';
import type { JSONSchema, MappedErrors, UiSchema } from '../../src/core/types';
import { SchemaForm, type SchemaFormRef } from '../../src/react/SchemaForm';
import { LARGE_TEXT_SCALE, darkTheme, defaultTheme } from '../../src/theme';
import type { WidgetProps, Widgets } from '../../src/widgets/types';

const schema: JSONSchema = {
  type: 'object',
  required: ['from', 'cabin'],
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$', maxLength: 3 },
    passengers: { type: 'integer', title: 'Passengers', minimum: 1, maximum: 9, default: 1 },
    cabin: {
      type: 'string',
      title: 'Cabin',
      oneOf: [
        { const: 'economy', title: 'Economy' },
        { const: 'business', title: 'Business' },
      ],
    },
    flexible: { type: 'boolean', title: 'Flexible dates' },
  },
};
const uiSchema: UiSchema = {
  from: { 'ui:errorMessages': { pattern: 'Use a 3-letter airport code' } },
};

/** The form behind a ref, failing the test if it is not mounted. */
function mounted(ref: RefObject<SchemaFormRef | null>): SchemaFormRef {
  if (!ref.current) throw new Error('form not mounted');
  return ref.current;
}

async function fillValid() {
  await fireEvent.changeText(screen.getByTestId('from-input'), 'YYC');
  await fireEvent.press(screen.getByRole('radio', { name: 'Business' }));
}

describe('SchemaForm', () => {
  it('renders every field from a schema alone, in order, with the right widget', async () => {
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    expect(screen.getByTestId('from-input').type).toBe('TextInput');
    expect(screen.getByTestId('passengers-input')).toHaveDisplayValue('1');
    expect(screen.getByTestId('cabin-input')).toHaveProp('accessibilityRole', 'radiogroup');
    expect(screen.getAllByRole('radio', { checked: false })).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: 'Flexible dates' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeOnTheScreen();
  });

  it('submits valid data, without undefined values', async () => {
    const onSubmit = jest.fn();
    const onError = jest.fn<undefined, [MappedErrors]>();
    await render(<SchemaForm schema={schema} onSubmit={onSubmit} onError={onError} />);
    await fillValid();
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ from: 'YYC', passengers: 1, cabin: 'business' });
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it('blocks submit with invalid data, shows messages and calls onError', async () => {
    const onSubmit = jest.fn();
    const onError = jest.fn<undefined, [MappedErrors]>();
    await render(
      <SchemaForm schema={schema} uiSchema={uiSchema} onSubmit={onSubmit} onError={onError} />,
    );
    await fireEvent.changeText(screen.getByTestId('from-input'), 'yy');
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('from-error')).toHaveTextContent('Use a 3-letter airport code');
    expect(screen.getByTestId('cabin-error')).toHaveTextContent('This field is required.');
    expect(onError.mock.calls[0]?.[0]).toEqual({
      fields: {
        from: expect.objectContaining({ keyword: 'pattern' }) as unknown,
        cabin: expect.objectContaining({ keyword: 'required' }) as unknown,
      },
      form: [],
    });
  });

  it('validates on blur', async () => {
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    const passengers = screen.getByTestId('passengers-input');
    await fireEvent.changeText(passengers, '12');
    expect(screen.queryByTestId('passengers-error')).toBeNull();
    await fireEvent(passengers, 'blur');
    expect(await screen.findByTestId('passengers-error')).toHaveTextContent('Must be 9 or less.');
    expect(screen.queryByTestId('from-error')).toBeNull();
  });

  it('clears an error as soon as the value is fixed after a submit', async () => {
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByText('Submit'));
    expect(await screen.findByTestId('from-error')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('from-input'), 'YYC');
    await waitFor(() => {
      expect(screen.queryByTestId('from-error')).toBeNull();
    });
  });

  it('uses translateError', async () => {
    await render(
      <SchemaForm
        schema={schema}
        onSubmit={jest.fn()}
        translateError={({ keyword }) => (keyword === 'required' ? 'Obligatoire' : undefined)}
      />,
    );
    await fireEvent.press(screen.getByText('Submit'));
    expect(await screen.findByTestId('from-error')).toHaveTextContent('Obligatoire');
  });

  it('calls onChange with clean data and current errors', async () => {
    const onChange = jest.fn();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} onChange={onChange} />);
    await fireEvent.changeText(screen.getByTestId('from-input'), 'Y');
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        { from: 'Y', passengers: 1 },
        { fields: {}, form: [] },
      );
    });
    await fireEvent(screen.getByTestId('from-input'), 'blur');
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        { from: 'Y', passengers: 1 },
        { fields: { from: expect.objectContaining({ keyword: 'pattern' }) as unknown }, form: [] },
      );
    });
  });

  it('starts from formData on top of schema defaults, and keeps unknown keys', async () => {
    const onSubmit = jest.fn();
    await render(
      <SchemaForm
        schema={schema}
        formData={{ from: 'YYZ', cabin: 'economy', tripId: 'abc' }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByTestId('from-input')).toHaveDisplayValue('YYZ');
    expect(screen.getByText('Economy')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        from: 'YYZ',
        passengers: 1,
        cabin: 'economy',
        tripId: 'abc',
      });
    });
  });

  it('drops keys that are not fields when stripUnknownFields is on', async () => {
    const onSubmit = jest.fn();
    await render(
      <SchemaForm
        schema={schema}
        formData={{ from: 'YYZ', cabin: 'economy', isAdmin: true }}
        stripUnknownFields
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ from: 'YYZ', passengers: 1, cabin: 'economy' });
    });
  });

  it('starts again when formData changes, but not when it is a new equal object', async () => {
    const { rerender } = await render(
      <SchemaForm schema={schema} formData={{ from: 'YYZ' }} onSubmit={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByTestId('from-input'), 'ABC');
    await rerender(
      <SchemaForm schema={{ ...schema }} formData={{ from: 'YYZ' }} onSubmit={jest.fn()} />,
    );
    expect(screen.getByTestId('from-input')).toHaveDisplayValue('ABC');
    await rerender(<SchemaForm schema={schema} formData={{ from: 'LHR' }} onSubmit={jest.fn()} />);
    await waitFor(() => {
      expect(screen.getByTestId('from-input')).toHaveDisplayValue('LHR');
    });
  });

  it('keeps what was typed when the parent passes new inline widgets or preferences', async () => {
    const { rerender } = await render(
      <SchemaForm schema={schema} widgets={{}} preferences={{}} onSubmit={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByTestId('from-input'), 'ABC');
    await rerender(
      <SchemaForm schema={schema} widgets={{}} preferences={{}} onSubmit={jest.fn()} />,
    );
    expect(screen.getByTestId('from-input')).toHaveDisplayValue('ABC');
  });

  it('uses custom widgets, by replacing a built-in or by ui:widget', async () => {
    function Stars({ label, value, onChange }: WidgetProps) {
      return (
        <Text
          testID="stars"
          onPress={() => {
            onChange(5);
          }}
        >
          {`${label}: ${String(value)}`}
        </Text>
      );
    }
    function MyCheckbox({ label }: WidgetProps) {
      return <Text>{`custom ${label}`}</Text>;
    }
    const onSubmit = jest.fn();
    await render(
      <SchemaForm
        schema={schema}
        uiSchema={{ passengers: { 'ui:widget': 'stars' } }}
        widgets={{ stars: Stars, checkbox: MyCheckbox }}
        formData={{ from: 'YYC', cabin: 'economy' }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('custom Flexible dates')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('stars'));
    expect(screen.getByText('Passengers: 5')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ passengers: 5 }));
    });
  });

  it('falls back to the schema widget for an unknown ui:widget, with a warning', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render(
      <SchemaForm
        schema={schema}
        uiSchema={{ from: { 'ui:widget': 'fancy' } }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('from-input').type).toBe('TextInput');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('No widget named "fancy"'));
  });

  // Every built-in now has a component, so only a `widgets` prop that maps a name to
  // undefined (say, a spread of a partial object) leaves a field with nothing to render.
  it('skips a field when no widget is left, with a warning, unless warnings are off', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rated: JSONSchema = {
      type: 'object',
      properties: { stars: { type: 'integer' }, note: { type: 'string' } },
    };
    const ui: UiSchema = { stars: { 'ui:widget': 'rating' } };
    const widgets = { integer: undefined } as unknown as Widgets;
    const { rerender } = await render(
      <SchemaForm schema={rated} uiSchema={ui} widgets={widgets} onSubmit={jest.fn()} />,
    );
    expect(screen.queryByTestId('stars-input')).toBeNull();
    expect(screen.getByTestId('note-input')).toBeOnTheScreen();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Skipped field "stars"'));
    warn.mockClear();
    await rerender(
      <SchemaForm
        schema={rated}
        uiSchema={ui}
        widgets={widgets}
        warn={false}
        onSubmit={jest.fn()}
      />,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('renders an array of choices as checkboxes and submits the chosen values', async () => {
    const onSubmit = jest.fn();
    const tags: JSONSchema = {
      type: 'object',
      properties: {
        tags: { type: 'array', items: { enum: ['a', 'b', 'c'] }, uniqueItems: true, maxItems: 2 },
      },
    };
    await render(<SchemaForm schema={tags} onSubmit={onSubmit} />);
    for (const name of ['c', 'a', 'b']) {
      await fireEvent.press(screen.getByRole('checkbox', { name }));
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => {
      expect(screen.getByTestId('tags-error')).toBeOnTheScreen();
    });
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'b' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ tags: ['a', 'c'] });
    });
  });

  it('reports unsupported parts through onUnsupported', async () => {
    const onUnsupported = jest.fn();
    await render(
      <SchemaForm
        schema={{ type: 'object', properties: { file: { type: 'string', format: 'binary' } } }}
        warn={false}
        onUnsupported={onUnsupported}
        onSubmit={jest.fn()}
      />,
    );
    expect(onUnsupported).toHaveBeenCalledWith(expect.objectContaining({ field: 'file' }));
  });

  it('applies the theme', async () => {
    await render(
      <SchemaForm
        schema={schema}
        theme={{ colors: { primary: '#ff0000' } }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('submit')).toHaveStyle({ backgroundColor: '#ff0000' });
  });

  // React Native's Jest preset replaces useColorScheme with a jest.fn returning 'light'.
  it('follows the device dark mode, unless colorScheme forces one', async () => {
    const deviceScheme = jest.mocked(useColorScheme);
    deviceScheme.mockReturnValue('dark');
    try {
      const { rerender } = await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
      expect(screen.getByTestId('submit')).toHaveStyle({
        backgroundColor: darkTheme.colors.primary,
      });
      expect(screen.getByTestId('from-label')).toHaveStyle({ color: darkTheme.colors.text });
      await rerender(<SchemaForm schema={schema} colorScheme="light" onSubmit={jest.fn()} />);
      expect(screen.getByTestId('submit')).toHaveStyle({
        backgroundColor: defaultTheme.colors.primary,
      });
      deviceScheme.mockReturnValue(null);
      await rerender(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
      expect(screen.getByTestId('from-label')).toHaveStyle({ color: defaultTheme.colors.text });
      await rerender(<SchemaForm schema={schema} colorScheme="dark" onSubmit={jest.fn()} />);
      expect(screen.getByTestId('from-label')).toHaveStyle({ color: darkTheme.colors.text });
    } finally {
      deviceScheme.mockReturnValue('light');
    }
  });

  it('applies per-mode theme overrides', async () => {
    await render(
      <SchemaForm
        schema={schema}
        colorScheme="dark"
        theme={{ dark: { colors: { primary: '#00ff00' } }, light: { colors: { primary: 'x' } } }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('submit')).toHaveStyle({ backgroundColor: '#00ff00' });
  });

  it('makes text larger with the largeText preference', async () => {
    const { rerender } = await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    expect(screen.getByTestId('from-label')).toHaveStyle({
      fontSize: defaultTheme.fontSize.label,
    });
    await rerender(
      <SchemaForm schema={schema} preferences={{ largeText: true }} onSubmit={jest.fn()} />,
    );
    expect(screen.getByTestId('from-label')).toHaveStyle({
      fontSize: Math.round(defaultTheme.fontSize.label * LARGE_TEXT_SCALE),
    });
  });

  it('uses submitLabel, and hideSubmit with ref.submit()', async () => {
    const onSubmit = jest.fn();
    const ref = createRef<SchemaFormRef>();
    const { rerender } = await render(
      <SchemaForm schema={schema} submitLabel="Search" onSubmit={onSubmit} />,
    );
    expect(screen.getByText('Search')).toBeOnTheScreen();
    await rerender(<SchemaForm ref={ref} schema={schema} hideSubmit onSubmit={onSubmit} />);
    expect(screen.queryByTestId('submit')).toBeNull();
    await fillValid();
    await act(() => mounted(ref).submit());
    expect(onSubmit).toHaveBeenCalledWith({ from: 'YYC', passengers: 1, cabin: 'business' });
  });

  it('ref.getValues() and ref.reset()', async () => {
    const ref = createRef<SchemaFormRef>();
    await render(
      <SchemaForm ref={ref} schema={schema} formData={{ from: 'YYZ' }} onSubmit={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByTestId('from-input'), 'ABC');
    expect(mounted(ref).getValues()).toEqual({ from: 'ABC', passengers: 1 });
    await act(() => {
      mounted(ref).reset();
    });
    expect(screen.getByTestId('from-input')).toHaveDisplayValue('YYZ');
    await act(() => {
      mounted(ref).reset({ from: 'LHR' });
    });
    expect(mounted(ref).getValues()).toEqual({ from: 'LHR', passengers: 1 });
  });

  it('disables every field and the button', async () => {
    await render(<SchemaForm schema={schema} disabled onSubmit={jest.fn()} />);
    expect(screen.getByTestId('from-input')).toBeDisabled();
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByTestId('submit')).toBeDisabled();
  });

  it('applies ui:disabled and ui:readonly per field', async () => {
    await render(
      <SchemaForm
        schema={schema}
        uiSchema={{ from: { 'ui:disabled': true }, passengers: { 'ui:readonly': true } }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('from-input')).toBeDisabled();
    expect(screen.getByTestId('passengers-input')).toBeDisabled();
    expect(screen.getByRole('checkbox')).not.toBeDisabled();
  });

  it('shows errors that belong to no field above the button', async () => {
    const onError = jest.fn<undefined, [MappedErrors]>();
    await render(
      <SchemaForm
        schema={{ ...schema, minProperties: 5 }}
        formData={{ from: 'YYC', cabin: 'economy' }}
        onSubmit={jest.fn()}
        onError={onError}
      />,
    );
    await fireEvent.press(screen.getByText('Submit'));
    expect(await screen.findByTestId('form-errors')).toHaveTextContent('This value is not valid.');
    expect(onError.mock.calls[0]?.[0].form).toEqual([
      expect.objectContaining({ keyword: 'minProperties' }),
    ]);
  });

  it('shows a heading for nested objects', async () => {
    await render(
      <SchemaForm
        schema={{
          type: 'object',
          properties: {
            name: { type: 'string' },
            address: {
              type: 'object',
              title: 'Address',
              properties: { city: { type: 'string' }, zip: { type: 'string' } },
            },
          },
        }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getAllByRole('header').map((node) => node.props.children as unknown)).toEqual([
      'Address',
    ]);
    expect(screen.getByTestId('address.city-input')).toBeOnTheScreen();
  });

  it('waits for an async onSubmit and disables the button meanwhile', async () => {
    let finish: () => void = () => undefined;
    const onSubmit = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await render(
      <SchemaForm
        schema={schema}
        formData={{ from: 'YYC', cabin: 'economy' }}
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(screen.getByTestId('submit')).toBeDisabled();
    });
    await act(() => {
      finish();
    });
    await waitFor(() => {
      expect(screen.getByTestId('submit')).not.toBeDisabled();
    });
  });
});
