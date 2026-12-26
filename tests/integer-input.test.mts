import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIntegerInput } from '../src/core/integer-input.ts';

test('parses trimmed Western and Arabic-Indic signed integers', () => {
  assert.equal(parseIntegerInput('  +12  '), 12);
  assert.equal(parseIntegerInput('-٠٣'), -3);
  assert.equal(parseIntegerInput('٤٢'), 42);
  assert.equal(parseIntegerInput('-0'), 0);
});

test('rejects non-integers and values outside the safe integer range', () => {
  for (const raw of ['', '  ', '1e1', '0.0', '9 9', '9007199254740992', '١٢x'])
    assert.equal(parseIntegerInput(raw), null, raw);
});
