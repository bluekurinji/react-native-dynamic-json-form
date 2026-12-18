import { render, screen } from '@testing-library/react-native';
import {
  CheckboxWidget,
  DateWidget,
  MultiselectWidget,
  SelectWidget,
  TimeWidget,
} from '../../src/widgets';
import { widgetProps } from './helpers';

// With a large system text size, text grows but fixed-size boxes do not.

describe('large system text', () => {
  it('keeps the tick inside a checkbox: it is an icon, so it does not scale', async () => {
    await render(<CheckboxWidget {...widgetProps({ widget: 'checkbox', value: true })} />);
    expect(screen.getByText('✓', { includeHiddenElements: true })).toHaveProp(
      'allowFontScaling',
      false,
    );
  });

  it('keeps the ticks inside the multiselect boxes', async () => {
    await render(
      <MultiselectWidget
        {...widgetProps({
          widget: 'multiselect',
          options: [{ value: 'a', label: 'Apple' }],
          value: ['a'],
        })}
      />,
    );
    expect(screen.getByText('✓', { includeHiddenElements: true })).toHaveProp(
      'allowFontScaling',
      false,
    );
  });

  it.each([
    [
      'select',
      SelectWidget,
      {
        widget: 'select' as const,
        options: [{ value: 'a', label: 'A long choice that needs two lines at large text' }],
        value: 'a',
      },
      'A long choice that needs two lines at large text',
    ],
    ['date', DateWidget, { widget: 'date' as const, value: '2026-12-16' }, '16 Dec 2026'],
    ['time', TimeWidget, { widget: 'time' as const, value: '14:30:00Z' }, /^14:30/],
  ])('lets the %s button wrap instead of cutting its text off', async (_, Widget, extra, text) => {
    await render(<Widget {...widgetProps(extra)} />);
    expect(screen.getByText(text)).not.toHaveProp('numberOfLines');
  });
});
