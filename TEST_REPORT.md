# Test report: example forms, Maestro flows and fixes

Date: 2026-12-17. Package: `react-native-dynamic-json-form` 0.1.0 (published) plus the
unreleased fixes below. Nothing was published to npm.

## Summary

- **Six messy test forms** live in `example/forms/index.ts` and appear in the Expo example app
  (`example/`, Expo SDK 58 with React Native 0.88, the current stable release per docs.expo.dev).
- **Six Maestro flows**, one per form, are in `example/.maestro/`. **They have not been run.** No
  emulator or device could be reached from this machine, and installing Java, the Android SDK and
  Maestro was blocked (see [What could not run](#what-could-not-run)).
- **The same six forms were driven in Jest** (`tests/examples/forms.test.tsx`, 20 tests) through
  the exact screen the app shows. They render the real component tree with React Native's Jest
  preset, not on a device.
- **Seven package bugs were found and fixed.** Six came from the form tests. The seventh (no minus
  key) came from reading React Native's Android source while writing the flows.
- **Final state:** 372/372 tests pass. The suite ran 9 more times with random seeds and all passed.
  Lint, format, typecheck, the coverage gates (core still 100%), the build and the Hermes compile
  check also pass. The example app bundles for Android (Hermes bytecode) and web with `expo export`.
- **Package contents unchanged:** `npm pack --dry-run` still lists 18 files, all from `dist/`
  plus LICENSE, README and CHANGELOG. `example/`, its Maestro flows and `tests/` are not shipped,
  because the package.json `files` list includes only those.

## Results

| #   | Form             | Edge cases                                                                                                                                          | Jest (same form)                                                   | Maestro flow                |
| --- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------- |
| 1   | Sign up          | blank-only name, lookahead pattern, custom messages, emoji/non-ASCII text, email with trailing space, nullable text cleared, `const: true` checkbox | 5/5 pass (1 failed before fix B5)                                  | `01-signup.yaml`, not run   |
| 2   | Shipping address | `$ref` used twice, required vs optional nested object, nested `ui:order`, hyphenated key, dotted key                                                | 4/4 pass (4 failed before fix B1)                                  | `02-shipping.yaml`, not run |
| 3   | Order            | `multipleOf: 0.01` and `0.05`, `exclusiveMinimum: 0`, negatives, `"-"` mid-typing, exponent, spaces, comma decimal, `3.0` vs `2.5`                  | 5/5 pass (1 failed before fix B2; keyboard test added with fix B6) | `03-order.yaml`, not run    |
| 4   | Preferences      | default outside the enum, numeric and `0` values, `""` option, `[true, false, null]`                                                                | 2/2 pass (both failed first: my test, plus bug B7)                 | `04-choices.yaml`, not run  |
| 5   | Survey           | draft-07 `$schema`, `if`/`then`, array of objects, file, remote `$ref`, multiple types, `additionalProperties: false` with an extra prefilled key   | 1/1 pass (failed before fix B4)                                    | `05-survey.yaml`, not run   |
| 6   | Edit profile     | server data as strings (`"42"`, `"1.70"`, `"true"`, `""`), impossible date, `readOnly`, `ui:disabled`, reset                                        | 3/3 pass (2 failed before fix B3)                                  | `06-profile.yaml`, not run  |

First valid run of the 19 initial form tests: **11 failed, 8 passed**. Nine failures were
package bugs; two were my own test mistakes (see below). After the fixes, all 20 pass.

## Bugs found and fixed

| ID  | Bug                                                                                                                                      | Effect for a user                                                                                                                                       | Fix                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1  | An optional nested object was always validated: untouched fields became `billing: {}`, which then needed `billing.street` and the others | The shipping form **could never be submitted** without filling the optional billing address                                                             | `src/react/resolver.ts`: new `pruneValues` drops optional nested objects that are empty (following local `$ref`s). Required ones stay, so their errors still appear on the fields                |
| B2  | `multipleOf` used float division: `19.99 / 0.01 = 1998.9999999999998`                                                                    | A price of **19.99 was rejected** with `multipleOf: 0.01`, and so were 0.07 and a 0.15 tip with step 0.05                                               | `src/core/validate.ts`: `createAjv` replaces Ajv's `multipleOf` with an exact decimal check (`isMultipleOf`). Error keyword, params and paths are unchanged                                      |
| B3  | Prefilled `formData` was used as is: `"42"` in an integer field, `"true"` in a boolean, `""` in a URI field                              | Submit blocked by "must be integer" while the box showed `42`, the newsletter box showed **unticked**, and an empty optional field failed `format: uri` | `src/react/useSchemaForm.ts`: initial and reset values are read the way each widget reads typed text (`parseNumber`, `"true"`/`"false"`, `""` → empty). Strings that are listed choices are kept |
| B4  | `additionalProperties: false` plus an extra key in `formData` (`legacyId`)                                                               | Submit blocked by a **form-level error the user cannot fix**, against the README's promise                                                              | `pruneValues` also drops keys the object's schema forbids (`patternProperties` are honoured)                                                                                                     |
| B5  | The email box kept surrounding spaces                                                                                                    | Picking an Android keyboard suggestion adds a trailing space, giving **"Enter a valid email address"**                                                  | `src/widgets/TextWidget.tsx`: the email variant trims. Other text is unchanged                                                                                                                   |
| B6  | Number fields always used `decimal-pad`/`number-pad` (and `inputMode`, which overrides `keyboardType`)                                   | Those pads have **no minus key** on iOS and are unsigned on Android, so `storageTemp` (minimum −50) could not get a negative value                      | `src/widgets/NumberWidget.tsx`: when the schema allows values below zero, use `keyboardType: 'numeric'` with no `inputMode`                                                                      |
| B7  | An empty-string enum value got the label `""`                                                                                            | A **blank, unlabelled option row**: invisible to screen readers and not selectable by text                                                              | `src/core/parseSchema.ts`: labelled `(empty)`. A `oneOf` `title` still wins                                                                                                                      |

**How B6 was found:** from the source of React Native 0.88, not on a device.
`ReactTextInputManager.kt` maps `decimal-pad` to `TYPE_CLASS_NUMBER | TYPE_NUMBER_FLAG_DECIMAL`
(no `SIGNED` flag), and `ReactEditText.kt` passes all key input through. So what the user can
type depends on which keys the keyboard shows. This needs device confirmation; `03-order.yaml`
covers it.

**Tests that cover the fixes:**

- `tests/react/resolver.test.ts`: `pruneValues`, plus one expectation that changed on purpose. An
  empty optional `address: {}` is no longer submitted.
- `tests/core/validate.test.ts`: `multipleOf` with decimals.
- `tests/widgets/TextWidget.test.tsx`: the email trim.
- `tests/widgets/NumberWidget.test.tsx`: the keyboards.
- `tests/core/parseSchema.test.ts`: the `(empty)` label.
- `tests/examples/forms.test.tsx`: all seven, end to end.

**Behaviour changes to know about:** documented in the CHANGELOG (Unreleased) and the README
section "What the form does with your data". `onSubmit` no longer receives empty optional
objects or forbidden extra keys, and prefilled strings are converted.

## Mistakes in my own tests (not package bugs)

- **Preferences form:** I tapped `radio` options directly, but the `radio` widget falls back to the
  select widget for now (as the README says). Fixed the tests to open the picker.
- **Jest setup:** the example forms first loaded a second copy of React from
  `example/node_modules`. Fixed with a `moduleNameMapper` in `jest.config.js`.
- **New TextWidget test:** it unmounted without `await` and broke the tests after it. I split it
  into two tests.

## Observations not changed

- **Array fields with no widget aren't listed as skipped.** A `type: array` of enums (`tags`,
  needing `multiselect`) is not rendered, and with `warn: false` nothing reports it. The
  `unsupported` list from `parseSchema` doesn't include it, because the field is dropped later
  when no widget is found.
- **Two length counts.** `TextInput maxLength` counts UTF-16 units while Ajv's `maxLength` counts
  code points. With emoji the box stops early, which is stricter but never blocks valid data.
- **`numeric` allows a decimal point** on fields that are both integers and allowed to be
  negative. Validation still reports "must be integer".
- **Intermittent failures in existing tests.** Three early runs, made while other heavy jobs
  were running, failed tests that pass otherwise:
  - `SelectWidget › closes from the backdrop…`
  - `SelectWidget › opens the list, chooses an option…`
  - `SchemaForm › clears an error as soon as the value is fixed…`
  - `SchemaForm › starts from formData…`

  None failed in the 9 later full runs. They look timing-sensitive under load. Not investigated
  further.

## What could not run

- **The emulator.** WSL has interop and automount turned off (`/etc/wsl.conf`), so Windows
  `adb.exe` can't be called. On the Windows host (172.28.192.1, NAT networking), ports 5037, 5554
  and 5555 were closed: no adb server was listening for WSL.
- **An emulator inside WSL.** `/dev/kvm` exists, but your user isn't in the `kvm` group, and adding
  it needs sudo.
- **Toolchain install.** Auto mode blocked installing JDK 17, the Android command-line tools
  (accepting their licences automatically) and Maestro (its install script). No browser is
  installed, so Maestro's web mode wasn't possible either.

**To run the flows** (details in `example/.maestro/README.md`, based on Maestro's WSL instructions):

1. Install Java 17+, Android platform-tools and the Maestro CLI in WSL.
2. On Windows, run `adb -a -P 5037 nodaemon server` and allow it through the firewall.
3. In WSL, run `export ADB_SERVER_SOCKET=tcp:172.28.192.1:5037`, then `adb devices`.
4. Run `npx expo start --go --localhost` in `example/`, then `adb reverse tcp:8081 tcp:8081`.
5. Run `maestro --host 172.28.192.1 test .maestro`.

The flow syntax follows docs.maestro.dev and the YAML parses. Selectors and timings still need
a first real run, which may need small adjustments.

## Docs consulted

- **Expo:** docs.expo.dev pages for versions, create-expo-app, the Android Studio emulator, the
  Expo CLI, monorepos, customizing Metro, and e2e tests (Maestro).
- **Maestro:** docs.maestro.dev pages for the CLI install (including the WSL tab), commands and
  options, the React Native guide, selectors, `launchApp`, `openLink`, `tapOn`, `inputText`,
  `eraseText`, `assertVisible`, `scrollUntilVisible`, `runFlow`, `extendedWaitUntil`, test
  discovery and reports. Also the GitHub release page (CLI 2.14.0).
- **adb and WSL:** learn.microsoft.com/windows/wsl/networking, developer.android.com/tools/adb,
  and reactnative.dev/docs/running-on-device. The adb page doesn't document
  `ADB_SERVER_SOCKET`/`-a`; Maestro's WSL instructions do.
