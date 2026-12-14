# Step 2: General Prompt and Complete Response

- **LLM used:** Claude (Anthropic)
- **Date:** December 13, 2026
- **Context given:** None. Only the prompt below was sent. No requirements were included.

## Prompt

```text
Create tests for a vacation booking application.
```

## Complete Response (saved unedited)

The response had two parts: a chat answer (below) and a project zip with code.

### Chat answer

---

I'll check whether your vacation booking app is in a folder on your computer, so the tests fit your real code.
All 108 tests pass. One fix: the refund test names print the date where the dollar amount should be, so I'll correct them.
I wrote 108 Jest tests for a vacation booking app, and all of them pass. You left the app out on purpose, so I also wrote a small booking module (`src/bookingSystem.js`) for the tests to run against. I used JavaScript and Jest because you didn't name a language, and most of your other repos use Node.
The tests cover these areas:

* Dates: wrong formats, dates that don't exist (like Feb 30), leap years, and stays that cross a month or year.
* Pricing: the nightly rate, extra-guest fees, cleaning fee and tax. Also both kinds of promo code (percent off and a fixed amount off), rounding to the cent, and making sure the total never goes below zero.
* Booking checks: missing or invalid name, email or guest count; too many guests; check-in dates in the past; and the 30-night limit.
* Double-booking: five different ways two stays can overlap are rejected. A new guest can still check in on the day the last guest checks out, and cancelling a booking frees its dates.
* Search: filtering by location, number of guests, availability and maximum price, with results sorted cheapest first.
* Cancellations: refunds are checked right at the 14-day and 7-day cutoffs, on the check-in day, and partway through a stay. Cancelling twice or cancelling a booking that doesn't exist is rejected.
* A full run-through: search, book, get blocked from the same dates, cancel, then book again.

The tests always pretend today is January 1, 2027, so they give the same results whenever you run them.
`vacation-booking-tests.zip` has the whole project with a README. To run it, unzip it, then run `npm install` and `npm test`. `bookingSystem.test.js` is also attached on its own if you only need the tests. If your assignment uses a different framework, like pytest or Vitest, I can convert them.

---

### Code it produced

The project zip is saved unchanged in [general-prompt-code/](general-prompt-code/):

- [general-prompt-code/README.md](general-prompt-code/README.md): its own summary of the 108 tests
- [general-prompt-code/src/bookingSystem.js](general-prompt-code/src/bookingSystem.js): a booking system the LLM **wrote itself** for the tests to run against (not the North Vacation Booking app)
- [general-prompt-code/tests/bookingSystem.test.js](general-prompt-code/tests/bookingSystem.test.js): the 108 Jest tests

I ran it myself (`npm install`, then `npm test`) to confirm the claim:

```text
Test Suites: 1 passed, 1 total
Tests:       108 passed, 108 total
```

The business rules it invented are written at the top of `src/bookingSystem.js`, and the test data is at the top of the test file. The ones that matter most for this review:

| Rule in the generated code | Our requirement |
| -------------------------- | --------------- |
| Stays are 1 to **30** nights (`MAX_NIGHTS = 30`) | 1 to **31** nights (R1) |
| Guests from 1 up to each property's own `maxGuests` (6, 4 and 2 in the test data) | 1 to **12** guests (R2) |
| Nightly rate differs by property ($200, $150, $120) | $200 per night (R3) |
| Cleaning fee differs by property ($100, $50, $40) | $50 one-time cleaning fee (R4) |
| Extra-guest fee only above `baseGuests` = **4** | $25 per night for each guest over **five** (R5) |
| Tax of 8% or 10% added to the total | No tax |
| Promo codes `SUMMER10` and `WELCOME25` | No promo codes |
| Guest name and email required | Not in the requirements |
| Check-in in the past is rejected | Not in the requirements |
| Search, sorting by price, cancellations with 100% / 50% / 0% refunds at 14 and 7 days | Not in the requirements |
| Check-out must be after check-in; checkout day is free for the next guest | Matches R6 and R7 |
| Overlapping bookings are rejected | Matches R8 (but with an error code it chose itself) |
