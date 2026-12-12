# Using Setwise

Setwise is a single-person training journal. Open [the public demo](https://jamesarslan.com/fun/setwise/) for a tour with fictional workouts, meals, measurements and reminders. For personal records, [run your own copy](README.md#self-host-with-docker).

## First session

1. Open your profile in the lower left. On a phone, choose **More** and tap the account at the bottom of the menu. Choose kilograms or pounds, training days per week, rest time and daily targets. All starting numbers are examples.
2. Open **Workouts** to inspect and edit the four starter routines. Select **Start workout** for a blank session or choose the play icon beside a routine.
3. Enter load and reps for each set, then check it off. A completed set starts the rest timer. Add 15 seconds or skip the break as needed. Set rest time to zero in your profile to disable it.
4. Choose **Finish workout** to review completed sets. Adjust the training date or duration, write notes and optionally save a new routine. Only checked sets go into workout history.

An active session survives navigation and reloads. Pause stops the workout clock. **Discard workout** removes the active session after confirmation. A blank load means the previous valid number stays in place. Enter 0 for bodyweight sets.

## Build a routine

Use the plus button beside **Routines**. Add exercises by muscle group, search by name, or type a new name and choose **Create**. Add or remove sets, move exercises with the arrows and enter your intended loads and reps. An active session also shows your most recent performance for that exercise.

**Plate calculator** estimates plates per side for the selected bar weight. Start from the calculator beside a lift or open **Quick add**. The calculator assumes an unlimited supply of the displayed sizes and reports any shortfall. In the **Workouts** history, open a session to edit it, repeat it, save it as a routine or delete it.

**Log cardio** records an activity, duration, optional distance and notes. Enter a distance for a pace and speed preview. Kilogram profiles use kilometres and pound profiles use miles.

## Plan the week

Use the date arrows below the heading or choose a date from the calendar. **Planner** shows a Monday-to-Sunday week. Select a day, then choose **Schedule routine**. The overview shows the routine for that date. On an open day it suggests the first routine. Starting a session always starts the clock now. Change its date on the review screen to backfill a past session.

**Reminders** supports multiple weekly schedules. Toggle a reminder on or off, edit its days and local time, or check it off for a single day. Alerts run while Setwise is open. Browser notifications require permission and a supported secure context. Background tab throttling can delay them. **Export calendar** creates an `.ics` file with recurring events and start-time alarms for enabled reminders. Import it into a calendar app for alerts when Setwise is closed. Later edits do not sync with the calendar.

## Track food and water

Choose **Nutrition → Log food**, select the meal and date, then choose an entry method.

- **Manual** accepts calories and macros per serving. Enter the portion count, including fractional servings. The saved diary entry contains the combined totals.
- **Search** opens the [local USDA food catalog](FOOD-DATA.md). Search among 7,793 foods, select a preparation method and enter the portion in grams. Setwise scales values from 100 g and rounds to one decimal place. The catalog loads on demand from your Setwise server. No food search goes to an outside API.
- **Recent** lets you reuse a previously logged quantity. Edit it before saving. An empty diary can also copy all of yesterday’s meals.

Tap an entry to edit or delete it. Water controls add or subtract a portion, and **Edit** sets the total in millilitres. The seven-day calorie average counts only days with food entries.

## Understand progress

- **Weekly goal** counts distinct workout days since Monday. Multiple sessions on one day count once toward this goal.
- **Training trends** shows 4, 8, 12 or 24 weeks. Each point covers seven calendar days ending on its label. Select a point to inspect it. Choose volume, session count, duration or best load for a selected exercise.
- **Volume** sums load × reps for completed sets. A bodyweight set contributes reps but zero external load. Cardio contributes duration and session count.
- **Personal records** ranks each exercise by heaviest load, then highest reps at that load. A new best appears during workout review.
- **Measurements** saves one check-in per date. Record body weight and optional arm, chest and waist measurements in centimetres. The chart shows up to 12 recent entries for the selected measure.

## Keep a copy

Go to **Profile → Export JSON backup**. Store the file privately. It includes the whole journal, including reminders, goals and any active session. **Import JSON backup** checks the file format and asks for confirmation before replacing your journal. **Start fresh** resets entries and restores starter routines. **Load sample data** replaces the journal with fictional entries. Both actions require confirmation.

The public demo stores data in that browser. The Rust version stores a single journal on the server. Keep one editing tab open. If a stale edit is detected, download the recovery file before refreshing. See the [hosting and security notes](README.md#access-from-another-device).

## Verify a build

The Vitest suite exercises date boundaries, journal validation, training calculations, food portions and calendar export. The optional Playwright test starts a local Vite preview on port 4933 and checks desktop and mobile workflows in a disposable browser profile.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Set `CHROME_PATH` to an existing Chrome executable to use that browser instead. The [artwork notes](docs/ARTWORK.md) describe the original banner. Third-party notices ship in [public/licenses.txt](public/licenses.txt).
