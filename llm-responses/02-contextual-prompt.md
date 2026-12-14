# Step 3: Contextual Prompt

- **LLM used:** Claude (Anthropic)
- **Date:** December 13, 2026
- The complete response is saved in [03-contextual-prompt-response.md](03-contextual-prompt-response.md).

## How the prompt covers the required parts

| Required part | Where it is in the prompt |
| ------------- | ------------------------- |
| Role | "Act as a software test analyst..." |
| Clear testing task | "Design test ideas for the booking (reservation) feature..." |
| North Vacation Booking requirements | The numbered list R1 to R10, copied word for word |
| Techniques and risks | Equivalence partitioning, boundary value analysis, decision table, pricing risk, date-counting risk, availability overlap risk |
| Number of test ideas | Exactly 12 |
| Information for each idea | ID, technique, requirement, preconditions, inputs, expected result, price calculation |
| No invented requirements | "Do not invent requirements..." plus a separate "Questions and assumptions" section |
| Mindset | "I will review, correct, and decide which tests to use." |
| Technique | Exact table columns and rules for expected results |
| Context | Full requirement list and what the product is |

## Prompt

```text
Act as a software test analyst who is helping me design tests. I am the tester,
and I will review, correct, and decide which of your test ideas to use, so your
job is to give me clear, checkable suggestions, not final decisions.

Product: North Vacation Booking, a web application where a user books a stay at a
vacation rental by choosing a check-in date, a checkout date, and a number of
guests.

Task: Design test ideas for the booking (reservation) feature only, based ONLY on
these requirements:

R1. A reservation must be between 1 and 31 nights.
R2. A reservation must include between 1 and 12 guests.
R3. The price is $200 per night.
R4. Each valid reservation includes a one-time $50 cleaning fee.
R5. Each guest over five costs an additional $25 per night.
R6. The check-in date must occur before the checkout date.
R7. The checkout date is not counted as a reserved night.
R8. All requested nights must be available.
R9. Invalid booking information produces an error.
R10. Unavailable dates produce an unavailable error.

Techniques and risks to consider:
- Equivalence partitioning and boundary value analysis for nights (R1) and
  guests (R2), including the values just inside and just outside each limit.
- Decision-table thinking for the price (R3, R4, R5), especially the change
  from 5 to 6 guests.
- Date-counting risks: off-by-one errors when counting nights (R6, R7).
- Availability risks: a stay where only some of the requested nights are
  already booked (R8, R10).

Output:
- Give exactly 12 test ideas in one Markdown table with these columns:
  ID | Technique | Requirement(s) | Preconditions | Inputs | Expected Result
- Use concrete dates (in 2027) and concrete guest counts. No placeholders such
  as "a valid date".
- For every valid booking, show the full price calculation in the Expected
  Result, for example: nights x $200 + extra guests x $25 x nights + $50 = total.
- For every invalid booking, say which kind of error is expected (the
  invalid booking error from R9 or the unavailable error from R10) and that no
  reservation is created.

Rules:
- Do not invent requirements. Do not add features that are not listed above
  (for example taxes, discounts, payment, cancellation, login, or exact error
  message text).
- If a requirement is unclear, or you have to make an assumption to write a
  test, do not hide it. List it under a separate heading called
  "Questions and assumptions" after the table.
```
