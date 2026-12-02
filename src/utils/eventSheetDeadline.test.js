import test from 'node:test';
import assert from 'node:assert/strict';
import { agreedEventSheetDeadlineISO as due } from './eventSheetDeadline.js';
test('preserves a separately communicated details deadline over the balance date', () => {
  assert.equal(due({importMetadata:{clientEventSheetDueDateISO:'2027-05-20'},invoiceDueDateISO:'2027-05-27',clientDeadlinePolicy:'unified-client-deadline-v1',clientDeadlineISO:'2027-04-29'}),'2027-05-20');
});
test('uses the combined deadline for new bookings and leaves legacy bookings on their default', () => {
  assert.equal(due({clientDeadlinePolicy:'unified-client-deadline-v1',clientDeadlineISO:'2027-04-29'}),'2027-04-29');
  assert.equal(due({invoiceDueDateISO:'2027-04-29'}),'');
});
test('rejects impossible dates and accepts an explicit API details deadline', () => {
  assert.equal(due({importMetadata:{clientEventSheetDueDateISO:'2027-02-30'}}),'');
  assert.equal(due({eventSheetDueDateISO:'2027-03-25'}),'2027-03-25');
});
