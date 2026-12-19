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
  return <SchemaForm schema={schema} uiSchema={uiSchema} onSubmit={(data) => save(data)} />;
}
```

### Props

| Prop                 | Type                                               | Description                                                            |
| -------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| `schema`             | `JSONSchema`                                       | The JSON Schema (required). The root must be an object.                |
| `onSubmit`           | `(data) => unknown`                                | Called only with valid data (required). May return a promise.          |
| `uiSchema`           | `UiSchema`                                         | Widget choice, order, placeholders, help, custom messages (below).     |
| `formData`           | `object`                                           | Initial values; schema `default`s fill the rest.                       |
| `onChange`           | `(data, errors) => void`                           | Called with the values and mapped errors when they change.             |
| `onError`            | `(errors) => void`                                 | Called when submit is blocked by errors.                               |
| `widgets`            | `Widgets`                                          | Replace built-in widgets or add your own (see Custom widgets).         |
| `preferences`        | `Preferences`                                      | The user's preferred controls, large text and layout (see below).      |
| `layout`             | `'full' \| 'steps-vertical' \| 'steps-horizontal'` | Force a layout; by default the user's choice (see Layouts).            |
| `theme`              | `ThemeProp`                                        | Colours, spacing, font sizes, radius; `light`/`dark` per mode.         |
| `colorScheme`        | `'light' \| 'dark'`                                | Force a mode; by default the form follows the device.                  |
| `submitLabel`        | `string`                                           | The submit button's label. Default `'Submit'`.                         |
| `hideSubmit`         | `boolean`                                          | Hide the submit button, to place your own and call `ref.submit()`.     |
| `disabled`           | `boolean`                                          | Disable every field and the submit button.                             |
| `style`              | `StyleProp<ViewStyle>`                             | Style of the form's outer view.                                        |
| `validator`          | `Validator`                                        | Your own Ajv validator, for example with extra formats.                |
| `translateError`     | `(input) => string \| undefined`                   | Your own error messages, for example in another language.              |
| `onUnsupported`      | `(feature) => void`                                | Called for each part of the schema that cannot be shown.               |
| `warn`               | `boolean`                                          | Set to `false` to stop console warnings. Default `true`.               |
| `stripUnknownFields` | `boolean`                                          | Submit only the fields the form shows (see Security). Default `false`. |

A ref (`SchemaFormRef`) gives `submit()`, `reset(values?)` and `getValues()`. For full
control over placement, the `useSchemaForm` hook returns the React Hook Form instance and the
fields, ready to render with `FieldController`.

### uiSchema

Keys mirror the schema's properties (nested objects nest). Each field takes:

| Key                | Effect                                                            |
| ------------------ | ----------------------------------------------------------------- |
| `ui:widget`        | Any built-in widget name or one from the `widgets` prop.          |
| `ui:title`         | The label, instead of the schema's `title`.                       |
| `ui:description`   | Text under the label, instead of the schema's `description`.      |
| `ui:placeholder`   | Placeholder text.                                                 |
| `ui:help`          | Help text under the field.                                        |
| `ui:errorMessages` | Messages by keyword: `{ "pattern": "Use a 3-letter code" }`.      |
| `ui:disabled`      | Shown but not editable; the value is still submitted.             |
| `ui:readonly`      | Shown but not editable (also from the schema's `readOnly`).       |
| `ui:autofocus`     | Focus this field first.                                           |
| `ui:autocomplete`  | On a password: `"new-password"` instead of `"current-password"`.  |
| `ui:order`         | On an object: the order of its fields; `"*"` stands for the rest. |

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

### Custom widgets

A widget is a React component that takes `WidgetProps`: `name`, `value`, `onChange(value)`,
`onBlur()`, `label`, `error`, `schema`, `uiSchema`, `disabled`, `readonly`, `required`,
`placeholder`, `help`, `description`, `options` (for choices), `theme` and `inputRef`. Add it
under any name with the `widgets` prop and pick it with `ui:widget`, or replace a built-in one
by using its name.

`FieldShell` lays out the label, description, help and error like the built-in widgets.
`useFieldAccessibility` gives the control what screen readers need (required, help, error;
see Accessibility), `ariaState` gives its checked or disabled state in a form React Native Web
understands, and `ChoicePressable` is a `Pressable` that Space also presses on web.

```tsx
import { Pressable, Text, View } from 'react-native';
import {
  FieldShell,
  SchemaForm,
  ariaState,
  useFieldAccessibility,
  type WidgetProps,
} from 'react-native-dynamic-json-form';

