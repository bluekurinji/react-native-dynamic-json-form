import {
  CheckboxWidget,
  DateWidget,
  EmailWidget,
  IntegerWidget,
  MultiselectWidget,
  NumberWidget,
  PasswordWidget,
  PhoneWidget,
  RadioWidget,
  SelectWidget,
  SwitchWidget,
  TextareaWidget,
  TextWidget,
  TimeWidget,
  builtInWidgets,
  resolveWidget,
  widgetStandIns,
} from '../../src/widgets';

describe('resolveWidget', () => {
  it('finds the built-in widgets', () => {
    expect(resolveWidget('text')).toBe(TextWidget);
    expect(resolveWidget('number')).toBe(NumberWidget);
    expect(resolveWidget('checkbox')).toBe(CheckboxWidget);
    expect(resolveWidget('select')).toBe(SelectWidget);
    expect(resolveWidget('textarea')).toBe(TextareaWidget);
    expect(resolveWidget('email')).toBe(EmailWidget);
    expect(resolveWidget('phone')).toBe(PhoneWidget);
    expect(resolveWidget('password')).toBe(PasswordWidget);
    expect(resolveWidget('integer')).toBe(IntegerWidget);
    expect(resolveWidget('switch')).toBe(SwitchWidget);
    expect(resolveWidget('radio')).toBe(RadioWidget);
    expect(resolveWidget('multiselect')).toBe(MultiselectWidget);
    expect(resolveWidget('date')).toBe(DateWidget);
    expect(resolveWidget('time')).toBe(TimeWidget);
  });

  it('has a component of its own for every built-in name; nothing stands in any more', () => {
    expect(Object.keys(builtInWidgets).sort()).toEqual(
      [
        'checkbox',
        'date',
        'email',
        'integer',
        'multiselect',
        'number',
        'password',
        'phone',
        'radio',
        'select',
        'switch',
        'text',
        'textarea',
        'time',
      ].sort(),
    );
    // Still exported, empty, for compatibility with 0.1.0.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    expect(widgetStandIns).toEqual({});
  });

  it('prefers widgets from the prop', () => {
    const Mine = () => null;
    expect(resolveWidget('text', { text: Mine })).toBe(Mine);
    expect(resolveWidget('text', { text: Mine })).toBe(Mine);
    expect(resolveWidget('email', { text: Mine })).toBe(EmailWidget);
    expect(resolveWidget('email', { email: Mine })).toBe(Mine);
    expect(resolveWidget('rating', { rating: Mine })).toBe(Mine);
  });

  it('returns undefined when there is nothing', () => {
    expect(resolveWidget('rating')).toBeUndefined();
    expect(resolveWidget('toString')).toBeUndefined();
  });
});
