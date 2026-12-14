# Learning Practice: Enhancing Testing with Large Language Models

## Topics

- Large language models in software testing
- Human and AI collaboration
- Prompt context and specificity
- AI-assisted test design
- Evaluating AI-generated test ideas
- Hallucinations and unsupported assumptions

## Learning Objectives

- Identify ways an LLM can assist with software testing.
- Compare the results of vague and detailed prompts.
- Provide relevant requirements and context in a prompt.
- Evaluate AI-generated tests for accuracy and usefulness.
- Identify missing requirements, vague results, and unsupported assumptions.
- Use human judgment to improve AI-generated test ideas.

## The Product

You will use an LLM to help design tests for North Vacation Booking.

The application has the following requirements:

- A reservation must be between 1 and 31 nights.
- A reservation must include between 1 and 12 guests.
- The price is $200 per night.
- Each valid reservation includes a one-time $50 cleaning fee.
- Each guest over five costs an additional $25 per night.
- The check-in date must occur before the checkout date.
- The checkout date is not counted as a reserved night.
- All requested nights must be available.
- Invalid booking information produces an error.
- Unavailable dates produce an unavailable error.

You are responsible for reviewing and verifying everything produced by the LLM.

## Step 1: Create Your Own Test Ideas

Before using an LLM, create at least **five test ideas** from the requirements.

Include:

- The requirement being tested
- The input or action
- The expected result

<details>
<summary>Test idea table</summary>

| Requirement | Input or Action | Expected Result |
| ----------- | --------------- | --------------- |
| R1: 1 to 31 nights (lower boundary) | Check-in 2027-06-01, checkout 2027-06-02, 2 guests | Booking is accepted for 1 night. Total = 1 × $200 + $50 = **$250** |
| R1: 1 to 31 nights (just above the upper boundary) | Check-in 2027-06-01, checkout 2027-07-03 (32 nights), 2 guests | Invalid booking error. No reservation is created |
| R2: 1 to 12 guests (just above the upper boundary) | Check-in 2027-06-10, checkout 2027-06-12, 13 guests | Invalid booking error. No reservation is created |
| R2 and R9: missing guest count | Check-in 2027-06-10, checkout 2027-06-12, guest field left empty, then 0 guests | Invalid booking error both times. No reservation is created |
| R5: first extra guest | Check-in 2027-06-10, checkout 2027-06-12, 6 guests | Booking is accepted. Total = 2 × $200 + 1 × $25 × 2 + $50 = **$500** |
| R6: check-in before checkout | Check-in 2027-06-12, checkout 2027-06-10, 2 guests | Invalid booking error. No reservation is created |
| R7: night counting across February in a leap year | Check-in 2028-02-27, checkout 2028-03-01, 1 guest | Booking is accepted for 3 nights (Feb 27, 28, 29). Total = 3 × $200 + $50 = **$650** |
| R8 and R10: one requested night is already booked | Night of 2027-06-15 is already reserved. Request check-in 2027-06-14, checkout 2027-06-17, 2 guests | Unavailable error. No reservation is created and the existing reservation is unchanged |
| R1, R2, R4, R5: largest possible booking | Check-in 2027-07-01, checkout 2027-08-01 (31 nights), 12 guests | Booking is accepted. Total = 31 × $200 + 7 × $25 × 31 + $50 = $6,200 + $5,425 + $50 = **$11,675** (cleaning fee charged once, not per night) |

</details>

## Step 2: Use a General Prompt

Give an LLM the following prompt:

```text
Create tests for a vacation booking application.
```

Save the complete response.

**Saved prompt and complete response:** [llm-responses/01-general-prompt-response.md](llm-responses/01-general-prompt-response.md)

Review the response and identify:

- Test ideas that are useful
- Test ideas that are too vague
- Ideas that are not supported by the requirements
- Important requirements the response missed
- Expected results that are unclear or incomplete

<details>
<summary>Response evaluation table</summary>

