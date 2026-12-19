import * as api from '../../src';

describe('public API', () => {
  it('exports the core, React parts, widgets and theme', () => {
    expect(Object.keys(api).sort()).toEqual(
      [
        'CheckboxWidget',
        'ChoicePressable',
        'DateWidget',
        'EmailWidget',
        'IntegerWidget',
        'MultiselectWidget',
        'PasswordWidget',
        'PhoneWidget',
        'TextareaWidget',
        'FieldController',
        'ariaState',
        'firstFieldWithError',
        'submitAnnouncement',
        'FORM_LAYOUTS',
        'FieldShell',
        'LARGE_TEXT_SCALE',
        'MAX_ITEMS',
        'MAX_TEXT_LENGTH',
        'NumberWidget',
        'RADIO_MAX_OPTIONS',
        'SchemaForm',
        'RadioWidget',
        'SelectWidget',
        'SwitchWidget',
        'TEXTAREA_MIN_MAX_LENGTH',
        'TextWidget',
        'TimeWidget',
        'WARNING_PREFIX',
        'applyConditions',
        'builtInWidgets',
        'chooseWidget',
        'cleanValues',
        'createAjv',
        'createSchemaResolver',
        'createTheme',
        'createValidator',
        'darkTheme',
        'defaultErrorMessage',
        'defaultTheme',
        'defaultWidget',
        'fromHookErrors',
        'getDefaultValues',
        'getOptions',
        'getSharedValidator',
        'interpolate',
        'isFormLayout',
        'isSafePattern',
        'mapErrors',
        'orderKeys',
        'parseNumber',
        'parseSchema',
        'resolveLayout',
        'resolveTheme',
        'resolveWidget',
        'toHookErrors',
        'useFieldAccessibility',
        'useSchemaForm',
        'validate',
        'widgetStandIns',
      ].sort(),
    );
    for (const value of Object.values(api)) {
      expect(['function', 'number', 'string', 'object']).toContain(typeof value);
    }
  });

  it('runs the whole core path from schema to messages', () => {
    const schema = {
      type: 'object' as const,
      required: ['from'],
      properties: {
        from: { type: 'string' as const, title: 'From', pattern: '^[A-Z]{3}$' },
        passengers: { type: 'integer' as const, default: 1 },
        file: { type: 'string' as const, format: 'binary' },
      },
    };
    const onUnsupported = jest.fn();
    const parsed = api.parseSchema(schema, {}, { warn: false, onUnsupported });
    expect(parsed.fields.map((f) => api.chooseWidget(f))).toEqual(['text', 'integer']);
    expect(onUnsupported).toHaveBeenCalledWith(expect.objectContaining({ field: 'file' }));
    const values = api.getDefaultValues(parsed.validationSchema, {});
    expect(values).toEqual({ passengers: 1 });
    const { errors } = api.validate(parsed.validationSchema, values);
    expect(api.mapErrors(errors, parsed.fields).fields.from?.message).toBe(
      'This field is required.',
    );
  });
});
