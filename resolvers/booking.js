const { makeExecutableSchema } = require('@graphql-tools/schema');
const R = require('ramda');
const { graphql } = require('graphql');

const bookingStatuses = new Map([['booked', 'CONFIRMED'], ['cancelled', 'CANCELLED']]);
const sourceStatus = root => (typeof root.status === 'string' ? root.status.toLowerCase() : '');

const capitalize = sParam => {
  if (typeof sParam !== 'string') return '';
  const s = sParam.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
};
const resolvers = {
  Query: {
    id: R.path(['uuid']),
    orderId: R.path(['display_id']),
    bookingId: R.path(['uuid']),
    supplierBookingId: R.path(['display_id']),
    status: e => capitalize(R.path(['status'], e)),
    productId: R.path(['availability', 'item', 'pk']),
    productName: R.path(['availability', 'item', 'name']),
    cancellable: root => {
      const status = sourceStatus(root);
      if (typeof root.status !== 'string' || status === 'cancelled' || status === 'rebooked') return false;
      return R.prop('is_eligible_for_cancellation', root);
    },
    editable: root => {
      const status = sourceStatus(root);
      return typeof root.status === 'string' && status !== 'cancelled' && status !== 'rebooked';
    },
    unitItems: ({ customers }) => customers.map(customer => ({
      unitItemId: customer.pk,
      unitId: R.path(['customer_type_rate', 'customer_prototype', 'pk'], customer),
      unitName: R.path(['customer_type_rate', 'customer_prototype', 'display_name'], customer),
    })),
    start: R.path(['availability', 'start_at']),
    end: R.path(['availability', 'end_at']),
    allDay: () => false,
    // FareHarbor returns created_at; utcCreatedAt is kept as a legacy fallback.
    bookingDate: root => R.path(['created_at'], root) || R.path(['utcCreatedAt'], root),
    holder: root => ({
      name: R.path(['contact', 'name'], root).split(' ')[0],
      surname: R.last(R.path(['contact', 'name'], root).split(' ')),
      fullName: R.path(['contact', 'name'], root),
      phoneNumber: R.path(['contact', 'phone'], root),
      emailAddress: R.path(['contact', 'email'], root),
    }),
    notes: root => root.note || '',
    price: root => ({
      original: R.path(['receipt_total'], root),
      retail: R.path(['receipt_total'], root),
      currencyPrecision: 2,
      currency: R.path(['company', 'currency'], root),
    }),
    cancelPolicy: R.path(['effective_cancellation_policy', 'type']),
    optionId: () => 'default',
    optionName: R.path(['availability', 'item', 'name']),
    resellerReference: R.propOr('', 'voucher_number'),
    publicUrl: R.prop('confirmation_url'),
    privateUrl: R.prop('dashboard_url'),
    agent: root => root.agent && root.agent.pk ? { id: root.agent.pk, name: root.agent.name } : null,
    desk: root => root.desk && root.desk.pk ? { id: root.desk.pk, name: root.desk.name } : null,
    pickupRequested: root => Boolean(R.path(['lodging'], root)),
    pickupPointId: root => {
      const pickup = R.path(['pickup'], root);
      if (!pickup) return null;
      return `${pickup.time} ${pickup.name}`;
    },
    pickupPoint: root => {
      const pickup = R.path(['pickup'], root);
      if (!pickup) return null;
      return {
        id: `${pickup.time} ${pickup.name}`,
        name: pickup.display_text,
        directions: pickup.description,
        localDateTime: pickup.time,
      };
    },
  },
};


const translateBooking = async ({ rootValue, typeDefs, query }) => {
  const schema = makeExecutableSchema({
    typeDefs,
    resolvers,
  });
  const retVal = await graphql({
    schema,
    rootValue,
    source: query,
  });
  if (retVal.errors) throw new Error(retVal.errors);
  return { ...retVal.data, normalizedStatus: bookingStatuses.get(sourceStatus(rootValue)) || 'OTHER' };
};

module.exports = {
  translateBooking,
};
