import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validSignature } from '../lib/signature.mjs';

const body = '{"event":"payment.captured"}';
const sig = createHmac('sha256', 'secret').update(body).digest('hex');

test('accepts a correct webhook signature', () => assert.ok(validSignature(body, sig, 'secret')));
test('rejects a changed body, wrong secret or missing header', () => {
  assert.ok(!validSignature(body + ' ', sig, 'secret'));
  assert.ok(!validSignature(body, sig, 'other'));
  assert.ok(!validSignature(body, null, 'secret'));
});
