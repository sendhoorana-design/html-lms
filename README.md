# HTML LMS — Proctored HTML Coding Platform

A self-hosted LMS for teaching/testing HTML. Students write code in a left-pane editor and see a live-rendered
output in the right pane, inside a proctored exam session. Admins create students and exams, assign exams to
students, and watch a live monitoring dashboard that shows proctoring violations as they happen.

## Stack

- **Backend:** Node.js, Express, MongoDB (via Mongoose), JWT auth (httpOnly cookie), Socket.io for
  real-time events
- **Frontend:** Plain HTML/CSS/JS (no build step) + CodeMirror for the code editor, loaded from CDN
- **Database:** MongoDB — either a local `mongod` for development, or a free MongoDB Atlas cluster for
  anything shared or hosted

## Requirements

- Node.js 18 or newer. Check with `node -v`.
- A MongoDB connection. Pick one:
  - **Local (fastest for development):** `brew install mongodb-community` then `brew services start
    mongodb-community`. No further config needed — the app defaults to `mongodb://127.0.0.1:27017/html_lms`.
  - **Atlas (needed for anything beyond your own machine):** create a free cluster at
    mongodb.com/cloud/atlas, add a database user, allow network access from your IP (or `0.0.0.0/0` for
    simplicity while testing), and copy the connection string into `MONGODB_URI` in `.env`.

## Setup

```bash
cd html-lms
cp .env.example .env   # then edit .env if you're using Atlas instead of local MongoDB
npm install
npm run seed     # creates a default admin account
npm start         # starts the server on http://localhost:4000
```

Default admin login (created by `npm run seed`):

```
username: admin
password: admin123
```

**Change this password before real use.** The seeded `admin` account is the **main/super admin** — the only
account that can approve new admin signups, and the only one with unrestricted access to every student and
exam (see "Admin roles" below). Change its password by updating it directly in the `users` collection with
a new bcrypt hash, since there's no self-service "change my password" flow for admins the way there is for
students.

Open `http://localhost:4000/login.html` to sign in. Admins land on `/admin.html`, students on `/student.html`.

## How it works

**Admin flow:** Students tab → create student logins one at a time, or import many at once from a CSV (see
below). Exams tab → create an exam (title, instructions, starter HTML, time limit, violation limit) and
assign it to one or more students — the assign dialog has "Select all" / "Clear all" buttons so a whole
class can be assigned in one click instead of checking each student individually. Live Monitor tab → shows
every exam currently in progress, live violation counts, and last-activity timestamps, updated in real time
over WebSockets. Click "View" on any row to see the student's live code and full violation log; locked exams
can be unlocked from there.

Click **"Edit"** next to any exam to change it later — title, instructions, starter code, time limit,
violation limit, and the auto-grading checks are all editable, reusing the same form as creating a new exam
("Save changes" replaces "Create exam" while editing; "Cancel edit" backs out without saving). Editing an
exam doesn't touch students who've already started it — their in-progress code is untouched, and starter
code only ever seeds an assignment that hasn't been opened yet; changes to checks simply apply the next time
a submission is (re-)graded.

**Continuing a submitted exam:** if a student needs to keep working after submitting — submitted too early
by mistake, ran out of time unfairly, whatever the reason — click **"Continue test"** in the assignment
detail modal, or **"Continue"** next to their row in the Submissions list. This puts the exam back into
`in_progress` and gives them a fresh full time limit starting from that moment (rather than immediately
re-expiring against the original start time); their existing code, and any test results from the earlier
submission, are left in place until they submit again.

## Admin roles: main admin vs. sub-admins

There are two kinds of admin account:

- **Main/super admin** — the seeded `admin` account (or anyone else later flipped to `is_super_admin: true`
  directly in the database). Sees and manages every student and every exam, approves or rejects new admin
  signups, and decides which students each sub-admin can see.
