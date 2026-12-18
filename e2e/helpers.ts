import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** WCAG 2.2 level A and AA rules. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * axe's findings on the page, one readable line per problem element, so a failed test shows
 * what to fix. Pass `exclude` selectors for parts that belong to the example app, not the form.
 */
export async function accessibilityViolations(page: Page, exclude: string[] = []) {
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  for (const selector of exclude) builder = builder.exclude(selector);
  const results = await builder.analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id}: ${violation.help} — ${node.html.slice(0, 200)}`,
    ),
  );
}

/** Opens one of the example app's screens from its home menu. */
export async function openScreen(page: Page, id: string) {
  await page.goto('/');
  await page.getByTestId(`open-${id}`).click();
}
