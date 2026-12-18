import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { createRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import type { JSONSchema, UiSchema } from '../../src/core/types';
import { SchemaForm, type SchemaFormRef } from '../../src/react/SchemaForm';

const schema: JSONSchema = {
  type: 'object',
  required: ['from', 'cabin'],
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$' },
    passengers: { type: 'integer', title: 'Passengers', minimum: 1, default: 1 },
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
const uiSchema: UiSchema = { from: { 'ui:errorMessages': { pattern: 'Use a 3-letter code' } } };

function renderSteps(props: Partial<React.ComponentProps<typeof SchemaForm>> = {}) {
  const onSubmit = jest.fn();
  const utils = render(
    <SchemaForm
      schema={schema}
      uiSchema={uiSchema}
      layout="steps-horizontal"
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit, utils };
}

const next = () => fireEvent.press(screen.getByTestId('steps-next'));
const back = () => fireEvent.press(screen.getByTestId('steps-back'));
const progress = () => screen.getByTestId('steps-progress');

/**
 * A summary row is a button named by its own text (question, then answer), so the name
 * matches what is shown (WCAG 2.5.3, label in name).
 */
function expectAnswer(name: string, question: string, answer: string) {
  const row = screen.getByTestId(`summary-${name}`);
  expect(row).not.toHaveProp('accessibilityLabel');
  expect(within(row).getByText(question)).toBeOnTheScreen();
  expect(within(row).getByText(answer)).toBeOnTheScreen();
}

describe('step layouts', () => {
  it('shows one field at a time with its progress, and no way back from the first', async () => {
    await renderSteps().utils;
    expect(progress()).toHaveTextContent('1 of 4');
    expect(screen.getByTestId('from-input')).toBeOnTheScreen();
    expect(screen.queryByTestId('passengers-input')).toBeNull();
    expect(screen.getByTestId('steps-back')).toBeDisabled();
    expect(screen.getByTestId('steps-bar', { includeHiddenElements: true })).toHaveStyle({
      width: '25%',
    });
  });

  it('will not move on until the field is valid, and says why', async () => {
    // React Native's Jest preset already mocks AccessibilityInfo; start from no calls.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderSteps().utils;
    await next();
    await waitFor(() => {
      expect(screen.getByTestId('from-error')).toHaveTextContent('This field is required.');
    });
    expect(progress()).toHaveTextContent('1 of 4');
    expect(announce).toHaveBeenLastCalledWith('From: This field is required.');
    await fireEvent.changeText(screen.getByTestId('from-input'), 'yy');
    await next();
    await waitFor(() => {
      expect(screen.getByTestId('from-error')).toHaveTextContent('Use a 3-letter code');
    });
    await fireEvent.changeText(screen.getByTestId('from-input'), 'YYC');
    await next();
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
  });

  it('always allows going back, even from a field that is not valid', async () => {
    await renderSteps({ formData: { from: 'YYC' } }).utils;
    await next();
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
    await fireEvent.changeText(screen.getByTestId('passengers-input'), '0');
    await back();
    expect(progress()).toHaveTextContent('1 of 4');
    expect(screen.getByTestId('from-input')).toHaveDisplayValue('YYC');
  });

  it('announces each step and moves screen-reader focus to it', async () => {
    // React Native's Jest preset already mocks AccessibilityInfo; start from no calls.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await renderSteps({ formData: { from: 'YYC' } }).utils;
    expect(announce).not.toHaveBeenCalled();
    await next();
    await waitFor(() => {
      expect(announce).toHaveBeenLastCalledWith('2 of 4: Passengers');
    });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenLastCalledWith(expect.anything(), 'focus');
  });

  it('ends with a summary of readable answers; each one goes back to its field', async () => {
    await renderSteps({ formData: { from: 'YYC', cabin: 'business', flexible: true } }).utils;
    for (let step = 2; step <= 4; step += 1) {
      await next();
      await waitFor(() => {
        expect(progress()).toHaveTextContent(`${step} of 4`);
      });
    }
    expect(screen.getByTestId('steps-next')).toHaveTextContent('Review');
    await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-summary')).toBeOnTheScreen();
    });
    expect(progress()).toHaveTextContent('Review');
    expect(screen.getByTestId('steps-bar', { includeHiddenElements: true })).toHaveStyle({
      width: '100%',
    });
    expectAnswer('cabin', 'Cabin', 'Business');
    expectAnswer('flexible', 'Flexible dates', 'Yes');
    expectAnswer('passengers', 'Passengers', '1');
    await fireEvent.press(screen.getByTestId('summary-cabin'));
    expect(progress()).toHaveTextContent('3 of 4');
    await fireEvent.press(screen.getByRole('radio', { name: 'Economy' }));
    await next();
    await next();
    await waitFor(() => {
      expectAnswer('cabin', 'Cabin', 'Economy');
    });
  });

  it('submits valid data from the summary', async () => {
    const { onSubmit, utils } = renderSteps({ formData: { from: 'YYC', cabin: 'economy' } });
    await utils;
    for (let i = 0; i < 4; i += 1) await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-summary')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ from: 'YYC', passengers: 1, cabin: 'economy' });
    });
  });

  it('goes to the first field with an error when ref.submit() is blocked', async () => {
    const ref = createRef<SchemaFormRef>();
    const onError = jest.fn();
    await renderSteps({ ref, hideSubmit: true, onError, formData: { from: 'YYC' } }).utils;
    await next();
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
    await ref.current?.submit();
    await waitFor(() => {
      expect(progress()).toHaveTextContent('3 of 4');
    });
    expect(screen.getByTestId('cabin-error')).toBeOnTheScreen();
    expect(onError).toHaveBeenCalled();
  });

  it('hides Submit on the summary with hideSubmit', async () => {
    await renderSteps({ hideSubmit: true, disabled: true }).utils;
    for (let i = 0; i < 4; i += 1) await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-summary')).toBeOnTheScreen();
    });
    expect(screen.queryByTestId('submit')).toBeNull();
  });

  it('lets a disabled form be browsed without validating', async () => {
    await renderSteps({ disabled: true }).utils;
    await next();
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
    expect(screen.queryByTestId('from-error')).toBeNull();
  });

  it('moves with arrow keys on web: left/right across, up/down top to bottom', async () => {
    const { utils } = renderSteps({ formData: { from: 'YYC' } });
    const { rerender } = await utils;
    const key = (k: string, tagName = 'DIV') =>
      fireEvent(screen.getByTestId('steps'), 'keyDown', { key: k, target: { tagName } });
    await key('ArrowRight');
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
    await key('ArrowLeft');
    expect(progress()).toHaveTextContent('1 of 4');
    await key('ArrowDown');
    expect(progress()).toHaveTextContent('1 of 4');
    await rerender(
      <SchemaForm
        schema={schema}
        layout="steps-vertical"
        formData={{ from: 'YYC' }}
        onSubmit={jest.fn()}
      />,
    );
    await key('ArrowDown');
    await waitFor(() => {
      expect(progress()).toHaveTextContent('2 of 4');
    });
    await key('ArrowUp', 'INPUT');
    expect(progress()).toHaveTextContent('2 of 4');
    await key('PageUp');
    expect(progress()).toHaveTextContent('1 of 4');
    await key('Enter');
    expect(progress()).toHaveTextContent('1 of 4');
  });

  it('announces through a live region and focuses the field on web', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    // React Native's Jest preset already mocks AccessibilityInfo; start from no calls.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderSteps({ formData: { from: 'YYC', cabin: 'economy' } }).utils;
    await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-announcement')).toHaveTextContent('2 of 4: Passengers');
    });
    await back();
    await fireEvent.changeText(screen.getByTestId('from-input'), '');
    await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-announcement')).toHaveTextContent(
        'From: This field is required.',
      );
    });
    await fireEvent.changeText(screen.getByTestId('from-input'), 'YYC');
    for (let i = 0; i < 4; i += 1) await next();
    await waitFor(() => {
      expect(screen.getByTestId('steps-announcement')).toHaveTextContent('Review your answers');
    });
    expect(announce).not.toHaveBeenCalled();
  });

  it("uses the user's layout preference, and the layout prop over it", async () => {
    const { rerender } = await render(
      <SchemaForm
        schema={schema}
        preferences={{ layout: 'steps-vertical' }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('steps')).toBeOnTheScreen();
    await rerender(
      <SchemaForm
        schema={schema}
        layout="full"
        preferences={{ layout: 'steps-vertical' }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.queryByTestId('steps')).toBeNull();
    expect(screen.getByTestId('passengers-input')).toBeOnTheScreen();
  });

  it('shows the group of a nested field above it', async () => {
    await render(
      <SchemaForm
        schema={{
          type: 'object',
          properties: {
            address: {
              type: 'object',
              title: 'Address',
              properties: { city: { type: 'string', title: 'City' } },
            },
          },
        }}
        layout="steps-vertical"
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByText('Address')).toBeOnTheScreen();
    expect(screen.getByTestId('address.city-input')).toBeOnTheScreen();
  });
});
