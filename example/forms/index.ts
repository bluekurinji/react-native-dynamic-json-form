/**
 * Six test forms with messy, real-world edge cases. The Expo app renders them for the
 * Maestro flows in ../.maestro, and the library's Jest suite (tests/examples) drives the same
 * schemas, so both check the same behaviour.
 */
import type { JSONSchema, UiSchema } from 'react-native-dynamic-json-form';

export interface TestForm {
  key: string;
  title: string;
  schema: JSONSchema;
  uiSchema?: UiSchema;
  formData?: Record<string, unknown>;
  submitLabel?: string;
}

/** 1. Sign-up: text rules, whitespace, emoji, lookahead patterns, nullable text, const true. */
export const signup: TestForm = {
  key: 'signup',
  title: 'Sign up',
  submitLabel: 'Create account',
  schema: {
    type: 'object',
    required: ['fullName', 'email', 'username', 'password', 'terms'],
    properties: {
      fullName: {
        type: 'string',
        title: 'Full name',
        minLength: 2,
        maxLength: 40,
        pattern: '\\S',
      },
      email: { type: 'string', title: 'Email', format: 'email' },
      username: { type: 'string', title: 'Username', pattern: '^[a-z0-9_]{3,16}$' },
      password: {
        type: 'string',
        title: 'Password',
        format: 'password',
        minLength: 8,
        pattern: '^(?=.*\\d)(?=.*[A-Za-z]).+$',
      },
      bio: { type: 'string', title: 'Bio', maxLength: 120 },
      phone: { type: ['string', 'null'], title: 'Phone (optional)' },
      terms: { type: 'boolean', title: 'I accept the terms', const: true },
    },
  },
  uiSchema: {
    fullName: { 'ui:errorMessages': { pattern: 'Name cannot be blank' } },
    username: {
      'ui:help': '3–16 lowercase letters, digits or _',
      'ui:errorMessages': { pattern: 'Lowercase letters, digits and _ only (3–16)' },
    },
    password: { 'ui:errorMessages': { pattern: 'Use at least one letter and one digit' } },
    bio: { 'ui:widget': 'textarea' },
    phone: { 'ui:widget': 'phone' },
    terms: { 'ui:errorMessages': { const: 'You must accept the terms' } },
  },
};

const address: JSONSchema = {
  type: 'object',
  required: ['street', 'city', 'postalCode'],
  properties: {
    street: { type: 'string', title: 'Street', minLength: 1 },
    city: { type: 'string', title: 'City' },
    postalCode: { type: 'string', title: 'Postal code', pattern: '^[A-Za-z0-9 -]{3,10}$' },
    country: { type: 'string', title: 'Country', enum: ['CA', 'US', 'MX', 'GB', 'IN'] },
  },
};

/** 2. Shipping: nested objects via $ref used twice, odd property names, a required parent. */
export const shipping: TestForm = {
  key: 'shipping',
  title: 'Shipping address',
  submitLabel: 'Continue',
  schema: {
    type: 'object',
    $defs: { address },
    required: ['shipping'],
    properties: {
      shipping: { $ref: '#/$defs/address', title: 'Ship to' },
      billing: { $ref: '#/$defs/address', title: 'Bill to' },
      'gift-note': { type: 'string', title: 'Gift note', maxLength: 60 },
      'apt.unit': { type: 'string', title: 'Unit (dotted key)' },
    },
  },
  uiSchema: {
    'ui:order': ['shipping', 'gift-note', 'billing', 'apt.unit'],
    shipping: { 'ui:order': ['country', 'street', 'city', 'postalCode'] },
  },
};

/** 3. Order: number parsing, decimals with multipleOf, negatives, exponents, integers. */
export const order: TestForm = {
  key: 'order',
  title: 'Order',
  submitLabel: 'Place order',
  schema: {
    type: 'object',
    required: ['quantity', 'price'],
    properties: {
      quantity: { type: 'integer', title: 'Quantity', minimum: 1, maximum: 99, default: 1 },
      price: { type: 'number', title: 'Unit price', exclusiveMinimum: 0, multipleOf: 0.01 },
      discount: { type: 'number', title: 'Discount %', minimum: 0, maximum: 100 },
      tip: { type: 'number', title: 'Tip', minimum: 0, multipleOf: 0.05 },
      storageTemp: { type: 'number', title: 'Storage °C', minimum: -50, maximum: 10 },
      boxes: { type: 'integer', title: 'Boxes' },
    },
  },
};

