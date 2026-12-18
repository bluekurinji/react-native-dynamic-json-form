import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SchemaForm,
  type FormLayout,
  type JSONSchema,
  type Preferences,
  type SchemaFormRef,
  type UiSchema,
} from 'react-native-dynamic-json-form';
import { runAjvCheck } from '../scripts/hermes/runAjvCheck';
import { FormScreen } from './forms/FormScreen';
import { testForms } from './forms';

/** Every built-in widget. */
const widgetsSchema: JSONSchema = {
  type: 'object',
  required: ['name', 'cabin', 'terms'],
  properties: {
    name: { type: 'string', title: 'Name (text)', minLength: 2 },
    email: { type: 'string', title: 'Email', format: 'email' },
    phone: { type: 'string', title: 'Phone' },
    password: { type: 'string', title: 'Password', format: 'password', minLength: 8 },
    notes: { type: 'string', title: 'Notes (textarea)', maxLength: 500 },
    date: {
      type: 'string',
      title: 'Travel date (date, from 2026)',
      format: 'date',
      formatMinimum: '2026-01-01',
    },
    pickup: { type: 'string', title: 'Pick-up time (time)', format: 'time' },
    price: { type: 'number', title: 'Price (number)', exclusiveMinimum: 0, multipleOf: 0.01 },
    bags: { type: 'integer', title: 'Bags (integer)', minimum: 0, maximum: 3, default: 1 },
    cabin: {
      type: 'string',
      title: 'Cabin (select)',
      enum: ['economy', 'premium', 'business', 'first', 'suite'],
    },
    seat: {
      type: 'string',
      title: 'Seat (radio)',
      oneOf: [
        { const: 'window', title: 'Window' },
        { const: 'aisle', title: 'Aisle' },
      ],
    },
    extras: {
      type: 'array',
      title: 'Extras (multiselect, up to 2)',
      items: { enum: ['Meal', 'Wi-Fi', 'Lounge', 'Priority boarding'] },
      uniqueItems: true,
      maxItems: 2,
    },
    terms: { type: 'boolean', title: 'I accept the terms (checkbox)', const: true },
    news: { type: 'boolean', title: 'Send me news (switch)' },
  },
};

const widgetsUi: UiSchema = {
  phone: { 'ui:widget': 'phone', 'ui:placeholder': '+1 403 555 0100' },
  notes: { 'ui:help': 'Up to 500 characters.' },
  news: { 'ui:widget': 'switch' },
  terms: { 'ui:errorMessages': { const: 'Please accept the terms.' } },
};

/** The example from the requirements, section 3. */
const flightSchema: JSONSchema = {
  type: 'object',
  required: ['from', 'date'],
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$', maxLength: 3 },
    date: { type: 'string', title: 'Date', format: 'date' },
    passengers: { type: 'integer', title: 'Passengers', minimum: 1, maximum: 9, default: 1 },
    cabin: {
      type: 'string',
      title: 'Cabin',
      oneOf: [
        { const: 'economy', title: 'Economy' },
        { const: 'business', title: 'Business' },
      ],
    },
  },
};

const flightUi: UiSchema = {
  'ui:order': ['from', 'date', 'passengers', 'cabin'],
  from: {
    'ui:placeholder': 'YYC',
    'ui:help': 'Airport code',
    'ui:errorMessages': { pattern: 'Use a 3-letter airport code' },
  },
  cabin: { 'ui:widget': 'radio' },
};

type Screen = 'widgets' | 'flight' | 'hermes' | (typeof testForms)[number]['key'];

const demos: readonly (readonly [Screen, string])[] = [
  ['widgets', 'Widgets'],
  ['flight', 'Flight search'],
  ['hermes', 'Engine check'],
];

