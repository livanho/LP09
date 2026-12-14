'use strict';

const {
  BookingSystem,
  BookingError,
  calculateNights,
  calculatePrice,
  rangesOverlap,
  parseDate,
  MAX_NIGHTS,
} = require('../src/bookingSystem');

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

// Every test runs with "today" fixed to 2027-01-01 so results never depend
// on when the suite is run.
const FIXED_NOW = new Date('2027-01-01T12:00:00Z');

const beachHouse = () => ({
  id: 'P1',
  name: 'Beach House',
  location: 'Maui',
  nightlyRate: 200,
  maxGuests: 6,
  baseGuests: 4,
  extraGuestFee: 25,
  cleaningFee: 100,
  taxRate: 0.1,
});

const cabin = () => ({
  id: 'P2',
  name: 'Mountain Cabin',
  location: 'Aspen',
  nightlyRate: 150,
  maxGuests: 4,
  cleaningFee: 50,
  taxRate: 0.08,
});

const condo = () => ({
  id: 'P3',
  name: 'Ocean Condo',
  location: 'Maui',
  nightlyRate: 120,
  maxGuests: 2,
  cleaningFee: 40,
  taxRate: 0.1,
});

const validRequest = (overrides = {}) => ({
  propertyId: 'P1',
  guestName: 'Ada Lovelace',
  guestEmail: 'ada@example.com',
  checkIn: '2027-02-10',
  checkOut: '2027-02-13',
  guests: 4,
  ...overrides,
});

function makeSystem(now = FIXED_NOW) {
  const system = new BookingSystem({ now: () => now });
  system.addProperty(beachHouse());
  system.addProperty(cabin());
  system.addProperty(condo());
  return system;
}

