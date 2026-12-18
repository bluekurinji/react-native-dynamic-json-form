import { expect, test, type Page } from '@playwright/test';
import { openScreen } from './helpers';

// Smoke test for each widget in the browser: the widgets screen of the example app has one
// field per built-in widget. Each is used the way a person would, and the submitted data shows
// what the widget gave the form.

async function submitted(page: Page): Promise<Record<string, unknown>> {
  await page.getByTestId('submit').click();
  const result = page.getByTestId('result');
  await expect(result).toContainText('Submitted:');
  const text = (await result.textContent()) ?? '';
  return JSON.parse(text.replace(/^Submitted:\s*/, '')) as Record<string, unknown>;
}

async function fillRequired(page: Page) {
  await page.getByRole('textbox', { name: 'Name (text)' }).fill('Ada');
  await page.getByRole('button', { name: /^Cabin \(select\)/ }).click();
  await page.getByRole('dialog').getByRole('radio', { name: 'business' }).click();
  await page.getByRole('checkbox', { name: /I accept the terms/ }).click();
}

test.beforeEach(async ({ page }) => {
  await openScreen(page, 'widgets');
  await expect(page.getByTestId('name-input')).toBeVisible();
});

test('every widget gives the form its value', async ({ page }) => {
  await fillRequired(page);
  await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com');
  await page.getByRole('textbox', { name: 'Phone' }).fill('+1 403 555 0100');
  await page.getByRole('textbox', { name: 'Password' }).fill('correct horse');
  await page.getByRole('textbox', { name: 'Notes (textarea)' }).fill('Window seat,\nplease.');

  await page.getByRole('button', { name: /^Travel date/ }).click();
  await page.getByTestId('date-today').click();

  await page.getByRole('button', { name: /^Pick-up time/ }).click();
  await page.getByTestId('pickup-hour-14').click();
  await page.getByTestId('pickup-minute-30').click();
  await page.getByTestId('pickup-done').click();

  await page.getByRole('textbox', { name: 'Price (number)' }).fill('19.99');
  await page.getByRole('textbox', { name: 'Bags (integer)' }).fill('2');
  await page
    .getByRole('radiogroup', { name: 'Seat (radio)' })
    .getByRole('radio', { name: 'Aisle' })
    .click();
  await page.getByRole('checkbox', { name: 'Meal' }).click();
  await page.getByRole('checkbox', { name: 'Lounge' }).click();
  await page.getByRole('switch', { name: /Send me news/ }).click();

  const data = await submitted(page);
  expect(data).toMatchObject({
    name: 'Ada',
    email: 'ada@example.com',
    phone: '+1 403 555 0100',
    password: 'correct horse',
    notes: 'Window seat,\nplease.',
    price: 19.99,
    bags: 2,
    cabin: 'business',
    seat: 'aisle',
    extras: ['Meal', 'Lounge'],
    terms: true,
    news: true,
  });
  expect(data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(data.pickup).toMatch(/^14:30:00(Z|[+-]\d{2}:\d{2})$/);
});

test('optional fields left alone are left out, and defaults are kept', async ({ page }) => {
  await fillRequired(page);
  const data = await submitted(page);
  expect(data).toEqual({ name: 'Ada', cabin: 'business', terms: true, bags: 1 });
});

test('each widget shows its own error and blocks submit', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Name (text)' }).fill('A');
  await page.getByRole('textbox', { name: 'Email' }).fill('not an email');
  await page.getByRole('textbox', { name: 'Password' }).fill('short');
  await page.getByRole('textbox', { name: 'Price (number)' }).fill('0');
  await page.getByRole('textbox', { name: 'Bags (integer)' }).fill('2.5');
  for (const extra of ['Meal', 'Wi-Fi', 'Lounge']) {
    await page.getByRole('checkbox', { name: extra }).click();
  }
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('result')).toContainText('Blocked');
  for (const field of ['name', 'email', 'password', 'price', 'bags', 'extras', 'cabin', 'terms']) {
    await expect(page.getByTestId(`${field}-error`), field).toBeVisible();
  }
});

test('popups close with Escape and from the backdrop without choosing', async ({ page }) => {
  await page.getByRole('button', { name: /^Cabin \(select\)/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: /^Travel date/ }).click();
  await page.getByTestId('date-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Travel date (date, from 2026): Select a date' }),
  ).toBeVisible();
});

test('dark mode, large text and the other preferences still submit', async ({ page }) => {
  for (const option of ['dark', 'largeText', 'typedDates', 'switches', 'selects']) {
    await page.getByTestId(`option-${option}`).click();
  }
  await page.getByRole('textbox', { name: 'Name (text)' }).fill('Ada');
  await page.getByRole('button', { name: /^Cabin \(select\)/ }).click();
  await page.getByRole('dialog').getByRole('radio', { name: 'first' }).click();
  // With the switches preference, the terms checkbox is a switch.
  await page.getByRole('switch', { name: /I accept the terms/ }).click();
  // With typed dates, the date is a text box.
  await page.getByRole('textbox', { name: /^Travel date/ }).fill('2026-12-24');
  const data = await submitted(page);
  expect(data).toMatchObject({ name: 'Ada', cabin: 'first', terms: true, date: '2026-12-24' });
});