export default function App() {
  // Report the engine check in the Metro terminal on launch, so a run on a device can be read
  // without adb or a screenshot.
  useEffect(() => {
    const result = runAjvCheck();
    const hermes = (
      globalThis as { HermesInternal?: { getRuntimeProperties?: () => Record<string, unknown> } }
    ).HermesInternal;
    const properties = hermes?.getRuntimeProperties?.() ?? {};
    console.log(
      `[engine-check] ${result.ok ? 'RESULT ok' : 'RESULT FAILED'} engine=${result.engine} ` +
        `os=${Platform.OS} ${JSON.stringify(properties)}\n${result.lines.join('\n')}`,
    );
  }, []);
  const [screen, setScreen] = useState<Screen | null>(null);
  // Step layouts fill the screen and swipe, so their screen does not scroll.
  const [layout, setLayout] = useState<FormLayout>('full');
  const testForm = testForms.find((form) => form.key === screen);
  return (
    <View style={styles.app}>
      <StatusBar style="auto" />
      {screen === null ? (
        <ScrollView contentContainerStyle={styles.content} testID="home">
          <Text style={styles.heading}>Dynamic JSON Form</Text>
          <Text style={styles.section}>Test forms</Text>
          {testForms.map((form) => (
            <MenuItem
              key={form.key}
              id={form.key}
              label={form.title}
              onPress={() => {
                setScreen(form.key);
              }}
            />
          ))}
          <Text style={styles.section}>Demos</Text>
          {demos.map(([key, label]) => (
            <MenuItem
              key={key}
              id={key}
              label={label}
              onPress={() => {
                setScreen(key);
              }}
            />
          ))}
        </ScrollView>
      ) : (
        <>
          <Pressable
            testID="back"
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => {
              setScreen(null);
              setLayout('full');
            }}
            style={styles.back}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
          <ScreenBody steps={layout !== 'full'}>
            {testForm ? <FormScreen key={testForm.key} form={testForm} /> : null}
            {screen === 'widgets' ? (
              <FormDemo
                key="widgets"
                schema={widgetsSchema}
                uiSchema={widgetsUi}
                submitLabel="Save"
                showOptions
                layout={layout}
                onLayoutChange={setLayout}
              />
            ) : null}
            {screen === 'flight' ? (
              <FormDemo
                key="flight"
                schema={flightSchema}
                uiSchema={flightUi}
                submitLabel="Search"
                layout={layout}
                onLayoutChange={setLayout}
              />
            ) : null}
            {screen === 'hermes' ? <EngineCheck /> : null}
          </ScreenBody>
        </>
      )}
    </View>
  );
}

