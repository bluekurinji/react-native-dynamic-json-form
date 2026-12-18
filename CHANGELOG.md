# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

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
