const validISO = value => {
  const match = String(value || '').match(/^(\d{4}-\d{2}-\d{2})/);
  if (!match) return '';
  const date = new Date(`${match[1]}T12:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === match[1] ? match[1] : '';
};

// An agreed event-sheet date takes precedence over the default. A balance date
// is shared only for bookings explicitly using the combined deadline policy.
export const agreedEventSheetDeadlineISO = (booking = {}) =>
  validISO(booking.importMetadata?.clientEventSheetDueDateISO) ||
  validISO(booking.eventSheetDueDateISO) ||
  (booking.clientDeadlinePolicy === 'unified-client-deadline-v1'
    ? validISO(booking.clientDeadlineISO) : '');
