import { expect, test } from '@playwright/test';
import { accessibilityViolations, openScreen } from './helpers';

test('widgets screen has no automatic accessibility violations', async ({ page }) => {
  await openScreen(page, 'widgets');
  await expect(page.getByTestId('name-input')).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});