| AI-Generated Idea | Useful, Vague, Unsupported, or Incorrect | Explanation |
| ----------------- | ---------------------------------------- | ----------- |
| Wrote its own booking module (`src/bookingSystem.js`) and 108 Jest tests against it, "all of them pass" | Incorrect | The tests check a system the LLM invented, not North Vacation Booking. Passing them proves nothing about our app. It even guessed the language ("most of your other repos use Node"), while our app is React + TypeScript. I ran `npm test` myself: 108 of 108 pass, but only because the code and the tests share the same invented rules. |
| Rejects check-out on the same day as check-in and check-out before check-in | Useful | Matches R6 and R9. Good boundary: same-day check-out is 0 nights. |
| Counts nights across month ends, year ends and a leap day | Useful | Supports R7 (counting nights correctly). These catch date-math errors. |
| Rejects wrong date formats and dates that don't exist (Feb 30) | Useful | Supports R9 (invalid booking information produces an error), even though the requirements do not list these cases. |
| Rejects five kinds of overlapping stays | Useful | Supports R8. Partial and nested overlaps are exactly the risk for "all requested nights must be available". It uses its own error code (`NOT_AVAILABLE`), so it does not prove the R10 "unavailable error" is shown to the user. |
| A new guest can check in on the previous guest's check-out day | Useful | Matches R7 and R8: the checkout date is not a reserved night. |
| Guest count 0, -1, 2.5 and missing are rejected | Useful | Supports R2 and R9 (below the minimum of 1, and not a whole number). |
| "The 30-night limit": 30 nights allowed, 2027-03-01 to 2027-04-01 rejected as too long | Incorrect | Our limit is **31** nights (R1). Its "too long" test uses exactly 31 nights, which our app must **accept**. Used as-is, this test would report a correct app as broken. |
| "Too many guests": limit is each property's `maxGuests` (6, 4 or 2); 7 guests rejected | Incorrect | Our limit is **12** guests for every booking (R2). 7 guests is a valid booking for us. It never tests 12 or 13. |
| Nightly rate pricing ($200, $150 or $120 depending on the property) | Incorrect | Our price is always **$200** per night (R3). |
| Extra-guest fee for each guest above 4 (`baseGuests: 4`) | Incorrect | Our fee starts with the **sixth** guest (each guest over five, R5). The idea of charging per guest per night is right; the starting point is wrong. |
| Cleaning fee ($100, $50 or $40 depending on the property) | Incorrect | Ours is a one-time **$50** for every valid reservation (R4). It does charge it once per booking, which is the right idea. |
| Tax of 8% or 10% | Unsupported | No tax in our requirements. Because of tax and the $100 cleaning fee, its 3-night, 4-guest total is **$770**; ours would be 3 × $200 + $50 = **$650**. |
| Promo codes (percent and fixed), rounding to cents, total never below zero | Unsupported | Promo codes and discounts are not in the requirements. |
| Guest name and email are required and checked | Unsupported | The requirements do not mention name or email. |
| Check-in dates in the past are rejected | Unsupported | Reasonable in real life, but no requirement says so. It should be a question for the product owner, not a test. |
| Search by location, guests, availability and maximum price, sorted cheapest first | Unsupported | Search is not in the booking requirements. |
| Cancellations with 100% / 50% / 0% refunds at the 14-day and 7-day cutoffs, and dates freed after cancelling | Unsupported | The cancellation and refund policy is completely invented. |
| End-to-end run: search, book, blocked, cancel, rebook | Vague | The "blocked from the same dates" part supports R8, but the flow depends on search and cancellation, which we don't have. |
| Expected results are error codes it made up (`STAY_TOO_LONG`, `TOO_MANY_GUESTS`, `DATE_IN_PAST`...) | Vague | Our requirements only say "an error" (R9) and "an unavailable error" (R10). The codes are not something a tester can check in our app. |

**Important requirements the response missed:**

- R1: 31 nights is the real maximum. It used 30, so 31 nights is treated as invalid.
- R2: 1 to 12 guests. 12 (valid) and 13 (invalid) are never tested.
- R3: $200 per night for every booking.
- R4: the $50 cleaning fee. It used $100, $50 or $40.
- R5: the extra charge starts at the sixth guest. It started at the fifth, and the 5-guest vs 6-guest change is never tested.
- R10: no test checks that an *unavailable* error is different from an *invalid booking* error.

**Expected results that are unclear or incomplete:** Every price expectation uses its own rates, cleaning fees and tax, so none of the dollar totals (for example $770) can be used for our app. Errors are checked only by invented error codes, not by what the user sees. The chat answer itself only lists areas ("Pricing", "Booking checks") without any inputs or expected results; you have to read 600+ lines of test code to find them.