function StarsWidget(props: WidgetProps) {
  const { name, label, value, onChange, onBlur, required, help, error, disabled, theme } = props;
  const a11y = useFieldAccessibility({ required, help, error });
  const stars = typeof value === 'number' ? value : 0;
  return (
    <FieldShell
      ids={a11y.ids}
      name={name}
      label={label}
      required={required}
      help={help}
      error={error}
      theme={theme}
    >
      <View
        ref={props.inputRef}
        testID={`${name}-input`}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 5, now: stars, text: `${String(stars)} of 5 stars` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
          onChange(Math.max(0, Math.min(5, stars + step)));
          onBlur();
        }}
        {...a11y.control}
        style={{ flexDirection: 'row' }}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${String(n)} stars`}
            {...ariaState({ disabled })}
            disabled={disabled}
            onPress={() => {
              onChange(n);
              onBlur();
            }}
            style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 28, color: theme.colors.primary }}>
              {n <= stars ? '★' : '☆'}
            </Text>
          </Pressable>
        ))}
      </View>
    </FieldShell>
  );
}

<SchemaForm
  schema={{
    type: 'object',
    properties: { rating: { type: 'integer', title: 'Rating', minimum: 1 } },
  }}
  uiSchema={{ rating: { 'ui:widget': 'stars' } }}
  widgets={{ stars: StarsWidget }}
  onSubmit={save}
/>;
```

This example is tested in `tests/react/readmeWidget.test.tsx`. Call `onChange` with the value the schema expects (a number here) and `onBlur` when the user
is done with the field: validation runs on blur, then on every change.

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

### Accessibility

Built in, on Android, iOS and web:

- Every field has an accessibility label (its title) and a hint with "Required", the
  description, the help text and the error. In the browser, where hints do not exist, the
  field is described by those texts (`aria-describedby`) and marked `aria-invalid` while it
  has an error.
- Errors are announced: on Android and web through a live region; on iOS, which ignores live regions, when a field shows a new one. A blocked submit says how many fields need
  attention and the first problem, and moves focus to that field.
- Checked, selected, disabled, expanded and busy states reach screen readers on all three
  platforms (React Native Web needs them as `aria-*` props; the widgets use `ariaState`).
- Large system text: text grows and controls grow with it (minimum touch targets 44 points,
  48 for the submit and step buttons). `preferences.largeText` adds 30% on top.
- The keyboard can do everything on web: Tab between fields, Space or Enter to choose, Enter
  to open the select, calendar and time picker, Escape to close them (focus returns to the
  field), and arrow keys in step layouts. Focus stays inside an open popup.
- The light and dark palettes meet WCAG AA contrast, and the web smoke tests scan every
  screen and popup with axe for WCAG 2.2 A and AA problems.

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

### Supported JSON Schema

Draft 2020-12, validated by Ajv with `ajv-formats`.

| Area      | Keywords                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structure | `type` (`string`, `number`, `integer`, `boolean`, `object`, `array`, and `"null"` in a type list for optional values), `properties`, `required`, nested objects, local `$ref` / `$defs` |
| Text      | `title`, `description`, `default`, `readOnly`, `const`                                                                                                                                  |
| Strings   | `minLength`, `maxLength`, `pattern`, `format` (all of `ajv-formats`, such as `email`, `date`, `time`, `date-time`, `uri`, `uuid`; `password` picks the password widget)                 |
| Dates     | `formatMinimum`, `formatMaximum`, `formatExclusiveMinimum`, `formatExclusiveMaximum`                                                                                                    |
| Numbers   | `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`                                                                                                              |
| Choices   | `enum`, or `oneOf` / `anyOf` of `{ const, title }`                                                                                                                                      |
| Arrays    | `items` with `enum` or `oneOf` / `anyOf` of `const` (a multiselect), `minItems`, `maxItems`, `uniqueItems`                                                                              |
| Objects   | `additionalProperties: false` (extra keys are left out of the submitted data)                                                                                                           |
| Branches  | `if` / `then` / `else`, `dependentSchemas`, and `allOf` entries that hold them (see below)                                                                                              |

Every keyword Ajv knows is still checked on submit, even ones that change nothing on screen;
messages for the common ones are in plain English and can be replaced with
`ui:errorMessages` or `translateError`.

