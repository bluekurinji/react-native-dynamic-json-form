import { expect, test, type Page } from '@playwright/test';
import { accessibilityViolations, openScreen } from './helpers';

async function openWidgets(page: Page) {
  await openScreen(page, 'widgets');
  await expect(page.getByTestId('name-input')).toBeVisible();
}

test.describe('no automatic accessibility violations (axe, WCAG 2.2 AA)', () => {
  test('the full form', async ({ page }) => {
    await openWidgets(page);
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('with errors showing after a blocked submit', async ({ page }) => {
    await openWidgets(page);
    await page.getByTestId('submit').click();
    await expect(page.getByTestId('name-error')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  for (const [widget, field] of [
    ['select', 'cabin'],
    ['date', 'date'],
    ['time', 'pickup'],
  ] as const) {
    test(`with the ${widget} popup open`, async ({ page }) => {
      await openWidgets(page);
      await page.getByTestId(`${field}-input`).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await accessibilityViolations(page)).toEqual([]);
    });
  }

  test('the calendar year page', async ({ page }) => {
    await openWidgets(page);
    await page.getByTestId('date-input').click();
    // Wait for the popup to finish opening (React Native Web's modal briefly has an unfinished
    // container while it animates in) and for the year page itself.
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByTestId('date-title').click();
    await expect(page.getByRole('radiogroup', { name: 'Year' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('in dark mode with large text', async ({ page }) => {
    await openWidgets(page);
    await page.getByTestId('option-dark').click();
    await page.getByTestId('option-largeText').click();
    await page.getByTestId('submit').click();
    await expect(page.getByTestId('name-error')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  for (const layout of ['steps-vertical', 'steps-horizontal'] as const) {
    test(`one field at a time (${layout}), with an error and on the summary`, async ({ page }) => {
      await openScreen(page, 'flight');
      await page.getByTestId(`layout-${layout}`).click();
      await page.getByTestId('steps-next').click();
      await expect(page.getByTestId('from-error')).toBeVisible();
      expect(await accessibilityViolations(page)).toEqual([]);
      await page.getByTestId('from-input').fill('YYC');
      await page.getByTestId('steps-next').click();
      await expect(page.getByTestId('steps-progress')).toHaveText('2 of 4');
      // The date is required too: choose today.
      await page.getByTestId('date-input').click();
      await page.getByTestId('date-today').click();
      for (let step = 2; step <= 4; step += 1) {
        await page.getByTestId('steps-next').click();
      }
      await expect(page.getByTestId('steps-summary')).toBeVisible();
      expect(await accessibilityViolations(page)).toEqual([]);
    });
  }
});
