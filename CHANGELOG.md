# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Conditional fields: `if`/`then`/`else`, `dependentSchemas` and `allOf` entries that hold them
  now show their fields only while the condition holds, make fields required only then, and
  leave hidden fields out of validation and submit. New exports: `applyConditions`,
  `AppliedConditions`, `FieldCondition`; `FieldDescriptor` gains optional `when` and
  `requiredWhen`.
- Every widget in the requirements has its own component: `textarea`, `email`, `phone`,
  `password`, `integer`, `switch`, `radio`, `multiselect`, `date` and `time`, all in plain
  React Native. Arrays of choices render (as checkboxes) instead of being skipped.
- `date`: a calendar giving `YYYY-MM-DD`, limited by `formatMinimum` / `formatMaximum`, with a
  year grid for distant dates.
- `time`: hour and minute grids giving `HH:MM:SS` with an offset, as `format: time` requires.
- Dark mode: the form follows the device setting; `colorScheme` forces a mode; the `theme`
  prop takes `light` / `dark` overrides. `darkTheme` and `resolveTheme` are exported.
- The `largeText` preference makes every font size 1.3 times larger.
- Plain-English messages for `formatMinimum`, `formatMaximum` and their exclusive forms.
- Layouts: `preferences.layout` (and a `layout` prop that wins over it) chooses the whole form
  or one field at a time, swiping top to bottom (`steps-vertical`) or right to left
  (`steps-horizontal`). Step layouts show "3 of 7" progress, have Next / Back buttons and
  arrow keys on web, check each field before moving on, end with a summary and Submit, and
  announce each step to screen readers. Built on React Native's `PanResponder` and `Animated`;
  no new dependencies.
- Core: `resolveLayout`, `isFormLayout`, `FORM_LAYOUTS` and the `FormLayout` type.
- Accessibility: every field's hint says "Required" and includes its description, help and
  error; in the browser the field is described by those texts (`aria-describedby`) and marked
  `aria-invalid` while it has an error. A blocked submit announces how many fields need
  attention and the first problem, and moves focus to that field. iOS announces a field's new
  error (it ignores live regions).
- For custom widgets: `useFieldAccessibility`, `ariaState` and `ChoicePressable`. Core:
  `submitAnnouncement` and `firstFieldWithError`.
- Web smoke tests with Playwright and axe (`npm run build:web`, `npm run test:web`), in CI on
  every push and pull request: WCAG 2.2 AA scans of every screen, popup and layout, browser
  semantics, every widget, and keyboard-only use.
- README: full props and uiSchema tables, custom widgets (with a tested example), supported
  JSON Schema keywords, and accessibility.

### Changed

- Calendar days and years and the time picker's hours and minutes are radio buttons in a radio
  group (they were buttons marked selected), as are the select list's choices.
- Accessible names include the text shown (WCAG 2.5.3): the select, date and time buttons are
  named "Label: what is shown" (a date reads as shown, `16 Dec 2026`); the time picker's
  buttons are "−1 minute", "+1 minute" and "Done: set … to …"; a summary row in step layouts
  is named by its own text.

- Fields with 4 or fewer choices now show radio buttons by default, as the default rules
  always said; until now the select stood in for `radio`.
- Password fields use the cross-platform `current-password` autofill hint (`password` is
  Android-only).

### Deprecated

- `widgetStandIns` is empty: nothing stands in for another widget any more. It will be removed
  in 1.0.

### Fixed

- On web, checkboxes, radio buttons and switches did not say whether they were checked, and
  disabled, expanded and busy states were silent: React Native Web ignores
  `accessibilityState`, so the widgets now use `aria-*` props, which Android and iOS read too.
- On web, Space did nothing on radio buttons, checkboxes and the choices in the select,
  calendar and time picker (React Native Web presses only buttons with Space).
- With large system text, the select, date and time buttons cut their value off with "…"
  (they now wrap), and the ✓ in checkboxes grew out of its box.

- Step layouts: a field taller than the page (for example a list of checkboxes on a phone)
  can be swiped past again. It no longer gets its own scroll view and scroll bars; the same
  drag scrolls it and then changes the step.

Found by the six example forms in `example/forms` (see `TEST_REPORT.md`).

- An optional nested object (for example a billing address) no longer blocks submit when it is
  left empty or cleared; empty optional objects are left out of the submitted data.
- `multipleOf` with decimals is exact: `19.99` with `multipleOf: 0.01` is valid (Ajv's own check
  rejected it because `19.99 / 0.01` is `1998.9999999999998`).
- Prefilled `formData` is read the way the widgets read typed text: `"42"` in a number field
  becomes `42`, `"true"`/`"false"` in a boolean field become booleans, and `""` in a text field
  is an empty box. Before, these failed validation while the form showed nothing wrong.
- Keys that an object's schema forbids (`additionalProperties: false`), such as extra keys in
  `formData`, are left out before validation instead of blocking the form with an error the
  user cannot fix.
- Number fields that can be negative use the signed `numeric` keyboard; the number and decimal
  pads have no minus key on iOS and are unsigned on Android.
- Email fields drop spaces at either end, such as the one Android keyboards add after a
  suggestion.
- An empty-string choice is labelled `(empty)` instead of a blank, unlabelled row.
- The select list's backdrop no longer wraps the options. On web it rendered as a `<button>`
  containing the option rows and Clear (invalid HTML, and a screen reader could read the whole
  list as one "Close" button). It now sits behind the list and is a touch and mouse target only.

## [0.1.0] - 2026-12-16

First public release.

### Added

- `SchemaForm` component and `useSchemaForm` hook built on React Hook Form.
- Built-in text, number, checkbox and select widgets, with stand-ins for the other widget names.
- Theme support via `createTheme`.

- Core functions with no React: `parseSchema`, `chooseWidget`, `validate` / `createValidator`,
  `mapErrors`, `getDefaultValues`.
- Unsupported schema features are skipped with a console warning and an optional
  `onUnsupported` callback, instead of failing the form.