</details>

## Step 3: Create a Contextual Prompt

Write a new prompt that gives the LLM enough information to produce more useful test ideas.

Your prompt must include:

- The role you want the LLM to perform
- A clear testing task
- The North Vacation Booking requirements
- The testing techniques or risks it should consider
- The number of test ideas you want
- The information each test idea should contain
- A direction not to invent unsupported requirements

Your prompt should clearly demonstrate:

- **Mindset:** You remain responsible for the testing decisions.
- **Technique:** Your instructions clearly describe the requested task and output.
- **Context:** You provide the application requirements needed to complete the task.

Save your prompt and the complete response.

**My contextual prompt:** [llm-responses/02-contextual-prompt.md](llm-responses/02-contextual-prompt.md)

**Complete response:** [llm-responses/03-contextual-prompt-response.md](llm-responses/03-contextual-prompt-response.md)

The prompt (also saved in full in the file above):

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

How the prompt shows each part:

- **Mindset:** The first paragraph says I am the tester and I make the final decisions. The LLM only gives suggestions.
- **Technique:** The task, the techniques to use, the exact table columns, the number of ideas (12), and the rules for expected results are all spelled out.
- **Context:** All ten requirements are copied in, numbered R1 to R10, so the LLM can reference them.

## Step 4: Evaluate the Contextual Response

Review the response generated from your contextual prompt.

For each test idea, decide whether to:

- Accept it
- Revise it
- Reject it

Explain your decision.

Check whether:

- The inputs follow the requirements.
- The expected results are specific.
- Pricing calculations are correct.
- Boundary values are correct.
- The test can actually be performed.
- The LLM introduced unsupported assumptions.
- Any requirements are still missing from the tests.

<details>
<summary>AI response review table</summary>

| AI-Generated Idea | Accept, Revise, or Reject | Reason | Required Correction |
| ----------------- | ------------------------- | ------ | ------------------- |
| T01: Check-in = checkout (2027-03-10), 0 nights, 2 guests | Accept | Tests the value just below 1 night (R1) and breaks R6 too. Both lead to the same invalid booking error, which the LLM pointed out itself. | None |
| T02: 1 night (2027-03-10 to 03-11), 2 guests, $250 | Accept | Correct minimum stay. I recalculated: 1 × $200 + $50 = $250. It also names the one reserved night (03-10), which checks R7. | None |
| T03: 31 nights (2027-01-01 to 02-01), 2 guests, $6,250 | Accept | January has 31 days, so checkout on Feb 1 is exactly 31 nights. 31 × $200 + $50 = $6,250. | None |
| T04: 32 nights (2027-01-01 to 02-02) | Accept | Correct value just above the limit. All nights are available, and it says the error must be the invalid booking error, **not** the unavailable error. | None |
| T05: 0 guests | Accept | Correct value just below the minimum (R2, R9). | None |
| T06: 12 guests, 2 nights, $800 | Accept | Correct maximum. 12 − 5 = 7 extra guests, 7 × $25 × 2 = $350, $400 + $350 + $50 = $800. | None |
| T07: 13 guests | Accept | Correct value just above the maximum (R2, R9). | None |
| T08: 5 guests, 3 nights, $650 | Accept | Correct: 5 is the last guest count with no surcharge. 3 × $200 + $50 = $650. | None |
| T09: 6 guests, 3 nights, $725 | Accept | Correct first surcharge: 1 × $25 × 3 = $75, total $725. Checking that it is exactly $75 more than T08 is a good extra check. | None |
| T10: Check-in 2027-06-15 after checkout 2027-06-12 | Accept | Clear negative test for R6. The note that the system must not "flip" the dates and book 3 nights is a smart detail. | None |
| T11: Stay 2027-07-20 to 07-22 squeezed between reservations A and B, 1 guest, $450 | Revise | The math is right (2 × $200 + $50 = $450) and the idea is good, but it tests three things at once: back-to-back at the start, back-to-back at the end, and the 1-guest minimum. If it fails, I won't know which rule broke. It also doesn't check that A and B are left unchanged. | Use 2 guests so it only tests availability (R7, R8). Test 1 guest in its own case. Add to the expected result: "Reservations A and B are unchanged." |
| T12: 4 nights (2027-08-02 to 08-06), only the last night (08-05) taken, 3 guests | Accept | Concrete, repeatable setup (an existing reservation 08-05 to 08-06). It expects the unavailable error, not the invalid one, and no partial booking. Taking the **last** night is a good choice, since a system that only checks the check-in night would miss it. | None |
| "Questions and assumptions" (items 1 to 12) | Accept | It did not hide its guesses. Good questions: which error comes first (6), where the total can be seen (7), how to check "no reservation is created" (8), and whether back-to-back stays are allowed (5). Item 12 lists gaps it knew it left. | None. I will raise items 5, 6 and 7 with the product owner. |