- **Sub-admin** — anyone who signs up from the **"Sign up as an admin"** link on the login page. Their
  account starts **pending** and can't log in at all until the main admin approves it from the **Admin
  Requests** tab (main admin only). Once approved, a sub-admin can create exams, assign exams (their own or
  the main admin's) to students, and monitor those students live — but only for students the main admin has
  explicitly handed to them. A sub-admin cannot create, import, or remove student accounts, cannot see or
  touch another sub-admin's exams or students, and the "Admin Requests" tab doesn't exist for them at all.

**Approving a sub-admin:** Admin Requests tab → **Approve** next to their pending request (or **Reject** to
block them, or **Remove** to delete a rejected/approved account entirely — the main admin account itself
can never be removed this way). A rejected admin can be approved later if you change your mind.

**Assigning students to a sub-admin:** in the Students tab (main admin only), the **"Managed by"** column
has a dropdown right on each student's row — change it and the reassignment saves immediately, no separate
save step. For reassigning a whole class at once instead of one row at a time, use the "Filter by class"
dropdown (or leave it on "All classes") plus the admin dropdown and **"Assign"** button above the table —
every currently-filtered student gets handed to that admin in one action; pick "Unassign (no admin)" to
take students back. Sub-admins don't see the "Managed by" column or these controls at all — their own
Students tab is already filtered down to just their assigned students, with a note explaining why
creation/import/removal aren't available there.

**What a sub-admin can and can't do, in one place:**

- Can create a new exam (it's theirs — only they and the main admin can edit or delete it).
- Can assign any exam they can see (their own, or any exam created by the main admin) to any student
  assigned to them, and only to those students.
- Can monitor, view submission detail, unlock, "Continue test", and re-run auto-grading for their own
  students only — attempting any of this against a student who isn't theirs is rejected by the server, not
  just hidden in the UI.
- Cannot edit or delete an exam created by the main admin or by another sub-admin.
- Cannot create, CSV-import, bulk-remove, or single-remove student accounts, and cannot reassign which
  admin manages a student — all of that is main-admin-only.

One minor real-time quirk worth knowing: the Live Monitor tab's "flash red on new violation" effect is
triggered by a shared notification to every logged-in admin, so a sub-admin's tab can flash for a violation
by a student that isn't theirs — no data about that student is actually shown to them (the monitor list
itself is correctly filtered), it's just the flash/refresh trigger being unscoped.

## Classes/sections and bulk student creation via CSV

Students can optionally be tagged with a class/section (e.g. "CSE A") — set it in the "Add student" form,
via the CSV import (see below), or after the fact with the **"Edit class"** button next to any student in
the Students table. The Students table has a class filter dropdown, and the **"Assign exam to students"**
dialog groups students by class with a **"Select class"** button per group, so you can assign a whole
section in one click instead of checking students off a flat list (the existing global "Select all"/"Clear
all" buttons still work across every class at once). Students with no class set are grouped under
"Unassigned".

The **"Remove all"** button above the students table deletes in bulk instead of one at a time — it removes
every student, or (if the class filter dropdown has a class selected) just that class, after a confirmation
showing exactly how many accounts are about to go. Same cascade as removing a single student: their exam
assignments, submitted code, and violation history are deleted along with the account, and it can't be
undone.

Under Students → **Import students from CSV**, upload a CSV with a header row of
`username,password,full_name,section` (`full_name` and `section` are both optional — a "Download sample
CSV" button gives you a template). Each row becomes a student account. Every account created this way has
**`must_change_password`** set, so the student is forced onto a "set a new password" screen the moment
they log in with the temporary password from the CSV — they can't reach anything else in the app until
they do (this is enforced on the server, not just hidden by the UI, so it can't be bypassed by calling the
API directly).

You can also force this for any individual student at any time — a **"Force change"** button appears next
to each student in the Students table (except ones already pending a change) for cases like a forgotten or
possibly-compromised password. If that student is mid-session when you do this, their very next action in
the app will redirect them straight to the password-change screen instead of completing whatever they were
doing.

Students can also change their password voluntarily any time via the **"Change password"** button in their
own top bar, without needing to be forced into it.

**Student flow:** Log in → see assigned exams → Start/Resume opens the exam in fullscreen. Left pane is the
HTML code editor, right pane is a live-updating sandboxed `<iframe>` preview. Code autosaves ~800ms after
each edit. Submit locks in the final code.

## Retrieving code and output later

Both the code and its rendered output can be pulled up again at any time, by either the admin or the
specific student who wrote it — this isn't limited to while an exam is "live":

- **Students** see a "View" button (instead of Start/Resume) on any exam that's `submitted` or `locked`.
  It reopens the saved code read-only, alongside an output pane that re-renders it live, plus their own
  proctoring log if the exam was locked.
- **Admins** click "Submissions" next to any exam in the Exams tab to list every student assigned to it —
  not-started, in-progress, submitted, or locked — and "View" any of them to see the current/final code,
  a live-rendered output pane, and the full violation history.

Output isn't stored as a separate file — it's a static re-render of the saved code. Since this is plain
HTML/CSS/JS with no server-side execution, re-rendering the exact saved code always reproduces the exact
same output, so there's nothing extra to keep in sync or go stale. (If you specifically need a frozen
screenshot captured at the moment of submission — e.g. for exercises with animations or time-based JS —
that's a separate feature; ask and it can be added, with `html2canvas` and some extra sandboxing care since
it touches the same cross-origin boundary that keeps student code from reaching the rest of the app.)

## Auto-grading

When creating an exam, admins can optionally add **auto-grading checks** under "Auto-grading checks" in the
Create Exam form. Each check is one of:

- **Element exists** (`selector_exists`) — a CSS selector must match at least a configured minimum number of
  elements (e.g. `table tr` with a minimum of 5, or `h1` with a minimum of 1).
- **Rendered text contains** (`text_contains`) — a substring must appear in the page's rendered (visible)
  text, with an optional case-sensitive toggle.
- **Raw HTML contains** (`html_contains`) — a substring must appear in the raw HTML source the student
  submitted (useful for checking for things like `<!DOCTYPE html>` or a specific attribute that produces no
  visible text).

Checks can also be added in bulk instead of one at a time. The **"Bulk add"** box above the check list
takes one check per line in the form `type|label|value|extra` (e.g.
`selector_exists|Has a heading|h1|1` or `text_contains|Contains welcome|Welcome|case`). Below that,
**"Import checks from a CSV file"** does the same thing from an actual `.csv` file — header row
`type,label,value,extra` — for cases where the checks already live in a spreadsheet (a "Download sample
CSV" button gives you a template). Either way, the parsed checks populate the same rows below, which can
still be edited or removed individually afterward.

Checks run automatically, server-side, the moment a student submits — using Cheerio to parse the submitted
HTML statically (no JavaScript execution, so this is safe to run without any sandboxing concerns). The score
is simply the percentage of checks passed. Both the per-check pass/fail with a short explanation, and the
overall score, are visible to:

- **Admins** — in the Submissions list (a colored score badge per row) and in the assignment detail modal
  (full per-check breakdown), which also has a **"Run tests"** button to re-run the checks on demand — handy
  if you edit an exam's checks after some students have already submitted.
- **Students** — in their own read-only "View" of a submitted/locked exam, as a dedicated "Test results"
  panel next to the code and output panes.

Exams with no checks defined simply show no score/test results anywhere — auto-grading is entirely optional
per exam.

## Proctoring — what's actually enforced, and what isn't

Browsers cannot give a web page control over the operating system, so a page **cannot literally prevent** a
student from alt-tabbing to another application — no website can do that; that level of lockdown requires a
dedicated native kiosk app (e.g. Safe Exam Browser) that takes over the whole OS session. What this LMS does
instead, entirely from the browser:

- **Forces fullscreen** at exam start; exiting fullscreen is immediately logged and blocks the student behind
  a "return to fullscreen" prompt.
- **Detects tab switches** via the Page Visibility API (`visibilitychange`).
- **Detects leaving the browser window entirely** via the `blur` event — this fires both when switching tabs
  *and* when switching to another application, so it's the closest browser-available signal to "switched
  programs."
- **Blocks and logs** right-click, copy, cut, and paste inside the editor.
- **Blocks and logs** common DevTools shortcuts (F12, Ctrl/Cmd+Shift+I/J/C, Ctrl/Cmd+U). This is a deterrent,
  not a real barrier — a determined student can still open DevTools another way — but the attempt is logged.
- **Blocks and logs reload shortcuts** (Ctrl/Cmd+R, F5) via `preventDefault()` on the keydown event, so the
  page doesn't actually reload.
- **Traps the back button.** Uses the History API to immediately push the student back onto the exam page
  the instant a back-navigation is detected (`popstate`), and logs it.
- **Catches exits the above two can't stop**, as a last resort: closing the tab, using the browser's own
  reload/back *button in its UI chrome* (not the keyboard shortcut), or quitting the browser. A page can
  never intercept clicks on the browser's own toolbar — that's a hard platform boundary, not a bug — so
  instead a `beforeunload` handler fires a `navigator.sendBeacon()` call (which, unlike a normal `fetch`,
  is specifically designed to still get delivered even as the page is being torn down) to log the exit
  attempt, and shows the browser's native "leave site?" confirmation as a speed bump.
- **Blocks text selection** everywhere on the exam page except inside the code editor itself (where
  selection is needed to edit). This closes off the older "long-press a word → select → search" flow
  some on-device search assistants use.
- Every violation is written to the database and pushed instantly to the admin's Live Monitor over
  Socket.io. Each exam has a configurable violation limit (default 5); hitting it **auto-locks** the exam
  and the student is shown a "contact your administrator" screen until an admin unlocks it.

**What's still not achievable from a webpage, and why:** a browser tab has no access to the operating
system, so nothing here can literally prevent alt-tabbing to another application, block screenshots, or stop
someone closing the laptop lid and using a second device — those require a dedicated native lockdown browser
(Safe Exam Browser, Respondus) pointed at this app's URL, or wrapping this frontend in an Electron kiosk app
that takes over the whole OS session. The same boundary applies to OS-level screen-search gestures on
mobile — Android's **Circle to Search** and similar Assistant/Bixby "search what's on screen" features work
by reading pixels directly off the display at the OS level, entirely outside any webpage's reach, so a
website genuinely cannot detect or block the gesture itself (only the older text-selection-based search
flow, which is blocked — see above). Every control above is a deterrent-plus-detection layer: it makes the
easy, absent-minded ways of leaving an exam either blocked outright or immediately logged, which is what a
browser-based tool can honestly promise. Say the word if you want the native-lockdown path built out.

## Deploying beyond your local network (GitHub + Render + Atlas)

Running `npm start` on your own Mac only serves the app on your machine/LAN. To make it reachable from
anywhere (students at home, different networks, etc.), you need to host it on a server with a public
address, and a database it's reachable from too. GitHub itself can't run this — GitHub Pages only serves
static files, and this app needs a live Node.js process and a WebSocket connection. What GitHub *can* do is
hold the source code and hand it to a host that runs Node apps. **Render** is the simplest option; paired
with a free **MongoDB Atlas** cluster for the database, this whole setup can run at no cost.

**1. Create a free MongoDB Atlas cluster**

- Sign up at mongodb.com/cloud/atlas, create a free (M0) cluster.
- Under **Database Access**, add a database user with a username/password.
- Under **Network Access**, add an IP allowlist entry — `0.0.0.0/0` (allow from anywhere) is the simplest
  option since Render's outbound IPs aren't fixed on the free plan.
- Click **Connect** on your cluster → **Drivers** → copy the connection string (looks like
  `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/`). Fill in your password and add a database
  name at the end, e.g. `.../html_lms?retryWrites=true&w=majority` — you'll paste this into Render next.

**2. Push the code to GitHub**

This project already has a git repo initialized with an initial commit (see `git log` inside the folder).
Create an empty repo on github.com (no README/gitignore — just the empty repo), then from inside the
`html-lms` folder:

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

**3. Deploy to Render**

- Go to render.com, sign up/log in, and connect your GitHub account.
- Click **New +** → **Blueprint**, and select the repo you just pushed. Render detects `render.yaml` in the
  repo root and provisions the web service for you.
- Render will prompt you for `MONGODB_URI` (marked `sync: false` in the blueprint so it isn't hardcoded in
  git) — paste the Atlas connection string from step 1. `JWT_SECRET` is generated for you automatically.
- Click **Apply**. First deploy takes a couple of minutes. No persistent disk is needed — data lives in
  Atlas, not on Render's filesystem — so the free web service plan works.

**4. Seed the admin account and go live**

Render gives you a **Shell** tab on the service once it's deployed — open it and run:
```bash
npm run seed
```
Then visit the public URL Render gives you (something like `https://html-lms-xxxx.onrender.com/login.html`)
and log in with `admin` / `admin123`. Change that password soon after (see the note in Setup above).

**Updating later:** any `git push` to the connected branch triggers an automatic redeploy on Render. Since
data lives in Atlas rather than on the Render instance, redeploys never touch student data.

**Alternatives to Render:** Railway and Fly.io work similarly (connect a GitHub repo, they build and run
it) and pair with Atlas the same way. A plain VPS (DigitalOcean, Lightsail) works too but needs more manual
setup — SSH in, install Node, clone the repo, run it under a process manager like `pm2`, and put a reverse
proxy (Caddy or nginx) in front for HTTPS.

## Data model

Four MongoDB collections (see `server/models/`):

- `User` — admins and students, role-based, bcrypt-hashed passwords, plus a `must_change_password` flag
  used by CSV imports and the admin's "Force change" action. Admin-only: `is_super_admin` (true only for
  the main admin) and `admin_status` (`pending` / `approved` / `rejected`, gates login for self-signed-up
  sub-admins). Student-only: `managing_admin`, the sub-admin this student is currently assigned to
  (`null` = unassigned/main-admin-only).
- `Exam` — title, instructions, starter code, time limit, violation limit, an optional array of
  auto-grading `checks`, and `created_by` (which admin made it — determines edit/delete rights for
  sub-admins; see "Admin roles" above)
- `ExamAssignment` — one document per (student, exam) pair; tracks status (`not_started` / `in_progress` /
  `submitted` / `locked`), timestamps, **and the student's current/final code directly on the document** —
  there's no separate "submissions" collection since it's always a strict 1:1 relationship. Also stores
  `test_results` and `score` once auto-grading has run.
- `Violation` — every proctoring event, referencing the assignment/student/exam, with type/detail/timestamp

## Notes / next steps if you want to extend this

- Currently one HTML/CSS/JS blob per exam (single editor pane). If you want separate HTML/CSS/JS tabs, the
  editor and preview-building logic in `public/js/student.js` (`initEditor` / `updatePreview`) is the place
  to extend.
- No email/password-reset flow — admin sets student passwords directly.
- Auto-grading checks (element exists / text contains / HTML contains) run automatically on submit — see
  "Auto-grading" above. There's no rubric/partial-credit-per-check weighting yet — every check counts equally
  toward the score.
- For production use: put this behind HTTPS, set a strong `JWT_SECRET` in `.env`, and consider rate-limiting
  the login route.

## Anonymous feedback

Students can give 1–5 star ratings and comments for **HTML LMS Software**, **Theory Class** and **Practical Class** (button on the assignment list). Feedback is anonymous: no student identity is stored, only the category, rating, comment, the managing admin's group and the date. The main admin can enable/disable each category in **Admin → Feedback**; all admins can view and export CSV (sub-admins see only their own group).

## Challenges and student points

Students get a **Challenges** tab next to their exams: quizzes, fill-in-the-blanks, find-the-bug and put-the-lines-in-order puzzles built from the lab manual. Solving a challenge awards its fixed points once (unlimited retries); students see their points, progress and rank. The answer key never leaves the server.

The main admin opens **Admin → Challenges** and clicks **Load starter challenges** (82 lab-manual challenges; safe to click again – existing titles are skipped), or adds/edits/hides/deletes challenges. The same tab shows every student's points (with CSV download); sub-admins see only their own students.

## Live Monitor presence

Under the Live Monitor table, every student who has an exam assigned is listed as **Active**, **Idle** (no mouse/keyboard/touch for N minutes – choose 1/2/5/10/15 min) or **Offline** (no ping for ~90 s or logged out).

## Live presentations

Admin → **Presentations** tab: upload a `.pptx` or `.pdf` (converted to slide images in your browser, then uploaded), press **Start**, and flip slides with Next/Previous or the arrow keys. Students' screens show a full-screen "LIVE" slide that follows yours instantly (Socket.io, with a 20s polling fallback). Students have no navigation controls. If a student has an exam open, they get a "Back to exam" button and a floating "Live presentation" pill instead of being locked out.

- The main admin's presentation goes to **all** students; a sub-admin's goes to **their own** students only.
- One live presentation per presenter; starting another ends the previous one.
- PDF export gives the most faithful slides; PPTX rendering is best-effort (some effects/fonts may differ).
- Slides are stored in MongoDB (~100–300 KB each). Delete old decks to free space on the Atlas free tier.
- API: `/api/presentations` (see `server/routes/presentations.js`). No seed or migration needed.

## Submission PDF reports (front page + evaluation + code)

For each submitted exam the admin portal can produce a PDF with: the college front page (modelled on the "Higher Order Assessment" sheet), the **evaluation schema** with marks, the per-test-case results, and the submitted code (line-numbered, one section per file).

- Per student: **Submissions → PDF** (or *Download PDF report* inside View).
- Whole contest in one PDF: **Exams tab → Submission PDF reports** (enter the title prefix, e.g. `Brochure Contest`).
- Sub-admins only get their own students' reports.
- Evaluation schema for the Brochure Contest (auto-score out of 100 converted to **40**): Coding 20 (checks 1-10), Design 10 (CSS font/gradient/radius/shadow/hover), Content & credits 6 (footer, topic, name), Layout & responsiveness 4 (flexbox, @media). Defined in `server/utils/rubric.js`; any exam can get its own via `PUT /api/admin/exams/:id/rubric`.
- Course details on the front page (faculty, AY, course code...) are constants at the top of `server/utils/reportPdf.js` (override with `REPORT_*` env vars).
- New dependency: `pdfkit` (installed automatically on deploy).

## Extra time that starts on resume

Exams tab → Submissions → **+1 hr on resume** (for submitted or in-progress students). The exam is reopened immediately, but the extra hour only starts counting when the student clicks Resume. API: `POST /api/admin/assignments/:id/grant-time {minutes}` (default 60).

## Assignment Tracker (live)

Admin → **Assignment Tracker**: a live name list (register number, name, class, status, score /100, marks /40, violations, time left) for exams whose title starts with the given text (default "Brochure Contest"), sorted by register number. Filter by class / status / name; download CSV or a PDF name list. Refreshes every 10 s and instantly on student heartbeat / status / violation events. Sub-admins see only their own students. API: `GET /api/admin/tracker?prefix=...`, `GET /api/admin/tracker/namelist.pdf`.

## Register numbers

Students have an optional `register_no` (e.g. 814726104001). It is shown and searchable in **Students** (search box + column), the Assignment Tracker and the PDF reports, and a student can log in with it instead of their username. Bulk-set (main admin): `PUT /api/admin/students/register-numbers {rows:[{id|username, register_no}]}`; also accepted by `POST /api/admin/students`.

## Output screenshot in PDF reports

Each report now has an **Output (rendered web page)** page between the evaluation and the code. The page is rendered in the *admin's browser* (hidden iframe with scripts disabled, then screenshotted) and uploaded, so the server never runs student code. It happens automatically when you click **PDF** (per student) or **Download all submissions (PDF)**: any submitted student without an up-to-date screenshot is captured first (about 2-3 s each), re-submissions are detected and re-captured. Untick "include rendered output" to skip. Long pages are capped at 2400 px tall and shrunk to fit at most two report pages. Static HTML/CSS is rendered faithfully; JavaScript-driven content is not (scripts are not run), and external images that block cross-site loading may be missing.

## Faculty on reports

The report's "Faculty Handling" line shows the faculty each student is assigned to (Students tab → managing admin). Set how a faculty name prints under **Admin Requests → Name on reports → Edit** (e.g. `Mr. A. Sendhooran, AP/CSE`); blank uses the account's full name. Students with no assigned faculty fall back to the default line in `server/utils/reportPdf.js`.

## Events (Bug Hunt)

A new **Events** tab for students and admins. The first event is *Bug Hunt – Unit 4 JavaScript*: 15 small web pages, each with 2 bugs (30 marks, 1 per bug fixed, 60 minutes, one attempt).

- **Admin → Events**: main admin presses *Load "Bug Hunt – Unit 4 JavaScript"* once, then *Open to students*. *Results* lists each student (register no., class, marks); per-student **PDF** and **Download all reports (PDF)** (score list + every student's front page, question-wise evaluation and submitted code). *Reset* deletes an attempt so the student can retake. Sub-admins only see their own students.
- **Student → Events**: pick the event, fix the code in the editor (live preview, autosave, timer), *Submit all*; the result (bugs fixed / not fixed per question) is shown instantly. Time-out auto-submits.
- Grading is static (`server/utils/eventGrader.js`): rules on the comment-stripped code plus a compile-only syntax check. Student code is never executed on the server. Solutions/rules are never sent to students. Questions live in `server/data/bugHuntEvent.js`.

## Lab Exam (one question per student)

Admin → **Practical Exam** tab (main admin): enter the class (default `CSE A`), duration (default 180 min) and press *Create Lab Exam for this class*. Every student gets their own exam `Lab Exam – Q<n>` with a different question from the 97-question bank (`server/data/labQuestions.js`, text in `labQuestionText.json`); re-running only adds students without one. *Download question allotment (CSV)* lists who got which question.

- Marking schema (100): Aim & Procedure 20, Viva-Voce 10, Record 10 (faculty) + Program 30 and Output & Results 30 (auto, from test cases). Shown in the Instructions window, which opens automatically when the exam starts.
- Students press **Self-evaluate** any time to see which program/output test cases pass and the auto marks (labels only, never the expected answer). Final auto-grading runs on submit.
- Proctoring is on by default. *Enable/Disable for all* in the card switches every Lab Exam at once (applies the next time a student opens their exam).
- PDF reports: Exams → Submission PDF reports → prefix `Lab Exam` (front page with the allotted question, schema, test cases, code). Faculty-awarded marks are not entered in the LMS; the report shows the auto part.

## Practical Exam & activity log (update)

The Lab Exam is now called **Practical Exam** (`Practical Exam – Q<n>`; older "Lab Exam" titles are still recognised by the proctoring switch and reports). The Instructions window shown at the start lists the marking schema **and the program/output test cases**.

**Activity log** (all exams, always on, even with proctoring off): the student's browser silently records leaving the exam tab/window (with how long), window focus loss, copy/cut/paste, fullscreen exits, dev-tools shortcuts and connection loss. It never warns or locks; it appears as the *Activity Log* section of every PDF report (and as JSON at `GET /api/admin/assignments/:id/activity`). Browsers do not let a web page see *which website* was opened in another tab - only that and for how long the student left.

**Live tracking (Practical Exam tab):** a board that refreshes every few seconds shows each student's status (Working / Away from tab / Offline / Submitted / Not started), time left, live test cases passed and auto marks (run on the autosaved code), times left the tab and total away time, copy/paste counts and violations. "Code & activity" opens the latest saved code and the activity timeline. Works with proctoring on or off.
