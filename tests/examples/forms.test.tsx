/**
 * The six example forms from example/forms, driven the way the Maestro flows in
 * example/.maestro drive them on a device. Each test states what a user should see.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { FormScreen } from '../../example/forms/FormScreen';
import {
  choices,
  order,
  profile,
  shipping,
  signup,
  survey,
  type TestForm,
} from '../../example/forms';

async function open(form: TestForm) {
  await render(<FormScreen form={form} />);
}

async function type(name: string, text: string) {
  const input = screen.getByTestId(`${name}-input`);
  await fireEvent.changeText(input, text);
  await fireEvent(input, 'blur');
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Picks a `YYYY-MM-DD` date in a date field's calendar, tapping as a user would. */
async function chooseDate(name: string, date: string) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  await fireEvent.press(screen.getByTestId(`${name}-input`));
  await fireEvent.press(screen.getByTestId(`${name}-title`));
  for (let i = 0; i < 50 && !screen.queryByTestId(`${name}-year-${year}`); i += 1) {
    const heading = String(screen.getByText(/^Choose a year: /).props.children);
    const firstYear = Number(/(\d{4})–/.exec(heading)?.[1]);
    await fireEvent.press(
      screen.getByTestId(year < firstYear ? `${name}-previous` : `${name}-next`),
    );
  }
  await fireEvent.press(screen.getByTestId(`${name}-year-${year}`));
  // Now on the same month of the chosen year: step to the target month.
  const shown = () => MONTHS.findIndex((m) => screen.queryByText(`${m} ${year} ▾`)) + 1;
  while (shown() < month) await fireEvent.press(screen.getByTestId(`${name}-next`));
  while (shown() > month) await fireEvent.press(screen.getByTestId(`${name}-previous`));
  await fireEvent.press(screen.getByTestId(`${name}-day-${day}`));
}

/** Chooses an option: straight from a radio group, or by opening a select's list first. */
async function pick(name: string, label: string) {
  const input = screen.getByTestId(`${name}-input`);
  let scope = input;
  if (input.props.accessibilityRole !== 'radiogroup') {
    await fireEvent.press(input);
    scope = screen.getByTestId(`${name}-options`);
  }
  await fireEvent.press(within(scope).getByRole('radio', { name: label }));
}

async function submit() {
  await fireEvent.press(screen.getByTestId('submit'));
}

async function expectStatus(text: string | RegExp) {
  await waitFor(() => {
    expect(screen.getByTestId('status')).toHaveTextContent(text);
  });
}

function out(key: string): string {
  return String(screen.getByTestId(`out-${key}`).props.children);
}

function errorText(name: string): string {
  return String(screen.getByTestId(`${name}-error`).props.children);
}

describe('1. sign-up form', () => {
  it('blocks an empty submit and marks every required field', async () => {
    await open(signup);
    await submit();
    await expectStatus('Blocked: fullName, email, username, password, terms');
    expect(screen.queryByTestId('bio-error')).toBeNull();
    expect(screen.queryByTestId('phone-error')).toBeNull();
  });

  it('rejects a name of only spaces with the custom message', async () => {
    await open(signup);
    await type('fullName', '    ');
    expect(errorText('fullName')).toBe('Name cannot be blank');
  });

  it('submits unicode and emoji text unchanged, without the empty optional fields', async () => {
    await open(signup);
    await type('fullName', 'Zoë 🚀 Ng');
    await type('email', 'zoe@example.com');
    await type('username', 'zoe_ng');
    await type('password', 'abc12345');
    await type('phone', '+1 403 555 0100');
    await type('phone', '');
    await fireEvent.press(screen.getByTestId('terms-input'));
    await submit();
    await expectStatus('Submitted');
    expect(out('fullName')).toBe('fullName="Zoë 🚀 Ng"');
    expect(screen.queryByTestId('out-phone')).toBeNull();
    expect(screen.queryByTestId('out-bio')).toBeNull();
  });

  it('uses the custom messages for the username and password patterns', async () => {
    await open(signup);
    await type('username', 'Zoe');
    await type('password', 'abcdefgh');
    expect(errorText('username')).toBe('Lowercase letters, digits and _ only (3–16)');
    expect(errorText('password')).toBe('Use at least one letter and one digit');
  });

  it('accepts an email with the trailing space a keyboard suggestion adds', async () => {
    await open(signup);
    await type('email', 'zoe@example.com ');
    expect(screen.queryByTestId('email-error')).toBeNull();
  });
});

