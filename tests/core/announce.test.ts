import { firstFieldWithError, submitAnnouncement } from '../../src/core/announce';
import type { FieldError, MappedErrors } from '../../src/core/types';

const error = (message: string): FieldError => ({ keyword: 'x', message, params: {} });
const fields = [
  { name: 'name', label: 'Name' },
  { name: 'cabin', label: 'Cabin' },
];

describe('submitAnnouncement', () => {
  it('counts the fields and gives the first problem in display order', () => {
    const errors: MappedErrors = {
      fields: { cabin: error('Choose one.'), name: error('Too short.') },
      form: [],
    };
    expect(submitAnnouncement(errors, fields)).toBe('2 fields need attention. Name: Too short.');
  });

  it('uses the singular for one', () => {
    const errors: MappedErrors = { fields: { cabin: error('Choose one.') }, form: [] };
    expect(submitAnnouncement(errors, fields)).toBe('1 field needs attention. Cabin: Choose one.');
  });

  it('counts errors that belong to no field, and says one when no field has an error', () => {
    expect(
      submitAnnouncement({ fields: { name: error('Too short.') }, form: [error('Bad')] }, fields),
    ).toBe('2 fields need attention. Name: Too short.');
    expect(submitAnnouncement({ fields: {}, form: [error('Pick a later date.')] }, fields)).toBe(
      '1 field needs attention. Pick a later date.',
    );
    expect(submitAnnouncement({ fields: {}, form: [error('')] }, fields)).toBe(
      '1 field needs attention.',
    );
  });

  it('says nothing when nothing is wrong', () => {
    expect(submitAnnouncement({ fields: {}, form: [] }, fields)).toBeUndefined();
  });
});

describe('firstFieldWithError', () => {
  it('follows display order', () => {
    const errors: MappedErrors = { fields: { cabin: error('a'), name: error('b') }, form: [] };
    expect(firstFieldWithError(errors, fields)?.name).toBe('name');
    expect(firstFieldWithError({ fields: {}, form: [] }, fields)).toBeUndefined();
  });
});
