import {
  chooseWidget,
  defaultWidget,
  RADIO_MAX_OPTIONS,
  TEXTAREA_MIN_MAX_LENGTH,
  type WidgetInput,
} from '../../src/core/chooseWidget';
import type { FieldOption } from '../../src/core/types';

const options = (count: number): FieldOption[] =>
  Array.from({ length: count }, (_, i) => ({ value: `o${i}`, label: `O${i}` }));

function field(overrides: Partial<WidgetInput> = {}): WidgetInput {
  return { type: 'string', schema: {}, ui: {}, ...overrides };
}

describe('defaultWidget: section 4.2.3 of the requirements', () => {
  it.each<[string, WidgetInput, string]>([
    ['format: date → date', field({ format: 'date' }), 'date'],
    ['boolean → checkbox', field({ type: 'boolean' }), 'checkbox'],
    [
      `${RADIO_MAX_OPTIONS} options → radio`,
      field({ options: options(RADIO_MAX_OPTIONS) }),
      'radio',
    ],
    ['1 option → radio', field({ options: options(1) }), 'radio'],
    [
      `${RADIO_MAX_OPTIONS + 1} options → select`,
      field({ options: options(RADIO_MAX_OPTIONS + 1) }),
      'select',
    ],
    ['array of enum → multiselect', field({ type: 'array', options: options(9) }), 'multiselect'],
    ['format: email → email', field({ format: 'email' }), 'email'],
    [
      `maxLength ${TEXTAREA_MIN_MAX_LENGTH + 1} → textarea`,
      field({ schema: { maxLength: TEXTAREA_MIN_MAX_LENGTH + 1 } }),
      'textarea',
    ],
    [
      `maxLength ${TEXTAREA_MIN_MAX_LENGTH} → text`,
      field({ schema: { maxLength: TEXTAREA_MIN_MAX_LENGTH } }),
      'text',
    ],
    ['plain string → text', field(), 'text'],
    ['format: time → time', field({ format: 'time' }), 'time'],
    ['format: password → password', field({ format: 'password' }), 'password'],
    ['unknown format → text', field({ format: 'uri' }), 'text'],
    ['integer → integer', field({ type: 'integer' }), 'integer'],
    ['number → number', field({ type: 'number' }), 'number'],
    ['number with options → radio', field({ type: 'number', options: options(3) }), 'radio'],
    ['boolean wins over options', field({ type: 'boolean', options: options(2) }), 'checkbox'],
    ['options win over format', field({ format: 'date', options: options(2) }), 'radio'],
  ])('%s', (_label, input, expected) => {
    expect(defaultWidget(input)).toBe(expected);
    expect(chooseWidget(input)).toBe(expected);
  });
});

describe('chooseWidget: preferences', () => {
  it.each<[string, WidgetInput, Parameters<typeof chooseWidget>[1], string]>([
    ['typed dates use a text box', field({ format: 'date' }), { dateInput: 'typed' }, 'text'],
    ['calendar dates use the picker', field({ format: 'date' }), { dateInput: 'calendar' }, 'date'],
    ['switches for booleans', field({ type: 'boolean' }), { booleanInput: 'switch' }, 'switch'],
    [
      'checkboxes for booleans',
      field({ type: 'boolean' }),
      { booleanInput: 'checkbox' },
      'checkbox',
    ],
    ['select for short lists', field({ options: options(2) }), { choiceInput: 'select' }, 'select'],
    ['radio for long lists', field({ options: options(9) }), { choiceInput: 'radio' }, 'radio'],
    ['no choice preference keeps select', field({ options: options(9) }), {}, 'select'],
    [
      'date preference leaves booleans alone',
      field({ type: 'boolean' }),
      { dateInput: 'typed' },
      'checkbox',
    ],
    ['boolean preference leaves text alone', field(), { booleanInput: 'switch' }, 'text'],
    [
      'choice preference leaves multiselect alone',
      field({ type: 'array', options: options(2) }),
      { choiceInput: 'radio' },
      'multiselect',
    ],
    ['largeText does not change the widget', field(), { largeText: true }, 'text'],
  ])('%s', (_label, input, preferences, expected) => {
    expect(chooseWidget(input, preferences)).toBe(expected);
  });
});

describe('chooseWidget: order (uiSchema, then preferences, then defaults)', () => {
  it('uiSchema beats preferences', () => {
    const input = field({ type: 'boolean', ui: { 'ui:widget': 'checkbox' } });
    expect(chooseWidget(input, { booleanInput: 'switch' })).toBe('checkbox');
  });

  it('preferences beat defaults', () => {
    const input = field({ type: 'boolean' });
    expect(defaultWidget(input)).toBe('checkbox');
    expect(chooseWidget(input, { booleanInput: 'switch' })).toBe('switch');
  });

  it('uiSchema beats defaults', () => {
    expect(chooseWidget(field({ ui: { 'ui:widget': 'textarea' } }))).toBe('textarea');
  });

  it('accepts a custom widget name from the uiSchema', () => {
    expect(chooseWidget(field({ ui: { 'ui:widget': 'airportPicker' } }))).toBe('airportPicker');
  });

  it('ignores an empty or non-string ui:widget', () => {
    expect(chooseWidget(field({ ui: { 'ui:widget': '' } }))).toBe('text');
    expect(chooseWidget(field({ ui: { 'ui:widget': 3 as unknown as string } }))).toBe('text');
  });
});
