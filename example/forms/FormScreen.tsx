import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SchemaForm, parseSchema, type SchemaFormRef } from 'react-native-dynamic-json-form';
import type { TestForm } from './index';

/**
 * One test form and what it produced, in plain text that Maestro and Jest can read:
 * - `status`: "Submitted" or "Blocked: field, field".
 * - `out-<key>`: one line per submitted top-level key, `key=<JSON value>`.
 * - `unsupported`: how many schema parts were skipped, then one `kind field` line each.
 */
export function FormScreen({ form }: { form: TestForm }) {
  const ref = useRef<SchemaFormRef>(null);
  const [status, setStatus] = useState('');
  const [output, setOutput] = useState<Record<string, unknown> | null>(null);
  const skipped = useMemo(
    () => parseSchema(form.schema, form.uiSchema, { warn: false }).unsupported,
    [form],
  );

  return (
    <View testID={`form-${form.key}`}>
      <Text style={styles.title} accessibilityRole="header">
        {form.title}
      </Text>
      <SchemaForm
        ref={ref}
        schema={form.schema}
        uiSchema={form.uiSchema}
        formData={form.formData}
        submitLabel={form.submitLabel}
        warn={false}
        onSubmit={(data) => {
          setStatus('Submitted');
          setOutput(data);
        }}
        onError={(errors) => {
          const names = [...Object.keys(errors.fields), ...(errors.form.length ? ['(form)'] : [])];
          setStatus(`Blocked: ${names.join(', ')}`);
          setOutput(null);
        }}
      />
      <Pressable
        testID="reset"
        accessibilityRole="button"
        onPress={() => {
          ref.current?.reset();
          setStatus('Reset');
          setOutput(null);
        }}
        style={styles.secondary}
      >
        <Text style={styles.secondaryText}>Reset</Text>
      </Pressable>
      {status ? (
        <Text testID="status" style={styles.status}>
          {status}
        </Text>
      ) : null}
      {output
        ? Object.entries(output).map(([key, value]) => (
            <Text key={key} testID={`out-${key}`} style={styles.mono}>
              {`${key}=${JSON.stringify(value)}`}
            </Text>
          ))
        : null}
      {skipped.length > 0 ? (
        <View style={styles.skipped}>
          <Text testID="unsupported" style={styles.mono}>
            {`Skipped: ${skipped.length}`}
          </Text>
          {skipped.map((feature, index) => (
            <Text key={index} style={styles.mono}>
              {`${feature.kind} ${feature.field ?? feature.schemaPath}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700', marginBottom: 16 },
  secondary: { alignItems: 'center', padding: 12, marginVertical: 8 },
  secondaryText: { color: '#0b57d0', fontSize: 16 },
  status: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13 },
  skipped: { marginTop: 12 },
});