function ScreenBody({ steps, children }: { steps: boolean; children: ReactNode }) {
  if (steps) {
    return (
      <View testID="screen" style={[styles.content, styles.fill]}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      testID="screen"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const layouts: readonly [FormLayout, string][] = [
  ['full', 'Full form'],
  ['steps-vertical', 'One at a time ↕'],
  ['steps-horizontal', 'One at a time ↔'],
];

function MenuItem({ id, label, onPress }: { id: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      testID={`open-${id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.menuItem}
    >
      <Text style={styles.menuText}>{label}</Text>
    </Pressable>
  );
}

/** The user preferences and colour scheme the widgets demo can switch, for trying them out. */
const options = [
  ['dark', 'Dark mode'],
  ['largeText', 'Large text'],
  ['typedDates', 'Typed dates'],
  ['switches', 'Switches for yes/no'],
  ['selects', 'Lists for choices'],
] as const;
type Option = (typeof options)[number][0];

function FormDemo({
  schema,
  uiSchema,
  submitLabel,
  showOptions = false,
  layout,
  onLayoutChange,
}: {
  schema: JSONSchema;
  uiSchema: UiSchema;
  submitLabel: string;
  showOptions?: boolean;
  layout: FormLayout;
  onLayoutChange: (layout: FormLayout) => void;
}) {
  const ref = useRef<SchemaFormRef>(null);
  const [result, setResult] = useState('');
  const [on, setOn] = useState<Partial<Record<Option, boolean>>>({});
  const preferences = useMemo<Preferences>(
    () => ({
      largeText: on.largeText === true,
      ...(on.typedDates ? { dateInput: 'typed' as const } : {}),
      ...(on.switches ? { booleanInput: 'switch' as const } : {}),
      ...(on.selects ? { choiceInput: 'select' as const } : {}),
      layout,
    }),
    [on, layout],
  );
  const steps = layout !== 'full';
  // In a step layout the form needs the room; the preference buttons fold away.
  const [showPrefs, setShowPrefs] = useState(false);
  return (
    <View style={steps ? styles.fill : null}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Layout" style={styles.options}>
        {layouts.map(([key, label]) => (
          <Pressable
            key={key}
            testID={`layout-${key}`}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: layout === key }}
            onPress={() => {
              onLayoutChange(key);
            }}
            style={[styles.option, layout === key ? styles.optionOn : null]}
          >
            <Text style={layout === key ? styles.optionTextOn : styles.optionText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {showOptions && steps ? (
        <Pressable
          testID="option-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: showPrefs }}
          onPress={() => {
            setShowPrefs(!showPrefs);
          }}
          style={[styles.option, styles.optionToggle]}
        >
          <Text style={styles.optionText}>{showPrefs ? 'Hide options ▴' : 'Options ▾'}</Text>
        </Pressable>
      ) : null}
      {showOptions && (!steps || showPrefs) ? (
        <View style={styles.options}>
          {options.map(([key, label]) => (
            <Pressable
              key={key}
              testID={`option-${key}`}
              accessibilityRole="switch"
              accessibilityLabel={label}
              accessibilityState={{ checked: on[key] === true }}
              onPress={() => {
                setOn({ ...on, [key]: !on[key] });
              }}
              style={[styles.option, on[key] ? styles.optionOn : null]}
            >
              <Text style={on[key] ? styles.optionTextOn : styles.optionText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <SchemaForm
        ref={ref}
        schema={schema}
        uiSchema={uiSchema}
        preferences={preferences}
        colorScheme={on.dark ? 'dark' : 'light'}
        style={[{ padding: 8, borderRadius: 8 }, steps ? styles.fill : null]}
        submitLabel={submitLabel}
        onSubmit={(data) => {
          setResult(`Submitted:\n${JSON.stringify(data, null, 2)}`);
        }}
        onError={(errors) => {
          setResult(`Blocked: ${Object.keys(errors.fields).join(', ')}`);
        }}
      />
      <Pressable
        testID="reset"
        accessibilityRole="button"
        onPress={() => {
          ref.current?.reset();
          setResult('');
        }}
        style={styles.secondary}
      >
        <Text style={styles.secondaryText}>Reset</Text>
      </Pressable>
      {result ? (
        <Text testID="result" style={styles.result} numberOfLines={steps ? 4 : undefined}>
          {result}
        </Text>
      ) : null}
    </View>
  );
}

/** Runs Ajv on this device's JavaScript engine (Hermes on Android and iOS). */
function EngineCheck() {
  const result = useMemo(() => runAjvCheck(), []);
  const hermes = result.engine === 'hermes';
  return (
    <View testID="engine-check">
      <Text style={styles.heading}>
        {result.ok ? 'Ajv works on this engine' : 'Ajv FAILED on this engine'}
      </Text>
      <Text style={styles.result}>
        {`Engine: ${hermes ? 'Hermes' : `not Hermes (${Platform.OS})`}\n\n${result.lines.join('\n')}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  app: { flex: 1, backgroundColor: '#ffffff', paddingTop: Platform.OS === 'web' ? 0 : 48 },
  section: { fontSize: 14, color: '#5f6368', marginTop: 16, marginBottom: 4 },
  menuItem: { paddingVertical: 14, borderBottomWidth: 1, borderColor: '#eeeeee' },
  menuText: { fontSize: 16, color: '#0b57d0' },
  back: { paddingHorizontal: 20, paddingVertical: 12 },
  backText: { fontSize: 16, color: '#0b57d0' },
  content: { padding: 20, maxWidth: 640, width: '100%', alignSelf: 'center' },
  heading: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  result: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13 },
  secondary: { alignItems: 'center', padding: 12, marginVertical: 8 },
  secondaryText: { color: '#0b57d0', fontSize: 16 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  optionToggle: { alignSelf: 'flex-start', marginBottom: 8 },
  option: {
    borderWidth: 1,
    borderColor: '#0b57d0',
    borderRadius: 16,
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: 'center',
  },
  optionOn: { backgroundColor: '#0b57d0' },
  optionText: { color: '#0b57d0' },
  optionTextOn: { color: '#ffffff' },
});
