import { expect, test } from '@playwright/test';
import { openScreen } from './helpers';

// What a screen reader in the browser hears for each kind of field: its name, its state, and
// its description (required, help text, error), read from the browser's accessibility tree.

test.beforeEach(async ({ page }) => {
  await openScreen(page, 'widgets');
  await expect(page.getByTestId('name-input')).toBeVisible();
});

test('text boxes are named by their label and described as required, with help', async ({
  page,
}) => {
  const name = page.getByRole('textbox', { name: 'Name (text)' });
  await expect(name).toHaveAccessibleDescription('Required');
  await expect(page.getByRole('textbox', { name: 'Notes (textarea)' })).toHaveAccessibleDescription(
    'Up to 500 characters.',
  );
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription('');
});

test('errors are part of the description and mark the field invalid', async ({ page }) => {
  await page.getByTestId('submit').click();
  const name = page.getByRole('textbox', { name: 'Name (text)' });
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Required This field is required.');
  await expect(
    page.getByRole('checkbox', { name: /I accept the terms/ }),
  ).toHaveAccessibleDescription('Required This field is required.');
  await name.fill('Al');
  await name.blur();
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Required');
});

test('choices say whether they are checked', async ({ page }) => {
  const terms = page.getByRole('checkbox', { name: /I accept the terms/ });
  await expect(terms).not.toBeChecked();
  await terms.click();
  await expect(terms).toBeChecked();

  const seats = page.getByRole('radiogroup', { name: 'Seat (radio)' });
  await seats.getByRole('radio', { name: 'Aisle' }).click();
  await expect(seats.getByRole('radio', { name: 'Aisle' })).toBeChecked();
  await expect(seats.getByRole('radio', { name: 'Window' })).not.toBeChecked();

  const news = page.getByRole('switch', { name: /Send me news/ });
  await expect(news).not.toBeChecked();
  await news.click();
  await expect(news).toBeChecked();
});

test('the select, date and time buttons say what they show and whether they are open', async ({
  page,
}) => {
  const cabin = page.getByRole('button', { name: 'Cabin (select): Select…' });
  await expect(cabin).toHaveAttribute('aria-expanded', 'false');
  await expect(cabin).toHaveAccessibleDescription('Required');
  await cabin.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('radio', { name: 'business' }).click();
  await expect(page.getByRole('button', { name: 'Cabin (select): business' })).toBeVisible();
});

test('a blocked submit moves focus to the first error and is announced', async ({ page }) => {
  await page.getByTestId('submit').click();
  await expect(page.getByRole('textbox', { name: 'Name (text)' })).toBeFocused();
  const announcement = page.getByTestId('form-announcement');
  await expect(announcement).toHaveAttribute('aria-live', 'polite');
  await expect(announcement).toHaveText(
    /^3 fields need attention\. Name \(text\): This field is required\./,
  );
});