**Checks:**

- **Inputs follow the requirements:** Yes. Every input is a concrete 2027 date and a whole number of guests.
- **Expected results are specific:** Yes. Every valid booking has a dollar total with the math shown, and every invalid one names the type of error and says no reservation is created.
- **Pricing calculations are correct:** Yes. I recalculated all six totals ($250, $6,250, $800, $650, $725, $450) and every night count, including the 4-night T12 request, with a small script that counts the days between dates. None were wrong.
- **Boundary values are correct:** Yes. Nights 0, 1, 31, 32 and guests 0, 5, 6, 12, 13 are all present. The valid minimum of 1 guest is only inside T11, mixed with other conditions.
- **The test can actually be performed:** Not on the current starter app. I checked `airbnb-clone-ts/src/pages/AddBooking.tsx` and `src/types/index.ts`: the booking form has only **one Date field** and a guest field with `min="1"` and no maximum. There is no checkout date, no price, and no error messages (the same defects found in LP08). The LLM guessed this could be a problem (assumption 7: "Is the total visible?"), but it could not know. These tests are ready once the feature is built.
- **Unsupported assumptions:** None hidden. It listed 12 assumptions openly. The only one that goes a bit beyond the text is that back-to-back stays are allowed (T11), and it asked me to confirm it.
- **Requirements still missing:** No test for the biggest booking (31 nights with 12 guests = $11,675), no leap-year night count (it even suggested February 2027, which is not a leap year), no empty guest field or missing date, and the "middle night booked" case is only suggested in item 12, not tested.

</details>

## Step 5: Compare the Prompts

Compare the results of the general prompt and your contextual prompt.

Include:

- Which prompt produced more useful test ideas
- How adding requirements changed the response
- One weakness found in the general response
- One weakness that remained in the contextual response
- One test idea the LLM suggested that you had not considered
- One test idea you created that the LLM missed

**Answers:**

- **Which prompt produced more useful test ideas?** The contextual prompt. 11 of its 12 ideas were accepted as written and 1 needed a revision. The general prompt produced a lot more (108 passing Jest tests), but they test a booking system the LLM invented. About 7 of its 21 areas I reviewed were useful for our product (date ordering, night counting, overlaps, back-to-back stays, invalid guest counts). The rest were about features we do not have (tax, promo codes, search, cancellations) or used the wrong limits and prices.
- **How adding requirements changed the response:** With the requirements, the LLM stopped inventing features (tax, promo codes, search, cancellations) and stopped writing its own app. It used the real limits (1 to 31 nights, 1 to 12 guests), gave concrete dates and guest counts, showed the price math with the $50 cleaning fee and the $25 charge starting at the sixth guest, and told the invalid booking error apart from the unavailable error. Asking for a "Questions and assumptions" section made it list 12 assumptions instead of guessing quietly.
- **One weakness in the general response:** It invented a 30-night limit. Its test "stays longer than 30 nights" books 2027-03-01 to 2027-04-01 (31 nights) and expects an error, but R1 says 31 nights is valid. All 108 tests pass only because they run against its own invented code, so "all tests pass" sounds reassuring but says nothing about our app.
- **One weakness that remained in the contextual response:** T11 tests too many things at once (back-to-back on both sides and the 1-guest minimum), so a failure would be hard to diagnose. It also could not know that the real app has no checkout field, so none of the tests can run on the current build.
- **One test idea the LLM suggested that I had not considered:** T11, a stay squeezed between two reservations: A checks out on 07-20 and B checks in on 07-22, and a new 07-20 to 07-22 booking must still be accepted, because checkout days are not reserved nights (R7). A system that wrongly counts checkout days would reject it. T12's point that no *partial* booking should be created was also new to me.
- **One test idea I created that the LLM missed:** The largest possible booking: 31 nights with 12 guests = 31 × $200 + 7 × $25 × 31 + $50 = **$11,675**. Neither response tested it. It checks both upper limits and that the cleaning fee is charged only once. I also tested night counting across a leap day (2028-02-27 to 2028-03-01 = 3 nights, $650). The contextual response only suggested February 2027, which is not a leap year.

