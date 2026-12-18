/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openScreen } from './helpers';

// Requirements feature 7: full keyboard use on web. These tests use the keyboard only.

/** Presses Tab until the element has focus (at most `limit` times). */
async function tabTo(page: Page, target: Locator, limit = 40) {
  for (let i = 0; i < limit; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await openScreen(page, 'widgets');
  await expect(page.getByTestId('name-input')).toBeVisible();
  // Start where a keyboard user would after opening the screen: at the top.
  await page.getByTestId('back').focus();
});

test('the whole form can be filled in and submitted with the keyboard', async ({ page }) => {
  await tabTo(page, page.getByRole('textbox', { name: 'Name (text)' }));
  await page.keyboard.type('Ada');

  // Select: Enter opens the list, Tab reaches the choices, Space chooses and closes it.
  const cabin = page.getByRole('button', { name: /^Cabin \(select\)/ });
  await tabTo(page, cabin);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await tabTo(page, dialog.getByRole('radio', { name: 'premium' }));
  await page.keyboard.press('Space');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Cabin (select): premium' })).toBeFocused();

  // Radio buttons and checkboxes: Space chooses.
  await tabTo(page, page.getByRole('radio', { name: 'Window' }));
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio', { name: 'Window' })).toBeChecked();

  await tabTo(page, page.getByRole('checkbox', { name: 'Wi-Fi' }));
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Wi-Fi' })).toBeChecked();

  const terms = page.getByRole('checkbox', { name: /I accept the terms/ });
  await tabTo(page, terms);
  await page.keyboard.press('Space');
  await expect(terms).toBeChecked();

  const news = page.getByRole('switch', { name: /Send me news/ });
  await tabTo(page, news);
  await page.keyboard.press('Space');
  await expect(news).toBeChecked();

  await tabTo(page, page.getByTestId('submit'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('result')).toContainText('"cabin": "premium"');
  await expect(page.getByTestId('result')).toContainText('"seat": "window"');
});

test('the calendar and time picker work with the keyboard, and Escape closes them', async ({
  page,
}) => {
  const date = page.getByRole('button', { name: /^Travel date/ });
  await tabTo(page, date);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await tabTo(page, dialog.getByRole('radio', { name: /^Tuesday 15 December 2026/ }));
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Travel date.*: 15 Dec 2026$/ })).toBeFocused();

  const time = page.getByRole('button', { name: /^Pick-up time/ });
  await tabTo(page, time);
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(time).toBeFocused();
});

test('focus stays inside an open popup', async ({ page }) => {
  await tabTo(page, page.getByRole('button', { name: /^Cabin \(select\)/ }));
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
    expect(inside, `after ${String(i + 1)} Tab presses`).toBe(true);
  }
});

test('every control shows where the keyboard focus is', async ({ page }) => {
  const name = page.getByRole('textbox', { name: 'Name (text)' });
  await tabTo(page, name);
  const outline = await name.evaluate((el) => {
    const style = getComputedStyle(el);
    return { outline: style.outlineStyle, width: style.outlineWidth, shadow: style.boxShadow };
  });
  expect(outline.outline !== 'none' || outline.shadow !== 'none').toBe(true);
  const submit = page.getByTestId('submit');
  await tabTo(page, submit);
  const submitOutline = await submit.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(submitOutline).not.toBe('none');
});
