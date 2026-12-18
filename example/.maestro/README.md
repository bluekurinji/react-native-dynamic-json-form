# Maestro flows for the example app

Six flows, one per test form in `../forms` (the library's Jest suite drives the same forms in
`tests/examples`). Each flow opens the app in **Expo Go** (`appId: host.exp.exponent`) through
`openLink`, as Maestro's React Native guide recommends for Expo Go, then picks a form from the
home screen by `testID`.

| Flow               | Form             | What it checks                                                                                                                               |
| ------------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-signup.yaml`   | Sign up          | required marks, blank-only name, custom pattern messages, non-ASCII text, email with a trailing space, cleared optional field                |
| `02-shipping.yaml` | Shipping address | nested `ui:order`, dotted key skipped, nested required errors on the fields, untouched/cleared optional section not required, hyphenated key |
| `03-order.yaml`    | Order            | `multipleOf` with decimals, negative numbers, `3.0` vs `2.5` for integers, `exclusiveMinimum: 0`                                             |
| `04-choices.yaml`  | Preferences      | default outside the enum, number and `0` values, empty-string option                                                                         |
| `05-survey.yaml`   | Survey           | unsupported parts skipped and listed, extra prefilled key with `additionalProperties: false`                                                 |
| `06-profile.yaml`  | Edit profile     | server data as strings (`"42"`, `"true"`, `""`), read-only and disabled fields, invalid date, reset                                          |
| `07-steps.yaml`    | Flight search    | one field at a time: Next and swipe blocked until valid, swipe back, summary, submit; then vertical swipes                                   |

## Run

Needs Java 17+, the Maestro CLI and `adb`, plus an Android emulator (Maestro supports API 29–34).

```sh
cd example
npm install
npx expo start --go --localhost        # Metro on port 8081
adb reverse tcp:8081 tcp:8081          # the emulator's localhost:8081 reaches Metro
maestro test .maestro                  # or: maestro test --format junit --output report.xml .maestro
```

The first run installs Expo Go on the emulator if you press `a` in the Expo CLI. Pass
`-e APP_URL=exp://<host>:8081` if Metro is somewhere else.

### WSL2 with the emulator on Windows

From Maestro's install guide (Windows/WSL tab):

1. Windows (PowerShell): `adb kill-server`, then `adb -a -P 5037 nodaemon server` (listen on all interfaces;
   allow it through Windows Firewall).
2. WSL: `adb kill-server`, `export ADB_SERVER_SOCKET=tcp:<WINDOWS_IP>:5037`, `adb devices`.
   `<WINDOWS_IP>` is the default gateway: `ip route show | grep -i default | awk '{ print $3 }'`.
3. WSL: `maestro --host <WINDOWS_IP> test .maestro`.

Metro runs in WSL. With the default NAT networking, Windows reaches WSL servers on
`localhost` (Microsoft's WSL networking docs), so `adb reverse tcp:8081 tcp:8081` sent through the
Windows adb server should let the emulator reach Metro; this chain is inferred, not documented.
Mirrored networking (`networkingMode=mirrored` in `.wslconfig`) lets WSL reach Windows on `127.0.0.1`.

### Development build instead of Expo Go

Run `npx expo run:android` (package `dev.dynamicjsonform.example`), change `appId` in the flows to
that package and replace `openLink` in `subflows/open-form.yaml` with `launchApp`.
