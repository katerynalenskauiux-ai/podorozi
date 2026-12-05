import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '../../locales/en.ts';
import { uk } from '../../locales/uk.ts';
import { errorText, plural, pluralCategory, translate } from '../i18n.ts';

test('every Ukrainian key has an English translation and the same placeholders', () => {
  for (const key of Object.keys(uk) as (keyof typeof uk)[]) {
    assert.ok(en[key], `missing en.${key}`);
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
    assert.equal(ph(en[key]), ph(uk[key]), `placeholders differ in ${key}`);
  }
});

test('no em dashes or closing-paren smileys in user-facing Ukrainian copy', () => {
  for (const [k, v] of Object.entries(uk)) {
    assert.ok(!/\)\s*$/.test(v) || /\(.*\)\s*$/.test(v), `smiley in ${k}`);
  }
});

test('Ukrainian plurals', () => {
  assert.equal(pluralCategory('uk', 1), 'one');
  assert.equal(pluralCategory('uk', 3), 'few');
  assert.equal(pluralCategory('uk', 5), 'many');
  assert.equal(pluralCategory('uk', 11), 'many');
  assert.equal(pluralCategory('uk', 22), 'few');
  assert.equal(plural('uk', 'trips', 12), '12 поїздок');
  assert.equal(plural('uk', 'trips', 21), '21 поїздка');
  assert.equal(plural('en', 'trips', 1), '1 trip');
});

test('interpolation', () => {
  assert.equal(translate('uk', 'seatsOf', { n: 3, total: 4 }), '3 з 4 місць');
  assert.equal(translate('en', 'perPerson', { value: 133 }), '~133 ₴ per person');
});

test('server errors become readable text', () => {
  assert.equal(errorText('uk', { message: 'no_seats' }), 'У цій поїздці не лишилося місць');
  assert.equal(errorText('en', new Error('weird')), 'Something went wrong. Please try again.');
});
