/* globals describe, it, expect */
const { typeDefs, query } = require('ti2/controllers/graphql-schemas/booking');
const { translateBooking } = require('./booking');
const rawBooking = require('../__fixtures__/raw-booking');

describe('translateBooking', () => {
  it.each([
    ['booked', 'Booked', 'CONFIRMED'],
    ['cancelled', 'Cancelled', 'CANCELLED'],
    ['rebooked', 'Rebooked', 'OTHER'],
    [undefined, '', 'OTHER'],
  ])('maps FareHarbor status %s and keeps its display value', async (status, label, normalizedStatus) => {
    const booking = await translateBooking({ rootValue: { ...rawBooking, status }, typeDefs, query });
    expect(booking).toMatchObject({ status: label, normalizedStatus });
  });

  it('preserves editing and cancellation flags for an empty source status', async () => {
    const booking = await translateBooking({
      rootValue: { ...rawBooking, status: '', is_eligible_for_cancellation: true }, typeDefs, query,
    });
    expect(booking).toMatchObject({ status: '', normalizedStatus: 'OTHER', editable: true, cancellable: true });
  });

  it('maps bookingDate from the FareHarbor created_at field', async () => {
    const booking = await translateBooking({
      rootValue: { ...rawBooking, created_at: '2022-08-02T01:14:05+0000' },
      typeDefs,
      query,
    });
    expect(booking.bookingDate).toBe('2022-08-02T01:14:05+0000');
  });

  it('falls back to utcCreatedAt when created_at is absent', async () => {
    const booking = await translateBooking({
      rootValue: { ...rawBooking, utcCreatedAt: '2022-08-03T01:14:05+0000' },
      typeDefs,
      query,
    });
    expect(booking.bookingDate).toBe('2022-08-03T01:14:05+0000');
  });
});