## Step 6: Create the Final Test Cases

Using your own ideas and any useful AI suggestions, create at least **five final test cases**.

Every test case must be reviewed and corrected by you.

Include:

- Test case ID
- Requirement being tested
- Preconditions
- Inputs or actions
- Expected result
- Source of the idea

For the source, use one of the following:

- Human-generated
- AI-generated and verified
- AI-generated and revised

<details>
<summary>Final test case table</summary>

| Test Case ID | Requirement | Preconditions | Inputs or Actions | Expected Result | Source |
| ------------ | ----------- | ------------- | ----------------- | --------------- | ------ |
| TC-01 | R1, R3, R4, R7: minimum stay | All nights in March 2027 are available | Check-in 2027-03-10, checkout 2027-03-11, 2 guests. Submit | Booking is accepted for 1 night (the night of 03-10). Total = 1 × $200 + $50 = **$250** | AI-generated and verified (T02) |
| TC-02 | R1, R3, R4, R5: maximum stay with maximum guests | All nights from 2027-07-01 to 2027-07-31 are available | Check-in 2027-07-01, checkout 2027-08-01, 12 guests. Submit | Booking is accepted for 31 nights. Total = 31 × $200 + 7 × $25 × 31 + $50 = $6,200 + $5,425 + $50 = **$11,675**. Cleaning fee appears once | Human-generated |
| TC-03 | R1, R9: one night over the limit | All nights from 2027-01-01 to 2027-02-01 are available | Check-in 2027-01-01, checkout 2027-02-02 (32 nights), 2 guests. Submit | **Invalid booking** error, not the unavailable error. No reservation is created | AI-generated and verified (T04) |
| TC-04 | R1, R6, R9: check-in not before checkout | Nights of 2027-03-10 and 2027-06-12 to 06-14 are available | (a) Check-in 2027-03-10, checkout 2027-03-10. (b) Check-in 2027-06-15, checkout 2027-06-12. 2 guests. Submit each | Invalid booking error for both. No reservation is created, and in (b) the dates are not flipped into a 3-night booking | AI-generated and revised (T01 and T10 combined) |
| TC-05 | R2, R3, R4, R5, R9: guest boundaries | Nights of 2027-04-05 and 04-06 are available. Start each attempt from an empty reservation list | Check-in 2027-04-05, checkout 2027-04-07. Try 0, then 1, then 12, then 13 guests | 0: invalid booking error, nothing created. 1: accepted, 2 × $200 + $50 = **$450**. 12: accepted, 2 × $200 + 7 × $25 × 2 + $50 = **$800**. 13: invalid booking error, nothing created | AI-generated and revised (T05, T06, T07, with the 1-guest valid boundary moved here from T11) |
| TC-06 | R3, R4, R5: extra-guest charge starts at 6 guests | Nights of 2027-05-10 to 05-12 are available | Check-in 2027-05-10, checkout 2027-05-13. (a) 5 guests. (b) 6 guests (on a fresh reservation list) | (a) Accepted, 3 × $200 + $50 = **$650**. (b) Accepted, 3 × $200 + 1 × $25 × 3 + $50 = **$725**, exactly $75 more than (a) | AI-generated and verified (T08 and T09) |
| TC-07 | R7: night counting across a leap day | All nights from 2028-02-27 to 2028-02-29 are available | Check-in 2028-02-27, checkout 2028-03-01, 1 guest. Submit | Booking is accepted for **3 nights** (Feb 27, 28, 29). Total = 3 × $200 + $50 = **$650** | Human-generated |
| TC-08 | R8, R10: only the last requested night is unavailable | Create an existing reservation with check-in 2027-08-05, checkout 2027-08-06. Nights of 08-02 to 08-04 are free | Check-in 2027-08-02, checkout 2027-08-06, 3 guests. Submit | **Unavailable** error, not the invalid booking error. No reservation is created, not even a partial one. Nights 08-02 to 08-04 are still free and the existing reservation is unchanged | AI-generated and verified (T12) |
| TC-09 | R7, R8: stay squeezed between two reservations | Create reservation A: 2027-07-18 to 07-20 and reservation B: 2027-07-22 to 07-25 | Check-in 2027-07-20, checkout 2027-07-22, **2 guests**. Submit | Booking is accepted for 2 nights, with no unavailable error, because 07-20 and 07-22 are checkout days, not reserved nights. Total = 2 × $200 + $50 = **$450**. Reservations A and B are unchanged | AI-generated and revised (T11, guest count changed and the A/B check added) |
| TC-10 | R2, R9: missing guest count | Nights of 2027-04-05 and 04-06 are available | Check-in 2027-04-05, checkout 2027-04-07, leave the guest field empty. Submit | Invalid booking error. No reservation is created | Human-generated |

