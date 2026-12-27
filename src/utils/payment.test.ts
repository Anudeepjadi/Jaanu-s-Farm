import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCardNumber,
  formatExpiry,
  maskCardNumber,
  detectCardBrand,
  isValidCardNumber,
  isValidExpiry,
  isValidCvv,
  isValidUpiId,
  buildUpiPaymentUri,
  generateTransactionId,
  computeBill,
} from './payment';

test('card formatting and masking work correctly', () => {
  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatExpiry('0929'), '09/29');
  assert.equal(maskCardNumber('4242 4242 4242 4582'), '**** **** **** 4582');
});

test('card brand detection identifies major Indian networks', () => {
  assert.equal(detectCardBrand('4242 4242'), 'Visa');
  assert.equal(detectCardBrand('5555 5555'), 'Mastercard');
  assert.equal(detectCardBrand('6521 1234'), 'RuPay');
  assert.equal(detectCardBrand('3782 8224'), 'Amex');
});

test('card validation enforces Luhn, future expiry, and CVV length', () => {
  assert.equal(isValidCardNumber('4242 4242 4242 4242'), true);
  assert.equal(isValidCardNumber('4242 4242 4242 4241'), false);
  assert.equal(isValidExpiry('12/29', new Date(2026, 11, 1)), true);
  assert.equal(isValidExpiry('10/26', new Date(2026, 11, 1)), false);
  assert.equal(isValidExpiry('13/29', new Date(2026, 11, 1)), false);
  assert.equal(isValidCvv('123', 'Visa'), true);
  assert.equal(isValidCvv('12', 'Visa'), false);
  assert.equal(isValidCvv('1234', 'Amex'), true);
  assert.equal(isValidCvv('123', 'Amex'), false);
});

test('UPI validation and payment URI generation', () => {
  assert.equal(isValidUpiId('jaanu.farms@upi'), true);
  assert.equal(isValidUpiId('user_1@okaxis'), true);
  assert.equal(isValidUpiId('invalid-upi'), false);
  assert.equal(isValidUpiId('@upi'), false);

  const uri = buildUpiPaymentUri(127, 'Order 123');
  assert.match(uri, /^upi:\/\/pay\?/);
  assert.match(uri, /pa=jaanu\.farms%40upi/);
  assert.match(uri, /am=127\.00/);
  assert.match(uri, /cu=INR/);
});

test('transaction ID generator returns prefixed unique codes', () => {
  const txn = generateTransactionId('UPI', 1735290000000);
  assert.match(txn, /^TXN-UPI-[A-Z0-9]+$/);
});

test('bill calculation applies free delivery at ₹299 and respects zero cart', () => {
  assert.deepEqual(computeBill(0), {
    itemTotal: 0,
    deliveryFee: 0,
    handlingCharge: 0,
    discount: 0,
    grandTotal: 0,
  });
  assert.deepEqual(computeBill(110), {
    itemTotal: 110,
    deliveryFee: 15,
    handlingCharge: 2,
    discount: 0,
    grandTotal: 127,
  });
  assert.deepEqual(computeBill(320), {
    itemTotal: 320,
    deliveryFee: 0,
    handlingCharge: 2,
    discount: 0,
    grandTotal: 322,
  });
});
