# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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
