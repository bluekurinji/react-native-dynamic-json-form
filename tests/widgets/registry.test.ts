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
  });

  it.each(Object.entries(widgetStandIns))('uses a stand-in for %s', (name, standIn) => {
    expect(resolveWidget(name)).toBe(builtInWidgets[standIn]);
  });

  it('prefers widgets from the prop, also through stand-ins', () => {
    const Mine = () => null;
    expect(resolveWidget('text', { text: Mine })).toBe(Mine);
    expect(resolveWidget('time', { text: Mine })).toBe(Mine);
    expect(resolveWidget('email', { text: Mine })).toBe(EmailWidget);
    expect(resolveWidget('rating', { rating: Mine })).toBe(Mine);
  });

  it('returns undefined when there is nothing', () => {
    expect(resolveWidget('rating')).toBeUndefined();
    expect(resolveWidget('toString')).toBeUndefined();
  });
});