/** 4. Choices: numeric, boolean and null option values, an empty-string option, a bad default. */
export const choices: TestForm = {
  key: 'choices',
  title: 'Preferences',
  submitLabel: 'Save choices',
  schema: {
    type: 'object',
    required: ['size', 'rating', 'priority'],
    properties: {
      size: { type: 'string', title: 'Size', enum: ['S', 'M', 'L', 'XL', 'XXL'], default: 'XXXL' },
      rating: { type: 'integer', title: 'Rating', enum: [1, 2, 3, 4, 5] },
      priority: {
        type: 'integer',
        title: 'Priority',
        oneOf: [
          { const: 0, title: 'None' },
          { const: 1, title: 'Low' },
          { const: 2, title: 'High' },
        ],
      },
      color: { type: 'string', title: 'Colour', enum: ['', 'red', 'green'] },
      giftWrap: { title: 'Gift wrap', enum: [true, false, null] },
    },
  },
  uiSchema: {
    rating: { 'ui:widget': 'select' },
    priority: { 'ui:widget': 'radio' },
  },
};

/** 5. Legacy survey: draft-07, conditionals, arrays of objects, files, remote refs, extra data. */
export const survey: TestForm = {
  key: 'survey',
  title: 'Survey (unsupported parts)',
  submitLabel: 'Send survey',
  schema: {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    required: ['name', 'kids'],
    additionalProperties: false,
    properties: {
      name: { type: 'string', title: 'Name' },
      country: { type: 'string', title: 'Country', enum: ['CA', 'US'] },
      postal: { type: 'string', title: 'Postal code' },
      kids: {
        type: 'array',
        title: 'Children',
        items: { type: 'object', properties: { name: { type: 'string' } } },
        minItems: 1,
      },
      photo: { type: 'string', title: 'Photo', contentEncoding: 'base64' },
      remote: { $ref: 'https://example.com/schemas/thing.json', title: 'Remote' },
      either: { type: ['string', 'number'], title: 'String or number' },
      tags: {
        type: 'array',
        title: 'Tags',
        items: { type: 'string', enum: ['a', 'b', 'c'] },
        uniqueItems: true,
      },
    },
    if: { properties: { country: { const: 'CA' } } },
    then: { required: ['postal'] },
  },
  formData: { name: 'Prefilled', legacyId: 77 },
};

/** 6. Edit profile: prefilled server data with wrong types, read-only and disabled fields. */
export const profile: TestForm = {
  key: 'profile',
  title: 'Edit profile',
  submitLabel: 'Save profile',
  schema: {
    type: 'object',
    required: ['displayName', 'age'],
    properties: {
      id: { type: 'string', title: 'User ID', readOnly: true },
      displayName: { type: 'string', title: 'Display name', minLength: 1 },
      age: { type: 'integer', title: 'Age', minimum: 13, maximum: 120 },
      height: { type: 'number', title: 'Height (m)' },
      newsletter: { type: 'boolean', title: 'Newsletter' },
      birthday: { type: 'string', title: 'Birthday', format: 'date' },
      website: { type: 'string', title: 'Website', format: 'uri' },
      plan: { type: 'string', title: 'Plan', enum: ['free', 'pro'] },
    },
  },
  uiSchema: {
    plan: { 'ui:disabled': true, 'ui:help': 'Change your plan in billing' },
    birthday: { 'ui:widget': 'date' },
  },
  // As a server might send it: numbers and booleans as strings, a blank optional field.
  formData: {
    id: 'usr_123',
    displayName: 'Ada',
    age: '42',
    height: '1.70',
    newsletter: 'true',
    birthday: '1990-02-30',
    website: '',
    plan: 'pro',
  },
};

export const testForms: readonly TestForm[] = [signup, shipping, order, choices, survey, profile];
