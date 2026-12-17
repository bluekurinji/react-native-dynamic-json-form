import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SchemaForm,
  type JSONSchema,
  type SchemaFormRef,
  type UiSchema,
} from 'react-native-dynamic-json-form';
import { runAjvCheck } from '../scripts/hermes/runAjvCheck';

/** Every widget available in milestone 2, plus the ones the text widget stands in for. */
const widgetsSchema: JSONSchema = {
  type: 'object',
  required: ['name', 'cabin', 'terms'],
  properties: {
    name: { type: 'string', title: 'Name (text)', minLength: 2 },
    email: { type: 'string', title: 'Email', format: 'email' },
    phone: { type: 'string', title: 'Phone' },
    password: { type: 'string', title: 'Password', format: 'password', minLength: 8 },
    notes: { type: 'string', title: 'Notes (textarea)', maxLength: 500 },
    date: { type: 'string', title: 'Date (typed until milestone 3)', format: 'date' },
    price: { type: 'number', title: 'Price (number)', exclusiveMinimum: 0, multipleOf: 0.01 },
    bags: { type: 'integer', title: 'Bags (integer)', minimum: 0, maximum: 3, default: 1 },
    cabin: {
      type: 'string',
      title: 'Cabin (select)',
      enum: ['economy', 'premium', 'business', 'first', 'suite'],
    },
    seat: {
      type: 'string',
      title: 'Seat (radio → select until milestone 3)',
      oneOf: [
        { const: 'window', title: 'Window' },
        { const: 'aisle', title: 'Aisle' },
      ],
    },
    terms: { type: 'boolean', title: 'I accept the terms (checkbox)', const: true },
    news: { type: 'boolean', title: 'Send me news (switch → checkbox until milestone 3)' },
  },
};

const widgetsUi: UiSchema = {
  phone: { 'ui:widget': 'phone', 'ui:placeholder': '+1 403 555 0100' },
  notes: { 'ui:help': 'Up to 500 characters.' },
  seat: { 'ui:widget': 'radio' },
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

type Screen = 'widgets' | 'flight' | 'hermes';

export default function App() {
  const [screen, setScreen] = useState<Screen>('widgets');
  return (
    <View style={styles.app}>
      <StatusBar style="auto" />
      <View style={styles.tabs} accessibilityRole="tablist">
        {(
          [
            ['widgets', 'Widgets'],
            ['flight', 'Flight search'],
            ['hermes', 'Engine check'],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            testID={`tab-${key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: screen === key }}
            onPress={() => {
              setScreen(key);
            }}
            style={[styles.tab, screen === key && styles.tabSelected]}
          >
            <Text style={[styles.tabText, screen === key && styles.tabTextSelected]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {screen === 'widgets' ? (
          <FormDemo key="widgets" schema={widgetsSchema} uiSchema={widgetsUi} submitLabel="Save" />
        ) : null}
        {screen === 'flight' ? (
          <FormDemo key="flight" schema={flightSchema} uiSchema={flightUi} submitLabel="Search" />
        ) : null}
        {screen === 'hermes' ? <EngineCheck /> : null}
      </ScrollView>
    </View>
  );
}

function FormDemo({
  schema,
  uiSchema,
  submitLabel,
}: {
  schema: JSONSchema;
  uiSchema: UiSchema;
  submitLabel: string;
}) {
  const ref = useRef<SchemaFormRef>(null);
  const [result, setResult] = useState('');
  return (
    <View>
      <SchemaForm
        ref={ref}
        schema={schema}
        uiSchema={uiSchema}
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
        <Text testID="result" style={styles.result}>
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
  app: { flex: 1, backgroundColor: '#ffffff', paddingTop: Platform.OS === 'web' ? 0 : 48 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#dddddd' },
  tab: { flex: 1, padding: 12, alignItems: 'center' },
  tabSelected: { borderBottomWidth: 3, borderColor: '#0b57d0' },
  tabText: { color: '#5f6368', fontSize: 15 },
  tabTextSelected: { color: '#0b57d0', fontWeight: '600' },
  content: { padding: 20, maxWidth: 640, width: '100%', alignSelf: 'center' },
  heading: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  result: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13 },
  secondary: { alignItems: 'center', padding: 12, marginVertical: 8 },
  secondaryText: { color: '#0b57d0', fontSize: 16 },
});
