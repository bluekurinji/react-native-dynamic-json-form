import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { JSONSchema } from '../../src/core/types';
import { SchemaForm } from '../../src/react/SchemaForm';

const schema: JSONSchema = {
  type: 'object',
  required: ['country'],
  properties: {
    country: { type: 'string', title: 'Country' },
    note: { type: 'string', title: 'Note' },
  },
  if: { properties: { country: { const: 'US' } }, required: ['country'] },
  then: {
    properties: { zip: { type: 'string', title: 'ZIP', pattern: '^[0-9]{5}$' } },
    required: ['zip'],
  },
  else: { properties: { postcode: { type: 'string', title: 'Postcode', maxLength: 8 } } },
};

describe('conditional fields', () => {
  it('shows the fields of the branch that applies and switches when the value changes', async () => {
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    expect(screen.queryByTestId('zip-input')).toBeNull();
    expect(screen.getByTestId('postcode-input')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId('country-input'), 'US');
    expect(await screen.findByTestId('zip-input')).toBeOnTheScreen();
    expect(screen.queryByTestId('postcode-input')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('country-input'), 'CA');
    await waitFor(() => {
      expect(screen.queryByTestId('zip-input')).toBeNull();
    });
    expect(screen.getByTestId('postcode-input')).toBeOnTheScreen();
  });

  it('requires a field only while its branch applies and rejects bad input in it', async () => {
    const onSubmit = jest.fn();
    await render(<SchemaForm schema={schema} onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('country-input'), 'US');
    await screen.findByTestId('zip-input');

    await fireEvent.press(screen.getByText('Submit'));
    expect(await screen.findByTestId('zip-error')).toHaveTextContent('This field is required.');
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('zip-input'), 'abcde');
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(screen.getByTestId('zip-error')).not.toHaveTextContent('This field is required.');
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not submit the value of a field that is hidden again', async () => {
    const onSubmit = jest.fn();
    await render(<SchemaForm schema={schema} onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('country-input'), 'US');
    await fireEvent.changeText(await screen.findByTestId('zip-input'), '12345');
    await fireEvent.changeText(screen.getByTestId('country-input'), 'CA');
    await waitFor(() => {
      expect(screen.queryByTestId('zip-input')).toBeNull();
    });

    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ country: 'CA' });
    });
  });

  it('submits the branch values while the branch applies', async () => {
    const onSubmit = jest.fn();
    await render(<SchemaForm schema={schema} onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('country-input'), 'US');
    await fireEvent.changeText(await screen.findByTestId('zip-input'), '12345');
    await fireEvent.press(screen.getByText('Submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ country: 'US', zip: '12345' });
    });
  });

  it('shows dependentSchemas fields once the property has a value', async () => {
    const dependent: JSONSchema = {
      type: 'object',
      properties: { card: { type: 'string', title: 'Card' } },
      dependentSchemas: {
        card: { properties: { cvv: { type: 'string', title: 'CVV' } }, required: ['cvv'] },
      },
    };
    await render(<SchemaForm schema={dependent} onSubmit={jest.fn()} />);
    expect(screen.queryByTestId('cvv-input')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('card-input'), '4111');
    expect(await screen.findByTestId('cvv-input')).toBeOnTheScreen();
  });
});
