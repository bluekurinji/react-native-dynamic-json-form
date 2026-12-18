# react-native-dynamic-json-form

[![npm](https://img.shields.io/npm/v/react-native-dynamic-json-form.svg)](https://www.npmjs.com/package/react-native-dynamic-json-form)
[![CI](https://github.com/bluekurinji/react-native-dynamic-json-form/actions/workflows/ci.yml/badge.svg)](https://github.com/bluekurinji/react-native-dynamic-json-form/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/react-native-dynamic-json-form.svg)](./LICENSE)

Render a complete, validated form from a standard JSON Schema (draft 2020-12) on Android, iOS
and web (React Native Web), from one component.

> **Status: 0.x, early release.** The API may change before 1.0.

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
| `preferences`                           | The user's preferred controls and large text (see below).      |
| `theme`                                 | Colours, spacing, font sizes, radius; `light`/`dark` per mode. |
| `colorScheme`                           | Force `'light'` or `'dark'`; by default follows the device.    |
| `layout`                                | Force a layout (see Layouts); by default the user's choice.    |
| `submitLabel`, `hideSubmit`, `disabled` | Control the built-in submit button.                            |
| `validator`, `translateError`           | Bring your own Ajv validator or error messages.                |

Use a ref (`SchemaFormRef`) for `submit()`, `reset()` and `getValues()`. For full control,
use the `useSchemaForm` hook, which returns the React Hook Form instance and the fields.

### Widgets

All built in, in plain React Native (no native modules to install):

| Widget        | Chosen by default for                                      | Gives                     |
| ------------- | ---------------------------------------------------------- | ------------------------- |
| `text`        | strings                                                    | text                      |
| `textarea`    | strings with `maxLength` over 200                          | text                      |
| `email`       | `format: email`                                            | trimmed text              |
| `password`    | `format: password`                                         | text                      |
| `phone`       | only through `ui:widget` (JSON Schema has no phone format) | text                      |
| `number`      | `type: number`                                             | a number                  |
| `integer`     | `type: integer`                                            | a number                  |
| `date`        | `format: date`: a calendar                                 | `YYYY-MM-DD`              |
| `time`        | `format: time`: hour and minute grids                      | `HH:MM:SS` with an offset |
| `radio`       | `enum` or `oneOf` with up to 4 choices                     | the choice                |
| `select`      | `enum` or `oneOf` with more choices                        | the choice                |
| `multiselect` | `type: array` with `items` of `enum` / `oneOf`             | an array, options' order  |
| `checkbox`    | `type: boolean`                                            | `true` / `false`          |
| `switch`      | only through `ui:widget` or the `booleanInput` preference  | `true` / `false`          |

Notes:

- **Dates** cannot be chosen outside `formatMinimum` / `formatMaximum` (and the exclusive
  forms). Tap the month title to jump to a year.
- **Times**: JSON Schema's `format: time` needs seconds and a time-zone offset (`14:30` and
  `14:30:00` are invalid). A new time gets the device's current offset; an existing value
  keeps its own, and a zone other than the device's is shown beside the time.
- `ui:widget` picks any widget, including your own from the `widgets` prop. An unknown name
  falls back to the default widget, with a warning.

### User preferences

`preferences` holds what the user prefers; `ui:widget` in the uiSchema still wins.

| Preference     | Values                     | Effect                                            |
| -------------- | -------------------------- | ------------------------------------------------- |
| `dateInput`    | `'calendar'` \| `'typed'`  | Calendar or a `YYYY-MM-DD` text box for dates.    |
| `booleanInput` | `'checkbox'` \| `'switch'` | Checkbox or switch for yes/no fields.             |
| `choiceInput`  | `'radio'` \| `'select'`    | Radio buttons or a list, whatever the count.      |
| `largeText`    | `boolean`                  | Every font size × 1.3, on top of the system size. |
| `layout`       | see Layouts below          | The whole form, or one field at a time.           |

### Layouts

The user chooses how the form is laid out with `preferences.layout`; the app can force one
with the `layout` prop, which wins. The default is `'full'`.

| Layout               | What the user sees                                                         |
| -------------------- | -------------------------------------------------------------------------- |
| `'full'`             | The whole form, scrolling normally.                                        |
| `'steps-vertical'`   | One field at a time; swipe up for the next one and down to go back.        |
| `'steps-horizontal'` | One field at a time; swipe right to left for the next, left to right back. |

In both step layouts:

- Progress shows as "3 of 7", with a bar.
- Next / Back buttons do the same as swiping; on web, the arrow keys do too (left/right, or
  up/down and Page Up/Page Down), except while typing in a field.
- Moving on checks the field first and stays put, showing the error, until it is valid.
  Going back always works.
- The last step is a summary of the answers. Tapping one goes back to that field; Submit
  sends the form. A blocked `ref.submit()` goes to the first field with an error.
- Each step change moves focus to the new step and is announced to screen readers.
- Pages slide in, except when the system asks for reduced motion.
- A field taller than the screen (a long list of choices, say) scrolls with the same drag,
  with no scroll bars. In the vertical layout, swiping scrolls it to its end and the next
  swipe moves on; in the horizontal layout, up and down scroll it. The mouse wheel scrolls it
  on web. With a screen reader on, the page scrolls natively so the screen reader can bring
  what it focuses into view, and steps change with Next and Back.

A step layout fills its parent, so give the form a parent with a height (for example
`flex: 1`), not a `ScrollView`: a scrolling parent would take vertical swipes. Swiping
uses React Native's own `PanResponder` and `Animated`, so there is nothing extra to install.

```tsx
<View style={{ flex: 1 }}>
  <SchemaForm schema={schema} preferences={{ layout: 'steps-horizontal' }} onSubmit={save} />
</View>
```

### Theming and dark mode

The form follows the device's light or dark setting (`colorScheme` forces one). Both default
palettes meet WCAG AA contrast. `theme` overrides apply to both modes; `light` and `dark` add
overrides for one:

```tsx
<SchemaForm
  schema={schema}
  theme={{ radius: 12, colors: { primary: '#6750a4' }, dark: { colors: { primary: '#d0bcff' } } }}
  onSubmit={save}
/>
```

`resolveTheme`, `defaultTheme` and `darkTheme` are exported for custom widgets.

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
free values (only arrays of choices are), file upload, and remote `$ref` are not rendered. A schema that uses them still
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