**Note on running these tests:** These test cases are written from the requirements. The current starter app (`airbnb-clone-ts`) cannot run most of them yet, because its booking form (`src/pages/AddBooking.tsx`) only has one Date field, no checkout date, no price, and no error messages. TC-05 (13 guests) and TC-10 (empty guests) would currently fail, because the form accepts both. The other tests are blocked until the checkout date and price features are built.

</details>

## Step 7: Reflect on Human and AI Responsibilities

Answer the following questions:

1. What did the LLM help you complete more quickly?
2. What information did the LLM misunderstand, overlook, or invent?
3. What knowledge did you need to evaluate its response?
4. What could happen if a tester used the response without reviewing it?
5. Which testing decisions should remain the responsibility of the tester?

**Answers:**

1. **What did the LLM help you complete more quickly?** With the contextual prompt it quickly produced a full set of boundary tests (0, 1, 31, 32 nights and 0, 5, 6, 12, 13 guests) in a clean table, with the price math written out. Writing all of that by hand takes much longer. It also listed 12 assumptions and open questions that I could take to the product owner. With the general prompt it produced 108 working Jest tests in minutes, which shows how fast it can write test code once the rules are correct.
2. **What information did the LLM misunderstand, overlook, or invent?** With the general prompt it invented a whole booking system and tested that instead of our app. It invented tax, promo codes, search, name and email checks, a ban on past dates, and a refund policy with 14-day and 7-day cutoffs. It got our limits and prices wrong: a 30-night limit instead of 31, guest limits of 2 to 6 instead of 12, a different nightly rate and cleaning fee per property, and an extra-guest fee starting after 4 guests instead of 5. It also assumed the language (JavaScript) from my other repos. With the contextual prompt it was much closer. It overlooked the biggest booking (31 nights, 12 guests), never tested a leap year (its suggested February 2027 is not a leap year), packed three conditions into T11, and could not know that the real app has no checkout field or price display.
3. **What knowledge did you need to evaluate its response?** I needed to know the requirements well, how to count nights (checkout not counted), how to calculate the price by hand, boundary value analysis and equivalence partitioning, and what the real application can and cannot do (from reading its code and from LP08).
4. **What could happen if a tester used the response without reviewing it?** They might think the app is well tested because "108 tests pass", when none of those tests touch our app. If the tests were pointed at our app, they would report a valid 31-night or 7-guest booking as a defect, and every price would look wrong because of the invented tax and fees. At the same time, real defects, such as the 13-guest booking being accepted or the cleaning fee not being charged, would be missed. The tester could also waste time on features that do not exist (promo codes, search, refunds).
5. **Which testing decisions should remain the responsibility of the tester?** Deciding which requirements and risks matter most, choosing the final test cases and their priority, confirming that every expected result and price is correct, deciding whether a test can actually be performed on the real build, asking the product owner about unclear requirements instead of guessing, and deciding whether a failed test is a real defect.

## What to Submit

1. Create and initialize a GitHub repository.
2. Commit and push your work to the repository.
3. Make sure the repository is public. Private repositories will not receive credit.
4. Submit the URL on canvas

## AI Transparency

AI was used to help create and clean up this file.

For this assignment, the LLM used in Steps 2 and 3 was Claude (Anthropic). The prompts and the complete responses are saved in the [llm-responses](llm-responses/) folder. Every AI-generated idea was reviewed, and every price and night count in the final test cases was recalculated by hand.
