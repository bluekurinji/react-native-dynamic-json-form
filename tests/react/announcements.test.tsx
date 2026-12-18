import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import type { JSONSchema } from '../../src/core/types';
import { SchemaForm } from '../../src/react/SchemaForm';

const schema: JSONSchema = {
  type: 'object',
  required: ['name', 'cabin'],
  properties: {
    name: { type: 'string', title: 'Name', minLength: 2 },
    email: { type: 'string', title: 'Email' },
    cabin: { type: 'string', title: 'Cabin', enum: ['economy', 'business'] },
  },
};

// React Native's Jest preset mocks AccessibilityInfo; start each test from no calls.
function spies() {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
  announce.mockClear();
  focus.mockClear();
  return { announce, focus };
}

describe('a blocked submit', () => {
  it('says how many fields need attention and the first problem', async () => {
    const { announce } = spies();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(announce).toHaveBeenCalledWith(
        '2 fields need attention. Name: This field is required.',
      );
    });
  });

  it('uses the singular for one field', async () => {
    const { announce } = spies();
    await render(<SchemaForm schema={schema} formData={{ name: 'Al' }} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(announce).toHaveBeenCalledWith(
        '1 field needs attention. Cabin: This field is required.',
      );
    });
  });

  it('moves screen-reader focus to the first field with an error', async () => {
    const { focus } = spies();
    await render(<SchemaForm schema={schema} formData={{ name: 'Al' }} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
    });
    const [target] = focus.mock.calls[0] ?? [];
    // Cabin has two choices, so it is a radio group; focus goes to its first radio button.
    expect((target as { props?: { testID?: string } } | undefined)?.props?.testID).toBe(
      'cabin-option-0',
    );
  });

  it('on web, says it through a live region (announcements do nothing there)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { announce } = spies();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(screen.getByTestId('form-announcement')).toHaveTextContent(
        '2 fields need attention. Name: This field is required.',
      );
    });
    expect(announce).not.toHaveBeenCalled();
  });

  it('does not announce when the form is valid', async () => {
    const { announce } = spies();
    await render(
      <SchemaForm
        schema={schema}
        formData={{ name: 'Al', cabin: 'economy' }}
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByTestId('submit'));
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('a new error on iOS, which ignores live regions', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  it('is announced when it appears after leaving the field', async () => {
    const { announce } = spies();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('name-input'), 'A');
    await fireEvent(screen.getByTestId('name-input'), 'blur');
    await waitFor(() => {
      expect(announce).toHaveBeenCalledWith('Name: Must be at least 2 characters.');
    });
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('is not announced field by field on submit, where the summary says it', async () => {
    const { announce } = spies();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => {
      expect(announce).toHaveBeenCalled();
    });
    expect(announce.mock.calls).toEqual([
      ['2 fields need attention. Name: This field is required.'],
    ]);
  });

  it('is not announced on Android, whose live region already reads it', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { announce } = spies();
    await render(<SchemaForm schema={schema} onSubmit={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('name-input'), 'A');
    await fireEvent(screen.getByTestId('name-input'), 'blur');
    await waitFor(() => {
      expect(screen.getByTestId('name-error')).toBeOnTheScreen();
    });
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('a blocked submit in a step layout', () => {
  it("goes to the field and reads out its error with the step's name", async () => {
    const { announce } = spies();
    await render(
      <SchemaForm
        schema={schema}
        layout="steps-horizontal"
        formData={{ name: 'Al' }}
        hideSubmit
        ref={(form) => {
          if (form) void Promise.resolve().then(() => form.submit());
        }}
        onSubmit={jest.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('steps-progress')).toHaveTextContent('3 of 3');
    });
    expect(announce).toHaveBeenLastCalledWith('3 of 3: Cabin. This field is required.');
  });
});