// Helper: assert that fn throws a BookingError with a specific code.
function expectBookingError(fn, code) {
  let caught;
  try {
    fn();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(BookingError);
  expect(caught.code).toBe(code);
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

describe('parseDate', () => {
  test('parses a valid ISO date as midnight UTC', () => {
    expect(parseDate('2027-03-15').toISOString()).toBe('2027-03-15T00:00:00.000Z');
  });

  test.each([
    ['wrong format', '03/15/2027'],
    ['missing day', '2027-03'],
    ['not a string', 20270315],
    ['empty string', ''],
    ['null', null],
    ['impossible day', '2027-02-30'],
    ['impossible month', '2027-13-01'],
  ])('rejects %s', (_label, value) => {
    expectBookingError(() => parseDate(value), 'INVALID_DATE');
  });

  test('accepts Feb 29 in a leap year but not in a common year', () => {
    expect(() => parseDate('2028-02-29')).not.toThrow();
    expectBookingError(() => parseDate('2027-02-29'), 'INVALID_DATE');
  });
});

describe('calculateNights', () => {
  test('counts nights between check-in and check-out', () => {
    expect(calculateNights('2027-02-10', '2027-02-13')).toBe(3);
  });

  test('a one-night stay is 1', () => {
    expect(calculateNights('2027-02-10', '2027-02-11')).toBe(1);
  });

  test('handles month and year boundaries', () => {
    expect(calculateNights('2027-01-30', '2027-02-02')).toBe(3);
    expect(calculateNights('2027-12-30', '2028-01-02')).toBe(3);
  });

  test('handles a leap day', () => {
    expect(calculateNights('2028-02-28', '2028-03-01')).toBe(2);
  });

  test('rejects same-day check-out', () => {
    expectBookingError(() => calculateNights('2027-02-10', '2027-02-10'), 'INVALID_DATE_RANGE');
  });

  test('rejects check-out before check-in', () => {
    expectBookingError(() => calculateNights('2027-02-13', '2027-02-10'), 'INVALID_DATE_RANGE');
  });
});

describe('rangesOverlap', () => {
  const d = (s) => parseDate(s);

  test('detects partial overlap', () => {
    expect(rangesOverlap(d('2027-02-10'), d('2027-02-13'), d('2027-02-12'), d('2027-02-15'))).toBe(true);
  });

  test('detects a range fully inside another', () => {
    expect(rangesOverlap(d('2027-02-10'), d('2027-02-20'), d('2027-02-12'), d('2027-02-14'))).toBe(true);
  });

  test('back-to-back stays do not overlap (checkout day = next check-in)', () => {
    expect(rangesOverlap(d('2027-02-10'), d('2027-02-13'), d('2027-02-13'), d('2027-02-15'))).toBe(false);
  });

  test('separate ranges do not overlap', () => {
    expect(rangesOverlap(d('2027-02-01'), d('2027-02-03'), d('2027-02-10'), d('2027-02-12'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

describe('calculatePrice', () => {
  const property = beachHouse();
  const stay = { checkIn: '2027-02-10', checkOut: '2027-02-13' }; // 3 nights

  test('base price: lodging + cleaning + tax', () => {
    expect(calculatePrice(property, { ...stay, guests: 4 })).toEqual({
      nights: 3,
      lodging: 600,
      extraGuestFees: 0,
      cleaningFee: 100,
      discount: 0,
      tax: 70,
      total: 770,
    });
  });

  test('charges an extra-guest fee per night for each guest above baseGuests', () => {
    const price = calculatePrice(property, { ...stay, guests: 6 });
    expect(price.extraGuestFees).toBe(150); // 2 guests * $25 * 3 nights
    expect(price.tax).toBe(85);
    expect(price.total).toBe(935);
  });

  test('fewer guests than baseGuests does not reduce the price', () => {
    expect(calculatePrice(property, { ...stay, guests: 1 }).total).toBe(770);
  });

  test('percentage promo is applied before tax', () => {
    const price = calculatePrice(property, { ...stay, guests: 4, promoCode: 'SUMMER10' });
    expect(price.discount).toBe(70);
    expect(price.tax).toBe(63);
    expect(price.total).toBe(693);
  });

  test('fixed promo is applied before tax', () => {
    const price = calculatePrice(property, { ...stay, guests: 4, promoCode: 'WELCOME25' });
    expect(price.discount).toBe(25);
    expect(price.total).toBe(742.5);
  });

  test('promo codes are case-insensitive', () => {
    const price = calculatePrice(property, { ...stay, guests: 4, promoCode: 'summer10' });
    expect(price.discount).toBe(70);
  });

  test('an empty promo code is ignored', () => {
    expect(calculatePrice(property, { ...stay, guests: 4, promoCode: '' }).discount).toBe(0);
  });

  test('rejects an unknown promo code', () => {
    expectBookingError(
      () => calculatePrice(property, { ...stay, guests: 4, promoCode: 'FREESTAY' }),
      'INVALID_PROMO'
    );
  });

  test('a fixed discount never makes the total negative', () => {
    const cheap = { ...property, nightlyRate: 5, cleaningFee: 0 };
    const price = calculatePrice(cheap, {
      checkIn: '2027-02-10',
      checkOut: '2027-02-11',
      guests: 1,
      promoCode: 'WELCOME25',
    });
    expect(price.discount).toBe(5);
    expect(price.total).toBe(0);
  });

  test('rounds money to cents', () => {
    const odd = { ...property, nightlyRate: 99.99, taxRate: 0.0725, cleaningFee: 0 };
    const price = calculatePrice(odd, { ...stay, guests: 1 });
    expect(price.lodging).toBe(299.97);
    expect(price.tax).toBe(21.75);
    expect(price.total).toBe(321.72);
  });
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe('BookingSystem.addProperty', () => {
  let system;
  beforeEach(() => {
    system = new BookingSystem({ now: () => FIXED_NOW });
  });

  test('stores a property and applies defaults', () => {
    const stored = system.addProperty({
      id: 'X', name: 'Loft', location: 'Paris', nightlyRate: 180, maxGuests: 2,
    });
    expect(stored).toMatchObject({
      baseGuests: 2, extraGuestFee: 0, cleaningFee: 0, taxRate: 0,
    });
    expect(system.getProperty('X').name).toBe('Loft');
  });

  test.each(['id', 'name', 'location', 'nightlyRate', 'maxGuests'])(
    'rejects a property missing %s',
    (field) => {
      const property = beachHouse();
      delete property[field];
      expectBookingError(() => system.addProperty(property), 'INVALID_PROPERTY');
    }
  );

  test.each([0, -50])('rejects a nightlyRate of %p', (rate) => {
    expectBookingError(
      () => system.addProperty({ ...beachHouse(), nightlyRate: rate }),
      'INVALID_PROPERTY'
    );
  });

  test.each([0, 2.5, -1])('rejects maxGuests of %p', (maxGuests) => {
    expectBookingError(() => system.addProperty({ ...beachHouse(), maxGuests }), 'INVALID_PROPERTY');
  });

  test('rejects a duplicate property id', () => {
    system.addProperty(beachHouse());
    expectBookingError(() => system.addProperty(beachHouse()), 'DUPLICATE_PROPERTY');
  });

  test('getProperty throws for an unknown id', () => {
    expectBookingError(() => system.getProperty('nope'), 'PROPERTY_NOT_FOUND');
  });
});

// ---------------------------------------------------------------------------
// Creating bookings
// ---------------------------------------------------------------------------

describe('BookingSystem.createBooking', () => {
  let system;
  beforeEach(() => {
    system = makeSystem();
  });

  test('creates a confirmed booking with price and id', () => {
    const booking = system.createBooking(validRequest());
    expect(booking).toMatchObject({
      id: 'BK-0001',
      propertyId: 'P1',
      guestName: 'Ada Lovelace',
      guestEmail: 'ada@example.com',
      status: 'confirmed',
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(booking.price.total).toBe(770);
  });

  test('assigns unique sequential ids', () => {
    const a = system.createBooking(validRequest());
    const b = system.createBooking(validRequest({ checkIn: '2027-03-01', checkOut: '2027-03-03' }));
    expect(a.id).toBe('BK-0001');
    expect(b.id).toBe('BK-0002');
  });

  test('uses an injected id generator', () => {
    const custom = new BookingSystem({ now: () => FIXED_NOW, idGenerator: () => 'fixed-id' });
    custom.addProperty(beachHouse());
    expect(custom.createBooking(validRequest()).id).toBe('fixed-id');
  });

  test('trims the guest name and lower-cases the email', () => {
    const booking = system.createBooking(
      validRequest({ guestName: '  Ada Lovelace  ', guestEmail: 'Ada@Example.COM' })
    );
    expect(booking.guestName).toBe('Ada Lovelace');
    expect(booking.guestEmail).toBe('ada@example.com');
  });

  test('applies a promo code', () => {
    const booking = system.createBooking(validRequest({ promoCode: 'SUMMER10' }));
    expect(booking.price.total).toBe(693);
  });

  test('allows booking that starts today', () => {
    expect(() =>
      system.createBooking(validRequest({ checkIn: '2027-01-01', checkOut: '2027-01-03' }))
    ).not.toThrow();
  });

  test(`allows exactly ${MAX_NIGHTS} nights`, () => {
    expect(() =>
      system.createBooking(validRequest({ checkIn: '2027-03-01', checkOut: '2027-03-31' }))
    ).not.toThrow();
  });

  test('allows booking at exactly maxGuests', () => {
    expect(() => system.createBooking(validRequest({ guests: 6 }))).not.toThrow();
  });

  describe('validation', () => {
    test('unknown property', () => {
      expectBookingError(() => system.createBooking(validRequest({ propertyId: 'P9' })), 'PROPERTY_NOT_FOUND');
    });

    test.each([undefined, '', '   ', 42])('guestName %p is rejected', (guestName) => {
      expectBookingError(() => system.createBooking(validRequest({ guestName })), 'INVALID_GUEST');
    });

    test.each([undefined, 'ada', 'ada@', 'ada@example', 'a da@example.com'])(
      'guestEmail %p is rejected',
      (guestEmail) => {
        expectBookingError(() => system.createBooking(validRequest({ guestEmail })), 'INVALID_GUEST');
      }
    );

    test.each([0, -1, 2.5, '4', undefined])('guests %p is rejected', (guests) => {
      expectBookingError(() => system.createBooking(validRequest({ guests })), 'INVALID_GUESTS');
    });

    test('more guests than the property allows', () => {
      expectBookingError(() => system.createBooking(validRequest({ guests: 7 })), 'TOO_MANY_GUESTS');
    });

    test('check-in in the past', () => {
      expectBookingError(
        () => system.createBooking(validRequest({ checkIn: '2026-12-31', checkOut: '2027-01-02' })),
        'DATE_IN_PAST'
      );
    });

    test('check-out before check-in', () => {
      expectBookingError(
        () => system.createBooking(validRequest({ checkIn: '2027-02-13', checkOut: '2027-02-10' })),
        'INVALID_DATE_RANGE'
      );
    });

    test(`stays longer than ${MAX_NIGHTS} nights`, () => {
      expectBookingError(
        () => system.createBooking(validRequest({ checkIn: '2027-03-01', checkOut: '2027-04-01' })),
        'STAY_TOO_LONG'
      );
    });

    test('invalid promo code does not create a booking', () => {
      expectBookingError(() => system.createBooking(validRequest({ promoCode: 'BOGUS' })), 'INVALID_PROMO');
      expect(system.listBookingsForGuest('ada@example.com')).toHaveLength(0);
    });

    test('called with no arguments', () => {
      expectBookingError(() => system.createBooking(), 'PROPERTY_NOT_FOUND');
    });
  });

  describe('double-booking prevention', () => {
    beforeEach(() => {
      system.createBooking(validRequest()); // P1, Feb 10–13
    });

    test.each([
      ['identical dates', '2027-02-10', '2027-02-13'],
      ['overlaps the start', '2027-02-08', '2027-02-11'],
      ['overlaps the end', '2027-02-12', '2027-02-15'],
      ['inside the existing stay', '2027-02-11', '2027-02-12'],
      ['surrounds the existing stay', '2027-02-05', '2027-02-20'],
    ])('rejects a stay that %s', (_label, checkIn, checkOut) => {
      expectBookingError(
        () => system.createBooking(validRequest({ guestEmail: 'bob@example.com', checkIn, checkOut })),
        'NOT_AVAILABLE'
      );
    });

    test('allows check-in on the previous guest\'s check-out day', () => {
      expect(() =>
        system.createBooking(validRequest({ checkIn: '2027-02-13', checkOut: '2027-02-15' }))
      ).not.toThrow();
    });

    test('allows check-out on the next guest\'s check-in day', () => {
      expect(() =>
        system.createBooking(validRequest({ checkIn: '2027-02-07', checkOut: '2027-02-10' }))
      ).not.toThrow();
    });

    test('the same dates at a different property are fine', () => {
      expect(() => system.createBooking(validRequest({ propertyId: 'P2' }))).not.toThrow();
    });

    test('dates free up again after the booking is cancelled', () => {
      system.cancelBooking('BK-0001');
      expect(() => system.createBooking(validRequest())).not.toThrow();
    });
  });

  test('returned booking is a copy: mutating it does not change stored data', () => {
    const booking = system.createBooking(validRequest());
    booking.status = 'hacked';
    booking.price.total = 0;
    const stored = system.getBooking(booking.id);
    expect(stored.status).toBe('confirmed');
    expect(stored.price.total).toBe(770);
  });
});

// ---------------------------------------------------------------------------
// Availability and search
// ---------------------------------------------------------------------------

describe('BookingSystem.isAvailable', () => {
  let system;
  beforeEach(() => {
    system = makeSystem();
    system.createBooking(validRequest());
  });

  test('false for booked dates, true for free dates', () => {
    expect(system.isAvailable('P1', '2027-02-11', '2027-02-12')).toBe(false);
    expect(system.isAvailable('P1', '2027-02-20', '2027-02-22')).toBe(true);
  });

  test('throws for an unknown property', () => {
    expectBookingError(() => system.isAvailable('P9', '2027-02-20', '2027-02-22'), 'PROPERTY_NOT_FOUND');
  });

  test('throws for an invalid date range', () => {
    expectBookingError(() => system.isAvailable('P1', '2027-02-22', '2027-02-20'), 'INVALID_DATE_RANGE');
  });
});

describe('BookingSystem.search', () => {
  let system;
  const dates = { checkIn: '2027-02-10', checkOut: '2027-02-13' };

  beforeEach(() => {
    system = makeSystem();
  });

  test('returns all available properties sorted by total price (cheapest first)', () => {
    const results = system.search({ ...dates, guests: 2 });
    expect(results.map((r) => r.propertyId)).toEqual(['P3', 'P2', 'P1']);
    const totals = results.map((r) => r.price.total);
    expect(totals).toEqual([...totals].sort((a, b) => a - b));
  });

  test('filters by location, case-insensitively', () => {
    const results = system.search({ ...dates, location: 'maui' });
    expect(results.map((r) => r.propertyId).sort()).toEqual(['P1', 'P3']);
  });

  test('excludes properties that cannot fit the party', () => {
    const results = system.search({ ...dates, guests: 5 });
    expect(results.map((r) => r.propertyId)).toEqual(['P1']);
  });

  test('excludes properties already booked for those dates', () => {
    system.createBooking(validRequest({ propertyId: 'P3', guests: 2 }));
    const results = system.search({ ...dates, location: 'Maui' });
    expect(results.map((r) => r.propertyId)).toEqual(['P1']);
  });

  test('filters by maximum total price', () => {
    const results = system.search({ ...dates, maxPrice: 600 });
    results.forEach((r) => expect(r.price.total).toBeLessThanOrEqual(600));
    expect(results.map((r) => r.propertyId)).toEqual(['P3', 'P2']);
  });

  test('returns an empty list when nothing matches', () => {
    expect(system.search({ ...dates, location: 'Tokyo' })).toEqual([]);
  });

  test('rejects an invalid date range', () => {
    expectBookingError(
      () => system.search({ checkIn: '2027-02-13', checkOut: '2027-02-10' }),
      'INVALID_DATE_RANGE'
    );
  });
});

// ---------------------------------------------------------------------------
// Looking up bookings
// ---------------------------------------------------------------------------

describe('booking lookup', () => {
  let system;
  beforeEach(() => {
    system = makeSystem();
  });

  test('getBooking throws for an unknown id', () => {
    expectBookingError(() => system.getBooking('BK-9999'), 'BOOKING_NOT_FOUND');
  });

  test('listBookingsForGuest returns only that guest\'s bookings, sorted by check-in', () => {
    system.createBooking(validRequest({ checkIn: '2027-05-01', checkOut: '2027-05-03' }));
    system.createBooking(validRequest({ checkIn: '2027-03-01', checkOut: '2027-03-03' }));
    system.createBooking(validRequest({ guestEmail: 'bob@example.com', propertyId: 'P2' }));

    const ada = system.listBookingsForGuest('ADA@example.com');
    expect(ada.map((b) => b.checkIn)).toEqual(['2027-03-01', '2027-05-01']);
  });

  test('listBookingsForGuest returns an empty list for an unknown guest', () => {
    expect(system.listBookingsForGuest('nobody@example.com')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Cancellation and refunds
// ---------------------------------------------------------------------------

describe('cancellation and refunds', () => {
  // Booking for P1 Feb 10–13: total $770, of which $100 is the cleaning fee.
  // We move the clock to control how many days remain before check-in.
  function bookThenCancelOn(cancelDate) {
    let now = FIXED_NOW;
    const system = new BookingSystem({ now: () => now });
    system.addProperty(beachHouse());
    const booking = system.createBooking(validRequest());
    now = new Date(`${cancelDate}T12:00:00Z`);
    return { system, booking, result: system.cancelBooking(booking.id) };
  }

  test.each([
    ['30 days before', 770, '2027-01-11'],
    ['exactly 14 days before (full refund)', 770, '2027-01-27'],
    ['13 days before (50% + cleaning)', 435, '2027-01-28'],
    ['exactly 7 days before (50% + cleaning)', 435, '2027-02-03'],
    ['6 days before (cleaning fee only)', 100, '2027-02-04'],
    ['1 day before (cleaning fee only)', 100, '2027-02-09'],
    ['on check-in day (nothing)', 0, '2027-02-10'],
    ['mid-stay (nothing)', 0, '2027-02-11'],
  ])('cancelling %s refunds $%d', (_label, expected, cancelDate) => {
    const { result } = bookThenCancelOn(cancelDate);
    expect(result.refund).toBe(expected);
  });

  test('cancelling updates the booking status and records refund and time', () => {
    const { system, booking } = bookThenCancelOn('2027-01-11');
    expect(system.getBooking(booking.id)).toMatchObject({
      status: 'cancelled',
      refund: 770,
      cancelledAt: '2027-01-11T12:00:00.000Z',
    });
  });

  test('refund never exceeds what was paid, even with a promo', () => {
    let now = FIXED_NOW;
    const system = new BookingSystem({ now: () => now });
    system.addProperty(beachHouse());
    const booking = system.createBooking(validRequest({ promoCode: 'SUMMER10' }));
    expect(system.cancelBooking(booking.id).refund).toBeLessThanOrEqual(booking.price.total);
  });

  test('cannot cancel the same booking twice', () => {
    const { system, booking } = bookThenCancelOn('2027-01-11');
    expectBookingError(() => system.cancelBooking(booking.id), 'ALREADY_CANCELLED');
  });

  test('cannot cancel an unknown booking', () => {
    const system = makeSystem();
    expectBookingError(() => system.cancelBooking('BK-9999'), 'BOOKING_NOT_FOUND');
    expectBookingError(() => system.calculateRefund('BK-9999'), 'BOOKING_NOT_FOUND');
  });

  test('calculateRefund previews the refund without cancelling', () => {
    const system = makeSystem();
    const booking = system.createBooking(validRequest());
    expect(system.calculateRefund(booking.id)).toBe(770);
    expect(system.getBooking(booking.id).status).toBe('confirmed');
  });
});

// ---------------------------------------------------------------------------
// End-to-end flow
// ---------------------------------------------------------------------------

describe('end-to-end: search → book → cancel → rebook', () => {
  test('a guest finds a place, books it, another guest is blocked, then gets it after cancellation', () => {
    const system = makeSystem();
    const dates = { checkIn: '2027-02-10', checkOut: '2027-02-13' };

    const [cheapest] = system.search({ ...dates, location: 'Maui', guests: 2 });
    expect(cheapest.propertyId).toBe('P3');

    const first = system.createBooking(validRequest({ propertyId: cheapest.propertyId, guests: 2 }));
    expect(first.price.total).toBe(cheapest.price.total);

    expectBookingError(
      () => system.createBooking(validRequest({ propertyId: 'P3', guestEmail: 'bob@example.com', guests: 2 })),
      'NOT_AVAILABLE'
    );
    expect(system.search({ ...dates, location: 'Maui', guests: 2 }).map((r) => r.propertyId)).toEqual(['P1']);

    system.cancelBooking(first.id);

    const second = system.createBooking(
      validRequest({ propertyId: 'P3', guestEmail: 'bob@example.com', guestName: 'Bob', guests: 2 })
    );
    expect(second.status).toBe('confirmed');
    expect(system.listBookingsForGuest('bob@example.com')).toHaveLength(1);
  });
});