describe('2. shipping form (nested objects)', () => {
  it('reports missing nested fields on those fields, not as a form error', async () => {
    await open(shipping);
    await submit();
    await expectStatus(/^Blocked: /);
    expect(screen.getByTestId('status')).toHaveTextContent(
      'Blocked: shipping.street, shipping.city, shipping.postalCode',
    );
    expect(screen.queryByTestId('form-errors')).toBeNull();
  });

  it('submits with only the required section filled', async () => {
    await open(shipping);
    await type('shipping.street', '1 Main St');
    await type('shipping.city', 'Calgary');
    await type('shipping.postalCode', 'T2P 1J9');
    await submit();
    await expectStatus('Submitted');
    expect(out('shipping')).toBe(
      'shipping={"street":"1 Main St","city":"Calgary","postalCode":"T2P 1J9"}',
    );
    expect(screen.queryByTestId('out-billing')).toBeNull();
  });

  it('forgets an optional section the user typed in and then cleared', async () => {
    await open(shipping);
    await type('shipping.street', '1 Main St');
    await type('shipping.city', 'Calgary');
    await type('shipping.postalCode', 'T2P 1J9');
    await type('billing.city', 'Banff');
    await type('billing.city', '');
    await submit();
    await expectStatus('Submitted');
    expect(screen.queryByTestId('out-billing')).toBeNull();
  });

  it('keeps hyphenated keys, follows nested ui:order and skips a dotted key', async () => {
    await open(shipping);
    const labels = screen.getAllByTestId(/^shipping\..*-label$/).map((n) => String(n.props.testID));
    expect(labels[0]).toBe('shipping.country-label');
    expect(screen.queryByTestId('apt.unit-input')).toBeNull();
    expect(screen.getByTestId('unsupported')).toHaveTextContent('Skipped: 1');
    await type('gift-note', 'Happy birthday!');
    await type('shipping.street', '1 Main St');
    await type('shipping.city', 'Calgary');
    await type('shipping.postalCode', 'T2P 1J9');
    await submit();
    await expectStatus('Submitted');
    expect(out('gift-note')).toBe('gift-note="Happy birthday!"');
  });
});

describe('3. order form (numbers)', () => {
  it('offers a keyboard with a minus key only where the value can be negative', async () => {
    await open(order);
    expect(screen.getByTestId('storageTemp-input').props.keyboardType).toBe('numeric');
    expect(screen.getByTestId('price-input').props.keyboardType).toBe('decimal-pad');
    expect(screen.getByTestId('quantity-input').props.keyboardType).toBe('number-pad');
  });

  it('accepts prices in cents and tips in 5-cent steps despite floating point', async () => {
    await open(order);
    await type('price', '19.99');
    await type('tip', '0.15');
    expect(screen.queryByTestId('price-error')).toBeNull();
    expect(screen.queryByTestId('tip-error')).toBeNull();
    await type('price', '0.07');
    expect(screen.queryByTestId('price-error')).toBeNull();
    await submit();
    await expectStatus('Submitted');
    expect(out('price')).toBe('price=0.07');
    expect(out('tip')).toBe('tip=0.15');
    expect(out('quantity')).toBe('quantity=1');
  });

  it('still rejects a price that is not a whole number of cents', async () => {
    await open(order);
    await type('price', '19.999');
    expect(screen.getByTestId('price-error')).toBeOnTheScreen();
  });

  it('parses spaces, exponents, negatives and 3.0 as numbers', async () => {
    await open(order);
    await type('price', ' 12.5 ');
    await type('discount', '1e2');
    await type('storageTemp', '-');
    expect(screen.getByTestId('storageTemp-input')).toHaveDisplayValue('-');
    await type('storageTemp', '-12');
    await type('quantity', '3.0');
    await submit();
    await expectStatus('Submitted');
    expect(out('price')).toBe('price=12.5');
    expect(out('discount')).toBe('discount=100');
    expect(out('storageTemp')).toBe('storageTemp=-12');
    expect(out('quantity')).toBe('quantity=3');
  });

  it('rejects a comma decimal, a fractional integer, zero and an out-of-range value', async () => {
    await open(order);
    await type('price', '1,50');
    await type('boxes', '2.5');
    await type('discount', '1e3');
    await submit();
    await expectStatus('Blocked: price, discount, boxes');
    await type('price', '0');
    expect(screen.getByTestId('price-error')).toBeOnTheScreen();
  });
});

