'use strict';

/**
 * A small in-memory vacation rental booking system.
 *
 * Business rules:
 *  - Dates are ISO strings (YYYY-MM-DD). Check-out must be after check-in.
 *  - Stays are 1 to 30 nights. Bookings can't start in the past.
 *  - Guests must be between 1 and the property's maxGuests.
 *  - Two confirmed bookings for the same property may not overlap
 *    (a check-out day can be the next guest's check-in day).
 *  - Price = nightly rate * nights
 *            + extra-guest fee per night for each guest above baseGuests
 *            + cleaning fee
 *            - promo discount (applied to the subtotal before tax)
 *            + tax on the discounted subtotal.
 *    All money values are rounded to cents.
 *  - Cancellation refunds: 14+ days before check-in = 100%,
 *    7-13 days = 50%, under 7 days = 0%. Cleaning fee is always refunded
 *    unless the stay has already started.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_NIGHTS = 30;

const PROMO_CODES = {
  SUMMER10: { type: 'percent', value: 10 },
  WELCOME25: { type: 'fixed', value: 25 },
};

class BookingError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BookingError';
    this.code = code;
  }
}

function parseDate(value, field = 'date') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BookingError('INVALID_DATE', `${field} must be in YYYY-MM-DD format`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  // Reject impossible dates like 2026-02-30 (JS would roll them over).
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BookingError('INVALID_DATE', `${field} is not a real calendar date`);
  }
  return date;
}

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function calculateNights(checkIn, checkOut) {
  const start = parseDate(checkIn, 'checkIn');
  const end = parseDate(checkOut, 'checkOut');
  const nights = Math.round((end - start) / MS_PER_DAY);
  if (nights <= 0) {
    throw new BookingError('INVALID_DATE_RANGE', 'checkOut must be after checkIn');
  }
  return nights;
}

function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  // Half-open ranges [start, end): checkout day is free for the next guest.
  return aStart < bEnd && bStart < aEnd;
}

function calculatePrice(property, { checkIn, checkOut, guests, promoCode } = {}) {
  const nights = calculateNights(checkIn, checkOut);
  const extraGuests = Math.max(0, guests - property.baseGuests);
  const lodging = property.nightlyRate * nights;
  const extraGuestFees = extraGuests * property.extraGuestFee * nights;
  const cleaningFee = property.cleaningFee;
  const subtotal = lodging + extraGuestFees + cleaningFee;

  let discount = 0;
  if (promoCode !== undefined && promoCode !== null && promoCode !== '') {
    const promo = PROMO_CODES[String(promoCode).toUpperCase()];
    if (!promo) {
      throw new BookingError('INVALID_PROMO', `Unknown promo code: ${promoCode}`);
    }
    discount = promo.type === 'percent' ? (subtotal * promo.value) / 100 : promo.value;
    discount = Math.min(discount, subtotal); // never go below zero
  }

  const taxable = subtotal - discount;
  const tax = taxable * property.taxRate;

  return {
    nights,
    lodging: roundMoney(lodging),
    extraGuestFees: roundMoney(extraGuestFees),
    cleaningFee: roundMoney(cleaningFee),
    discount: roundMoney(discount),
    tax: roundMoney(tax),
    total: roundMoney(taxable + tax),
  };
}

class BookingSystem {
  /**
   * @param {object} [options]
   * @param {() => Date} [options.now] clock, injectable for tests
   * @param {() => string} [options.idGenerator]
   */
  constructor({ now = () => new Date(), idGenerator } = {}) {
    this.now = now;
    this.properties = new Map();
    this.bookings = new Map();
    let counter = 0;
    this.nextId = idGenerator || (() => `BK-${String(++counter).padStart(4, '0')}`);
  }

  today() {
    return parseDate(this.now().toISOString().slice(0, 10));
  }

  addProperty(property) {
    const required = ['id', 'name', 'location', 'nightlyRate', 'maxGuests'];
    for (const field of required) {
      if (property[field] === undefined || property[field] === null || property[field] === '') {
        throw new BookingError('INVALID_PROPERTY', `Property ${field} is required`);
      }
    }
    if (this.properties.has(property.id)) {
      throw new BookingError('DUPLICATE_PROPERTY', `Property ${property.id} already exists`);
    }
    if (!(property.nightlyRate > 0)) {
      throw new BookingError('INVALID_PROPERTY', 'nightlyRate must be positive');
    }
    if (!Number.isInteger(property.maxGuests) || property.maxGuests < 1) {
      throw new BookingError('INVALID_PROPERTY', 'maxGuests must be a positive integer');
    }
    const stored = {
      baseGuests: property.maxGuests,
      extraGuestFee: 0,
      cleaningFee: 0,
      taxRate: 0,
      ...property,
    };
    this.properties.set(stored.id, stored);
    return { ...stored };
  }

  getProperty(id) {
    const property = this.properties.get(id);
    if (!property) {
      throw new BookingError('PROPERTY_NOT_FOUND', `Property ${id} not found`);
    }
    return property;
  }

  isAvailable(propertyId, checkIn, checkOut) {
    this.getProperty(propertyId);
    calculateNights(checkIn, checkOut);
    const start = parseDate(checkIn);
    const end = parseDate(checkOut);
    for (const booking of this.bookings.values()) {
      if (booking.propertyId !== propertyId || booking.status !== 'confirmed') continue;
      if (rangesOverlap(start, end, parseDate(booking.checkIn), parseDate(booking.checkOut))) {
        return false;
      }
    }
    return true;
  }

  search({ location, checkIn, checkOut, guests = 1, maxPrice } = {}) {
    const results = [];
    for (const property of this.properties.values()) {
      if (location && property.location.toLowerCase() !== location.toLowerCase()) continue;
      if (guests > property.maxGuests) continue;
      if (!this.isAvailable(property.id, checkIn, checkOut)) continue;
      const price = calculatePrice(property, { checkIn, checkOut, guests });
      if (maxPrice !== undefined && price.total > maxPrice) continue;
      results.push({ propertyId: property.id, name: property.name, price });
    }
    return results.sort((a, b) => a.price.total - b.price.total);
  }

  createBooking({ propertyId, guestName, guestEmail, checkIn, checkOut, guests, promoCode } = {}) {
    const property = this.getProperty(propertyId);

    if (!guestName || typeof guestName !== 'string' || !guestName.trim()) {
      throw new BookingError('INVALID_GUEST', 'guestName is required');
    }
    if (typeof guestEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
      throw new BookingError('INVALID_GUEST', 'A valid guestEmail is required');
    }
    if (!Number.isInteger(guests) || guests < 1) {
      throw new BookingError('INVALID_GUESTS', 'guests must be a positive integer');
    }
    if (guests > property.maxGuests) {
      throw new BookingError('TOO_MANY_GUESTS', `This property allows at most ${property.maxGuests} guests`);
    }

    const nights = calculateNights(checkIn, checkOut);
    if (nights > MAX_NIGHTS) {
      throw new BookingError('STAY_TOO_LONG', `Stays are limited to ${MAX_NIGHTS} nights`);
    }
    if (parseDate(checkIn) < this.today()) {
      throw new BookingError('DATE_IN_PAST', 'checkIn cannot be in the past');
    }
    if (!this.isAvailable(propertyId, checkIn, checkOut)) {
      throw new BookingError('NOT_AVAILABLE', 'Property is not available for those dates');
    }

    const price = calculatePrice(property, { checkIn, checkOut, guests, promoCode });
    const booking = {
      id: this.nextId(),
      propertyId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.toLowerCase(),
      checkIn,
      checkOut,
      guests,
      price,
      status: 'confirmed',
      createdAt: this.now().toISOString(),
    };
    this.bookings.set(booking.id, booking);
    return { ...booking, price: { ...price } };
  }

  getBooking(id) {
    const booking = this.bookings.get(id);
    if (!booking) {
      throw new BookingError('BOOKING_NOT_FOUND', `Booking ${id} not found`);
    }
    return { ...booking, price: { ...booking.price } };
  }

  listBookingsForGuest(email) {
    const normalized = String(email).toLowerCase();
    return [...this.bookings.values()]
      .filter((b) => b.guestEmail === normalized)
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
      .map((b) => ({ ...b, price: { ...b.price } }));
  }

  calculateRefund(bookingId) {
    const booking = this.bookings.get(bookingId);
    if (!booking) {
      throw new BookingError('BOOKING_NOT_FOUND', `Booking ${bookingId} not found`);
    }
    const daysUntil = Math.round((parseDate(booking.checkIn) - this.today()) / MS_PER_DAY);
    if (daysUntil <= 0) return 0; // stay already started or is today

    const { total, cleaningFee } = booking.price;
    let rate;
    if (daysUntil >= 14) rate = 1;
    else if (daysUntil >= 7) rate = 0.5;
    else rate = 0;

    const refundable = total - cleaningFee;
    return roundMoney(Math.min(total, refundable * rate + cleaningFee));
  }

  cancelBooking(bookingId) {
    const booking = this.bookings.get(bookingId);
    if (!booking) {
      throw new BookingError('BOOKING_NOT_FOUND', `Booking ${bookingId} not found`);
    }
    if (booking.status === 'cancelled') {
      throw new BookingError('ALREADY_CANCELLED', 'Booking is already cancelled');
    }
    const refund = this.calculateRefund(bookingId);
    booking.status = 'cancelled';
    booking.refund = refund;
    booking.cancelledAt = this.now().toISOString();
    return { bookingId, refund, status: booking.status };
  }
}

module.exports = {
  BookingSystem,
  BookingError,
  calculateNights,
  calculatePrice,
  rangesOverlap,
  parseDate,
  PROMO_CODES,
  MAX_NIGHTS,
};
