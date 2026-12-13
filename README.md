# SparkL Student Directory — Task 2, Subtask 2

A standalone, browser-based prototype for the requirement **“Build the student directory and search”** (`proj/TS4965`). It uses simulated records only and carries forward the four sample learners and field structure from Task 2 Subtask 1.

## Run locally

Because the app loads `data/students.json`, run it through a small local web server:

1. Install Python 3 if it is not already installed.
2. Open a terminal in this folder.
3. Run `python -m http.server 8000` (Windows users can also use `py -m http.server 8000`).
4. Open `http://localhost:8000` in a browser.

No packages, build step, database, account, or internet connection are required after the files are present. Stop the server with Ctrl+C.

## Implemented acceptance criteria

- Directory displays all four simulated students.
- Search accepts a student's display name or UID and updates results as the user types.
- Centre filter (built from the centres in the records, with student counts) can be combined with the search query; "Clear centre" removes only the centre filter, "Clear all" restores every record. Filter state is kept when opening a profile and returning.
- No-match search/filter combination displays a clear empty state and a helpful message.
- Selecting a student opens a profile with centre, school-grade status, and academic records grouped by academic year.
- Demo sign-in is only a visual prototype gate; it is not real authentication and does not protect data on a public server.
- All student identifiers and centre identifiers match the Subtask 1 sample dataset (`SPK-SIM-001` to `SPK-SIM-004`; `CTR-SIM-01` to `CTR-SIM-03`).
- Student A retains the illustrative 2026–27 record and 19 / 22 Term 1 attendance summary.
- Unavailable assessment values remain unentered. No skill-grade scale, dates, observations, or progress values are fabricated.

## Files

- `index.html` — app shell
- `styles.css` — responsive layout and styling
- `app.js` — sign-in demo, directory, live search, centre filter, empty state, and profile rendering
- `data/students.json` — simulated records compatible with the Subtask 1 field structure

## Scope

This is the Task 2 Subtask 2 directory/search prototype. It does not claim to be a production authentication system or a live SparkL database. All records are fictional.