### Conditional fields

Fields that `then`, `else` or a `dependentSchemas` entry adds are shown only while their
condition holds, using the values on screen, and a field those branches list in `required` is
required only then. Branches can nest and can use `$ref` to local definitions.

```ts
const schema = {
  type: 'object',
  required: ['country'],
  properties: { country: { type: 'string' } },
  if: { properties: { country: { const: 'US' } }, required: ['country'] },
  then: { properties: { zip: { type: 'string', pattern: '^[0-9]{5}$' } }, required: ['zip'] },
};
```

The whole schema is still checked by Ajv, so a hidden field can never be used to slip a bad
value past a rule. Hidden fields are left out of validation and of the submitted data, but the
form keeps what was typed, so it comes back if the condition holds again. Limits:

- Branch fields come after the other fields; `ui:order` does not move them.
- `if` must be a schema object (`if: true` is reported and adds no fields), and only `allOf`
  entries that hold `if` or `dependentSchemas` are read for fields.
- A field that two branches both add is shown from the first one; the other is reported.
- `getValues()` and `onChange` still report the values of hidden fields; `onSubmit` does not.
- `dependentRequired` is checked on submit but does not change which fields are shown.

### Schema features that are not supported yet

Objects inside arrays, arrays of
free values (only arrays of choices are), file upload, and remote `$ref` are not rendered. A schema that uses them still
works: the form shows every field it can, skips the rest, and for each one

- writes a `console.warn` (turn off with `warn: false`),
- calls `onUnsupported(feature)` if you pass it, with the kind, schema path, field name and a message.

Skipped fields are not required and accept any value in `validationSchema`, and ignored
keywords are removed from it, so a form is never blocked by a rule it cannot show. The values
of skipped fields are not submitted (`parseSchema` lists their paths in `skippedPaths`).

## Security

Treat the schema as code you trust. A schema from an untrusted source can still do no more than
describe a form: nothing in it is run, and it is checked before it is shown.

- **Limits.** A schema nested deeper than 100 levels or with more than 20,000 parts is not
  rendered (`schema-too-complex`). Text with no `maxLength` is capped at 10,000 characters and
  arrays with no `maxItems` at 1,000 (`MAX_TEXT_LENGTH`, `MAX_ITEMS`). Set your own limits in
  the schema to change them.
- **Patterns.** A `pattern` that does not compile, is longer than 1,000 characters, or nests
  unbounded repeats such as `(a+)+` is ignored with a warning (`unsafe-pattern`), so it cannot
  freeze the app. The check is a heuristic and does not find every slow pattern (for example
  `(a|aa)+`); do not accept patterns from sources you do not trust.
- **Broken schemas.** If a schema cannot be compiled, the form blocks submit with one error
  and logs one warning without the input.
- **Unknown fields.** Keys in `formData` that are not fields pass through by default. Set
  `stripUnknownFields` to submit only what the form shows.
- **Links.** `format: "uri"` accepts any scheme, such as `javascript:`. If you open or render
  the value, create the validator with `createAjv({ allowedUriSchemes: ['https', 'mailto'] })`
  and pass it as `validator`.
- **Passwords.** Password fields hide the text, turn off autocorrect and capitalisation, and
  ask the system for a saved password (`ui:autocomplete: "new-password"` for a new one). Their
  value is never put in an error message. The form does not store or log values; do not log
  what `onSubmit` receives, and keep secrets out of AsyncStorage (use Keychain or Keystore).
- **Custom validators.** `createAjv` keeps `allErrors: true`, which reports every failure and
  is slower on hostile input; pass `allErrors: false` to stop at the first.
- **Validate again on the server.** Checks on the device can be bypassed.

## Development

Node 22 (`nvm use`), then:

```sh
npm install
npm run lint          # ESLint
npm run format:check  # Prettier
npm run typecheck
npm test              # Jest with coverage gate (100% for src/core)
npm run build         # ESM + CommonJS + .d.ts into dist/
npm run build:web     # the example app, exported for web into example/dist
npm run test:web      # web smoke tests: Playwright + axe in Chromium (needs build:web)
```

The web smoke tests need Chromium once: `npx playwright install --with-deps chromium`. CI runs
every check above, including the web smoke tests, on every push and pull request.

## License

[MIT](./LICENSE)
