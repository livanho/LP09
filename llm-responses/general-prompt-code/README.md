# Vacation Booking – Test Suite

A small in-memory vacation rental booking system (`src/bookingSystem.js`) and a Jest test suite (`tests/bookingSystem.test.js`).

## Run

    npm install
    npm test              # run all tests
    npm run test:coverage # with coverage report

## What is tested (108 tests)

| Area | Examples |
|---|---|
| Date handling | invalid formats, impossible dates (Feb 30), leap years, month/year boundaries |
| Pricing | nightly rate, extra-guest fees, cleaning fee, tax, % and fixed promo codes, rounding to cents, no negative totals |
| Properties | required fields, invalid rates/capacity, duplicate ids |
| Booking | happy path, sequential ids, input normalisation, guest/email/guest-count validation, past dates, 30-night limit |
| Double-booking | identical, partial, nested and surrounding overlaps; back-to-back stays allowed; dates freed on cancel |
| Search | location filter, capacity, availability, max price, sort by price |
| Cancellation | refund tiers at 14 / 7 / 0 day boundaries, already-cancelled, unknown ids |
| End-to-end | search, book, conflict, cancel, rebook |

The clock is injected (`new BookingSystem({ now })`) so tests are deterministic regardless of the date they are run.