describe('4. preferences form (choices)', () => {
  it('flags a default that is not one of the choices, then accepts a real choice', async () => {
    await open(choices);
    await pick('rating', '4');
    await pick('priority', 'None');
    await submit();
    await expectStatus('Blocked: size');
    await pick('size', 'M');
    await submit();
    await expectStatus('Submitted');
    expect(out('size')).toBe('size="M"');
    expect(out('rating')).toBe('rating=4');
    expect(out('priority')).toBe('priority=0');
  });

  it('gives every option a visible, tappable label, including an empty-string value', async () => {
    await open(choices);
    // Three choices: a radio group by default, all visible without opening anything.
    const colours = within(screen.getByTestId('color-input')).getAllByRole('radio');
    expect(colours.map((n) => String(n.props.accessibilityLabel))).toEqual([
      '(empty)',
      'red',
      'green',
    ]);
    await pick('color', '(empty)');
    await pick('size', 'S');
    await pick('rating', '5');
    await pick('priority', 'High');
    await submit();
    await expectStatus('Submitted');
    expect(out('color')).toBe('color=""');
  });
});

describe('5. survey form (unsupported schema parts)', () => {
  it('shows the supported fields, lists what was skipped, and submits', async () => {
    await open(survey);
    expect(screen.getByTestId('name-input')).toHaveDisplayValue('Prefilled');
    expect(screen.queryByTestId('kids-input')).toBeNull();
    expect(screen.queryByTestId('photo-input')).toBeNull();
    expect(screen.getByTestId('unsupported')).toHaveTextContent(/^Skipped: \d+$/);
    await pick('country', 'CA');
    await submit();
    await expectStatus('Submitted');
    expect(out('name')).toBe('name="Prefilled"');
    expect(out('country')).toBe('country="CA"');
  });
});

describe('6. edit-profile form (prefilled server data)', () => {
  it('shows the prefilled values in their widgets', async () => {
    await open(profile);
    expect(screen.getByTestId('id-input')).toHaveDisplayValue('usr_123');
    expect(screen.getByTestId('id-input').props.editable).toBe(false);
    expect(screen.getByTestId('age-input')).toHaveDisplayValue('42');
    expect(screen.getByRole('checkbox', { name: 'Newsletter' })).toBeChecked();
    expect(screen.getByTestId('plan-input')).toBeDisabled();
  });

  it('only blocks on what the user can see is wrong: the impossible date', async () => {
    await open(profile);
    await submit();
    await expectStatus('Blocked: birthday');
    await chooseDate('birthday', '1990-02-28');
    await submit();
    await expectStatus('Submitted');
    expect(out('age')).toBe('age=42');
    expect(out('height')).toBe('height=1.7');
    expect(out('newsletter')).toBe('newsletter=true');
    expect(out('plan')).toBe('plan="pro"');
    expect(out('id')).toBe('id="usr_123"');
    expect(screen.queryByTestId('out-website')).toBeNull();
  });

  it('resets edits back to the prefilled values', async () => {
    await open(profile);
    await type('age', '12');
    expect(screen.getByTestId('age-error')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('reset'));
    await waitFor(() => {
      expect(screen.getByTestId('age-input')).toHaveDisplayValue('42');
    });
    expect(screen.queryByTestId('age-error')).toBeNull();
  });
});
