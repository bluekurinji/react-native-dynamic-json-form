# react-native-dynamic-json-form

[![npm](https://img.shields.io/npm/v/react-native-dynamic-json-form.svg)](https://www.npmjs.com/package/react-native-dynamic-json-form)
[![CI](https://github.com/bluekurinji/react-native-dynamic-json-form/actions/workflows/ci.yml/badge.svg)](https://github.com/bluekurinji/react-native-dynamic-json-form/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/react-native-dynamic-json-form.svg)](./LICENSE)

Render a complete, validated form from a standard JSON Schema (draft 2020-12) on Android, iOS
and web (React Native Web), from one component.

> **Status: 0.x, early release.** The API may change before 1.0. Text, number, checkbox and
> select widgets are built in; `textarea`, `email`, `phone`, `password`, `date`, `time`,
> `radio` and `switch` currently fall back to the closest of those.

## Install

```sh
npm install react-native-dynamic-json-form react-hook-form
```

Peer dependencies: `react >= 18`, `react-native >= 0.72`, `react-hook-form ^7.55`.

## Usage

```tsx
import { SchemaForm, type JSONSchema, type UiSchema } from 'react-native-dynamic-json-form';

const schema: JSONSchema = {
  type: 'object',
  required: ['from', 'date'],
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$', maxLength: 3 },
    date: { type: 'string', title: 'Date', format: 'date' },
    passengers: { type: 'integer', title: 'Passengers', minimum: 1, maximum: 9, default: 1 },
    cabin: { type: 'string', title: 'Cabin', enum: ['economy', 'business', 'first'] },
  },
};

const uiSchema: UiSchema = {
  from: { 'ui:placeholder': 'YYC' },
};

export function BookingForm() {
  return (
    <SchemaForm
      schema={schema}
      uiSchema={uiSchema}
      onSubmit={(data) => console.log('valid data', data)}
    />
  );
}
```

### Main props

| Prop                                    | Description                                                    |
| --------------------------------------- | -------------------------------------------------------------- |
| `schema`                                | The JSON Schema (required).                                    |
| `uiSchema`                              | Widget choice, placeholders, help text, custom error messages. |
| `formData`                              | Initial values; schema `default`s fill the rest.               |
| `onSubmit`                              | Called only with valid data.                                   |
| `onChange`                              | Called with values and mapped errors when they change.         |
| `onError`                               | Called when submit is blocked by errors.                       |
| `widgets`                               | Replace built-in widgets or add your own.                      |
| `theme`                                 | Partial theme override (see `createTheme`).                    |
| `submitLabel`, `hideSubmit`, `disabled` | Control the built-in submit button.                            |
| `validator`, `translateError`           | Bring your own Ajv validator or error messages.                |

Use a ref (`SchemaFormRef`) for `submit()`, `reset()` and `getValues()`. For full control,
use the `useSchemaForm` hook, which returns the React Hook Form instance and the fields.

### What the form does with your data

- `formData` is read the way the widgets read typed text: `"42"` in a number field is `42`,
  `"true"` in a boolean field is `true`, and `""` in a text field is an empty box.
- `onSubmit` gets the values without `undefined`, without optional nested objects left empty, and
  without keys an object's schema forbids (`additionalProperties: false`).
- Email fields drop spaces at either end. An empty-string choice is shown as `(empty)`.

## Core functions

The core functions work without React, from the main entry or from
`react-native-dynamic-json-form/core`:

```ts
import {
  parseSchema,
  chooseWidget,
  getDefaultValues,
  validate,
  mapErrors,
} from 'react-native-dynamic-json-form/core';

const { fields, validationSchema, unsupported } = parseSchema(schema, uiSchema, {
  onUnsupported: (feature) => report(feature), // optional
});

const widgets = fields.map((field) => chooseWidget(field, { booleanInput: 'switch' }));
const values = getDefaultValues(validationSchema, formData);
const { errors } = validate(validationSchema, values);
const messages = mapErrors(errors, fields); // { fields: { from: { message, ... } }, form: [] }
```

### Schema features that are not supported yet

Conditional fields (`if`/`then`/`else`, `dependentSchemas`), objects inside arrays, arrays of
free values, file upload, and remote `$ref` are not rendered. A schema that uses them still
works: the form shows every field it can, skips the rest, and for each one

- writes a `console.warn` (turn off with `warn: false`),
- calls `onUnsupported(feature)` if you pass it, with the kind, schema path, field name and a message.

Skipped fields are not required and accept any value in `validationSchema`, and ignored
keywords are removed from it, so a form is never blocked by a rule it cannot show.

## Development

Node 22 (`nvm use`), then:

```sh
npm install
npm run lint          # ESLint
npm run format:check  # Prettier
npm run typecheck
npm test              # Jest with coverage gate (100% for src/core)
npm run build         # ESM + CommonJS + .d.ts into dist/
```

## License

[MIT](./LICENSE)
