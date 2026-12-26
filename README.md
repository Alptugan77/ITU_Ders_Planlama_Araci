# İTÜ DEPAR — Course Planning Tool

[Türkçe](README.tr.md) · **English**

İTÜ DEPAR (**DE**rs **P**lanlama **AR**acı, "course planning tool") helps
undergraduate students at Istanbul Technical University (İTÜ) build **this
term's timetable** and a **plan all the way to graduation**. Alongside the
major, it supports **double major (ÇAP)** and **minor (yandal)** programs.

**Web version:** <https://alptugan77.github.io/ITU_Ders_Planlama_Araci/>
(nothing to install, works on phones too). Supports **Turkish** and **English**
via the top-bar language switch (`EN` / `TR`).

![Weekly timetable view: a suggested clash-free timetable, the term summary and the registration buttons](docs/ekran/haftalik-program.png)

<sub>Screenshots are taken from a <b>fictional</b> sample student built with
`make vitrin`; they belong to no real person.</sub>

> [!IMPORTANT]
> This tool is **for information only** and is not an official İTÜ tool.
> Check registration decisions with your academic advisor and with OBS (the
> university's student information system). The tool never registers
> courses for you and never asks for your OBS password. Registration itself
> is done by the student in Kepler.

---

## Contents

1. [Why DEPAR?](#why-depar)
2. [Quick start](#quick-start)
3. [Features](#features)
4. [Core principle: uncertainty is shown, never hidden](#core-principle-uncertainty-is-shown-never-hidden)
5. [Ways to use it](#ways-to-use-it)
6. [Installation (local version)](#installation-local-version)
7. [Commands](#commands)
8. [Configuration](#configuration)
9. [Data sources and updates](#data-sources-and-updates)
10. [Privacy and security](#privacy-and-security)
11. [Architecture](#architecture)
12. [Tests and quality checks](#tests-and-quality-checks)
13. [Publishing the web version](#publishing-the-web-version)
14. [Contributing](#contributing)
15. [Disclaimer and license](#disclaimer-and-license)

---

## Why DEPAR?

Following the curricula of more than one program at once is hard to do by
hand. A student has to answer all of these together:

* Which course counts toward which program, and which prerequisites are met?
* Can a clash-free timetable be built from the sections open this term?
* Does the plan exceed the term credit limit or fall below the double-major
  per-term credit floor?
* In which term will I graduate, and what happens if I fail a course?

İTÜ DEPAR computes these from the curricula, course catalog, section data
and regulations published on OBS. Every assumption behind a result is stated
next to it. Personal data (transcript, grades, preferences) stays in the
user's browser or on their own computer.

## Quick start

On the web version, three steps are enough:

1. **Program and term.** In *Bölüm, yarıyıl, notlar* (program, term, grades),
   pick your major and current term; add your double major or minor if you
   have one.
2. **Courses you have taken.** The **Plandan işaretle** (mark from plan)
   window lists your curriculum term by term; tick the courses you have
   passed. To use your real grades, paste your OBS transcript into
   **Transkript yapıştır** in the same window. A course without a grade is
   counted as DD.
3. **Suggested timetable.** The tool suggests a few weekly timetables
   (Öneri 1, 2, 3). Save the one you like, then enter the CRNs from the
   **Kayıt günü** (registration day) list into Kepler.

The in-app **Kılavuz** (guide) button explains every feature, with buttons
that take you to the relevant view. Every tool (empty classrooms, summer
school planner, transfer matching, internal transfer chances and more) is
listed in the **Araçlar** (tools) view, and `Ctrl+K` / `⌘K` finds any of
them by name. New users start with a simple menu; **Tüm araçları göster**
(show all tools) at the end of the menu brings back the rest.

## Features

### Every day: Today and the search box

* **Today.** Once a timetable is saved, the site opens here during the term:
  the next class and its room, attendance buttons, things to do, exams and
  deadlines, your registration day, the canteen menu and the latest Student
  Affairs announcements.

  ![Today view: next class, the ask box, today's classes, the canteen menu and upcoming exams](docs/ekran/bugun.png)

* **Ask a question.** The search box (`Ctrl+K`) answers everyday questions
  from your own data, in Turkish or English: "yarın ne dersim var", "can I
  take MAT 210", "what average do I need for a 3.00 GPA", "do my finals
  clash", "what should I take next term", "where is EEB". Answers come from
  fixed rules, not an AI model, and nothing you type leaves the device. If a
  question has no answer yet, a button lets you suggest it.

### This term's timetable

* **Clash-free timetable suggestions.** Open sections, prerequisites,
  quotas, the term credit limit and the critical path are weighed together
  to build weekly timetables. Suggestions can be compared side by side, each with a small week view
  and a line-by-line diff against the timetable you are viewing (added,
  dropped and moved courses).
* **Timetable preferences.** Earliest class time, free days, campus changes,
  online sections and instructor preferences affect the ranking of
  suggestions without ruling any out. Their effect can be previewed before
  saving.
* **Locking and busy hours.** A course can be locked to a specific section
  or time range; no class is placed in hours kept free for work, an
  internship and so on.
* **Section details on the timetable.** Building and room, full sections or
  sections with only a few seats left, online classes, and back-to-back
  classes on different campuses are marked. A full section can be swapped
  for an open one in one tap.
* **Term difficulty and "Dönemi hafiflet" (lighten the term).** An estimated
  term difficulty out of 10 is computed from past grade distributions, the
  number of courses, credits and ECTS. When a term is heavy, the tool
  suggests which course to drop to lighten it most without delaying
  graduation.
* **Equivalent courses without a petition.** Courses that are officially
  equivalent to a course in your plan, and whose section is open to your own
  program (major, double major or minor code), are offered as candidates and
  count in place of the planned course. Renamed courses (for example old BLG
  codes and their new BBF counterparts) are recognised through their aliases.
* **Equivalence suggestions, including course + lab pairs.** Passed courses
  with the same name and credits as an unfinished plan course are suggested
  as equivalences. Two passed courses can also be suggested together when
  they add up to one plan course (for example Physics I + Physics I
  Laboratory = a 5-credit Physics I): same name, one of them a lab, and
  matching total credits and ECTS. Nothing is applied without your tap.
* **Make-up exam sections.** Sections whose teaching method is "Ek Sınav"
  (extra exam) are shown separately, as regulations describe them: exam
  rights without class hours.
* **Final exam schedule.** Below the timetable, the final exams of the
  chosen sections are listed in date order with day, time and room, taken
  from the schedule İTÜ publishes on OBS. Exams are tied to the CRN, so the
  list follows a section change. Rooms not yet announced are shown as
  such, and **Takvime aktar** adds the exams with their real dates. On
  phones the list starts folded.
* **Live seat counts.** On the website, **Güncel kontenjanı al** (get
  current seats) downloads the seat file that İTÜ Helper refreshes from OBS
  every 5 minutes and updates capacity and enrolled counts on every section.
  The button is highlighted on registration and add/drop days. Only that
  public file is downloaded and nothing about you is sent. Sections in your
  timetable that opened or filled are named, and if the file already belongs
  to another term nothing is changed.
* **Empty classroom finder.** Pick a building, a day and a time (it opens on
  "now") to see the classrooms with no scheduled lesson, how long they stay
  free and what comes next. The catalog only knows the term timetable, so
  exams, events and locked doors are unknown; rarely used rooms (mostly
  labs) are marked as possibly locked.
* **Course content from OBS.** A course's window has a folded **Ders
  içeriği** (course content) section with the description, the 14 weekly
  topics, textbooks and homework from the OBS course catalog form (in
  English when the interface is in English). Weekly study shows the OBS
  topic for any week where you haven't written your own.
* **Saving and sharing.** Timetables can be saved as Plan A, B, C. The
  **Kayıt günü** list gathers the CRNs to enter into Kepler and opens
  offline too. A timetable can be exported as a calendar file (`.ics`; it
  also carries upcoming academic calendar days: start and end of classes,
  holidays, finals, registration, add/drop and withdrawal, with a reminder
  the day before each registration date), an
  image (PNG, with theme and phone layout options), an advisor summary or a
  shareable link. The courses you registered in are entered in one window
  (**Bu dönem aldığınız dersler**, "courses you take this term"): by code,
  name or CRN, or by pasting the list copied from OBS.
* **Compare with a friend.** Paste a friend's shared link (or their CRNs)
  into the **Bağlantı** dialog to see the sections you share, courses you
  both take in different sections (with a one-tap switch to theirs), and
  the daytime hours when neither of you has class. Nothing is saved and
  your timetable stays as it is.
* **Next class on the phone.** On phones, the day's next class and its room
  appear above the timetable.
* **ITU academic calendar.** For 2026-2027 the calendar file ends with the
  term and skips the breaks, the next-class line says when there are no
  classes (break, finals), and **Kayıt günü** lists the upcoming spring
  registration days. Terms without a calendar keep the old estimated dates.
* **New term card.** When a new term starts, the app lists the courses from
  last term's saved timetable that still have no result, lets you enter
  their grades in place, and offers to move your term number on (for
  example 5 to 6). Nothing changes until you confirm. Saved timetables are
  kept per term, so last term's CRNs never open as this term's timetable.
  At the end of a term the card becomes a three-step path: last term's
  grades (PDF or pasted transcript), the new semester number, then the new
  term's timetable. While finals are still running it says when grades are
  expected.
* **Attendance tracker.** The **Devam takibi** view lists every class of your
  saved timetable (or the current one) by date, taken from the academic
  calendar with holidays skipped. Mark each class as attended, absent or not
  held, or use the "today" strip; each course shows its attendance rate and
  how many absences you have left before ITU's limit (70% for courses, 80%
  for labs and workshops, adjustable per course). Records stay in your
  browser.
* **Personal deadline calendar & workload alerts.** Track midterms, assignments,
  labs and projects or bulk-import them from CSV/text. Same-day clashes and
  heavy weeks are flagged, and weights can be sent straight to the grade scenario.
* **Withdrawal (`W`) simulation & Ayazağa walk alerts.** Preview how
  withdrawing from a course affects term load, prerequisite chains and graduation
  timing, and spot tight walking transitions between consecutive Ayazağa
  buildings.
* **Plan tags, elective wishlist & multi-friend free slots.** Tag and annotate
  saved timetables, bookmark electives in a wishlist, store per-course Ninova
  links/notes, and intersect schedules across multiple friends to find shared
  free hours.
* **Bilingual command palette (`Ctrl+K`), lock-screen wallpaper & instant CRN
  peek.** Search courses, views and tools in either English or Turkish, export a
  `9:19.5` phone wallpaper or printable A4 term summary, and view/copy your saved
  CRNs immediately while the web runtime finishes loading.
* **%30 / %100 English credit ratio & Senior Design / internship gates.** Track
  completed, current-term and roadmap-projected English-course credits against
  İTÜ regulation Art. 14/4 and 31/1 thresholds (`30%` / `100%`), check `95`-credit readiness for Senior
  Design (`4901`/`4902`), log mandatory internship workdays with browser sync, and
  spot summer-school vs. internship overlaps on the roadmap.
* **Kepler Battle Mode, fill-velocity hints & `make watch` snippets.** Sort CRNs
  by seat scarcity, copy tab-separated CRN sequences for Kepler boxes, switch to
  clash-free same-course or same-pool backup CRNs in one click, inspect section
  fill-velocity badges, and copy `settings.toml` `izleme = [...]` + `make watch`
  commands directly.
* **Multi-campus transit matrix & internal transfer simulator.** Check realistic
  M2 Metro / Marmaray / Teleferik transit thresholds across Ayazağa, Maçka,
  Taşkışla, Gümüşsuyu and Tuzla, and simulate intra-university transfer credit
  transferability and required term GPA across İTÜ undergraduate curricula.
* **Internal transfer chances.** Enter your university entrance (YKS) score and
  the tool computes your evaluation score for every İTÜ program with the
  directive's formula (0.40 × score / target's cut-off in your exam year + 0.60
  × GPA on the 100-point scale) and compares it with past years' cut-offs.
* **FYK petition draft generator & zero-knowledge encrypted QR sync.** Generate
  printable Turkish FYK petitions citing regulation articles (with memory-only
  name/ID fields), and transfer transcripts, timetables and browser state
  between devices locally via WebCrypto `AES-GCM` (`#sync=`) links and pure-JS
  QR codes.
* **Week-by-week study organizer for saved courses.** Attach whiteboard photos,
  slide screenshots, PDFs, code snippets and study notes to each saved course
  (`General / Syllabus`, `Weeks 1–14`, `Midterm prep`, `Final prep`) via file
  picker, drag-and-drop or clipboard paste (`Ctrl+V`), with status tracking,
  in-app image/code preview and unified v2 offline/IDB archive backup.
* **Corequisite (lecture + lab) enforcement, final study planner & group sync.**
  Explicit corequisite pairs (`Eşzamanlı`) are ranked and kept together in
  schedules and roadmaps, with a one-click add guard when one part is missing;
  final exam crunch spacing can be ranked as a preference and exported as a
  day-by-day study plan (`.ics`); and friend comparisons suggest clash-free
  common sections for shared courses.
* **GPA recovery strategy, graduation audit, prerequisite What-If & study deck.**
  Rank course retakes by credit-weighted GPA impact toward a target average, run
  a unified graduation readiness checklist (curricula, English credit ratio, GPA
  thresholds, conditional grades, internship), test pass/fail what-if scenarios
  on the prerequisite tree, study SM-2 flashcards, track weekly study hours
  with Pomodoro timers, and share zero-PII course study packs.

### Progress and graduation plan

![Roadmap view (dark theme): estimated graduation, the course that would change it, and the term-by-term plan](docs/ekran/yol-haritasi-gece.png)

* **Progress panel.** The major and the second program are tracked
  separately, with a term strip and the remaining slots. The state reached
  once this term's courses are completed is shown too.
* **Graduation roadmap.** Remaining courses are placed into terms taking
  into account prerequisite order, the term credit limit, the term in which
  each course is offered, weekly hour availability and the double-major
  per-term credit floor. Each program's estimated graduation term is
  compared with the planned one and with the maximum study period. The
  longest prerequisite chain is shown as well. Time clashes are checked in
  every term: same-season terms use this term's sections, and the other
  season uses last year's sections from the archive (for example the
  2025-2026 spring sections while the spring schedule is not out yet). The
  same sections also tell which semester a course is offered in when no
  curriculum says so.
* **Roadmap priority.** Students with a second program get two settings:
  *"Programları birlikte en kısa sürede bitir"* (finish both programs as
  soon as possible) and *"Anadala öncelik ver"* (prioritise the major). The
  roadmap is built with several placement orders and the best one for the
  chosen goal is shown; the other setting's result is given for comparison.
  The setting also affects this term's suggestions.
* **Scenarios and planning load.** The maximum credits per term (any value),
  terms to leave empty (Erasmus, internship) and the number of hard courses
  per term can be changed to see how graduation moves, without saving.
  A realistic credit value can be saved as the **planning load**; the
  roadmap, the failure risk and double-major options all use the same load.
  For a credit value above the current limit, the GPA the regulation
  requires is stated. Empty terms can be saved too: the roadmap, the "if
  taken this term" estimate and double-major options then leave those terms
  without ITU courses.
* **Exchange (Erasmus) term.** For a term saved as empty, the courses of the
  learning agreement can be entered: the course at the host university, its
  ECTS and the ITU plan course or elective pool it replaces. The roadmap
  counts the matched course as recognised in that term, keeps it out of
  earlier terms and opens its follow-up courses afterwards. The panel shows
  the term's ECTS total against a full 30-ECTS term and flags rows whose
  ITU course is already passed or not in the plan. Recognition is still the
  department committee's decision.
* **Saved timetable check.** When the data is refreshed (daily during
  registration week, or when a new term's sections come out), the saved
  timetable is compared with the new data: removed sections, changed times,
  full sections, new clashes and CRNs that now belong to another course are
  listed at the top, with sections of the same course that still fit your
  timetable. One tap swaps the CRN.
* **After grades come in.** Entering grades (by hand, pasted or from the
  PDF transcript) shows what changed in one note: newly passed and failed
  courses, changed grades, estimated GPA, completed credits, the term credit
  limit and the estimated finish term for each programme. Failed courses go
  back into the suggestions and the roadmap is rebuilt.
* **English interface.** An EN / TR button in the header switches the whole
  interface to English: every view (timetable, courses, roadmap, progress,
  credits, tiers, applications, guide), the dialogs, the advisor summary, and
  the calendar file and timetable image you download. Course, instructor and
  building names stay as they are. The choice is kept in the browser.
* **ECTS in the roadmap.** Each course shows its ECTS next to its credits,
  and each term shows its ECTS total. A course whose ECTS is unknown is not
  guessed; the total then reads "at least".
* **Possible weekly timetable for a future term.** A future term in the
  roadmap has a "possible weekly timetable" button. It places that term's
  courses on a week grid using this term's sections if the term is in the
  same season, otherwise last year's archived sections for that season.
  Busy hours are respected; courses with no clash-free section or no known
  times are listed separately. It is an estimate: sections and CRNs change.
  A course with no known times is replaced by an official equivalent that
  has known times, if one fits; the grid and the note show which course it
  stands in for.
* **Pinning a course to a term.** Any course in the roadmap can be moved to
  a chosen future term from the menu beside it. The pin is saved, the rest
  of the plan is rebuilt around it, and anything the move breaks (the course
  is not offered that season, a prerequisite or credit threshold is not met
  yet, the term goes over the credit limit, the pinned courses clash) is
  listed under the course and the term.
* **Decision support.** "Courses that would bring graduation forward if
  taken this term" (including which course in the timetable they would
  replace), a "taken in summer school" estimate and "how much graduation is
  delayed if this course is failed" (failure risk).
* **Summer school planner.** Candidates come from the roadmap's next terms
  and are checked against the İTÜ Summer School Regulation (Official
  Gazette 14.06.2025): prerequisites met, no graduation or design project,
  at most 12 credits per summer, at most 9 credits from other universities
  over the whole degree, credits at least İTÜ's, the other program's base
  score at least yours, and nothing below a CC equivalent. It shows whether
  a course has opened in past summers and drafts the petition for a course
  taken at another university, with no personal data filled in.
* **GPA target and grade scenario.** The minimum term average needed to stay
  above thresholds (continuing the double major, graduation, the next credit
  tier), and the estimated GPA for a given set of end-of-term grades.

### Regulations and applications

* **Regulation checks.** Term credit load (Undergraduate Regulation,
  Article 17), academic standing (the watch list of Article 21: GPA below
  1.80 in years 1–2, 1.90 in year 3, 2.00 in year 4; at most 18 credits
  while on it), GPA thresholds, the credit requirement for the graduation
  project and the double-major per-term credit floor are checked. Thresholds
  are not hard-coded; they are defined with their sources in
  `config/kurallar.toml`. The English credit ratio, senior design and
  internship rules were checked against the current regulation text in
  December 2026 (Art. 14/4, 15/1-c, 15/5, 18/1 and 31/1); a rule that could
  not be verified says so and cites its articles.
* **Application eligibility.** The double-major and minor programs you can
  apply to, the courses that already count in each, and the estimated
  graduation term for each double-major option are listed. The **Bu dönem
  uyan** (fits this term) column shows how many of each program's courses
  are offered this term, have their prerequisites met and have a section
  that doesn't clash with your current timetable, and the list can be
  sorted by it.
* **Transfer and DGS course matching.** Students who came through lateral
  transfer or DGS paste their previous courses (code, name, credits, grade,
  year). Each is matched to a major plan course by name (Turkish or
  English) and code, and every match can be changed by hand. The checks
  follow İTÜ's exemption and adaptation directive: the grade conversion
  table, at least CC, credits at least İTÜ's, the ATA/TUR exceptions,
  associate-degree courses never counting for MAT/FİZ/KİM/İNG, the
  five-year limit and exempt credits capped at half the plan. The result
  shows exempt credits, credits covered per semester and an estimated
  starting semester. The input stays in the browser.
* **Courses you cannot take.** Why a course cannot be taken (prerequisite,
  quota, section closed to your program, not offered this term, credit
  threshold) is shown clearly, with the course name.
* **Prerequisite map.** The courses of your major and of the double major or
  minor in tiers, with lines from each course to the ones it opens, on the
  phone as well. Pressing a course leaves only its chain. Each tier shows the
  earliest term it can be taken in. *Dönemler* lists the same courses term by
  term: the major by the semesters of its plan, electives included.
* **Advisor summary.** A one-page printable summary for an advisor meeting:
  this term's timetable and CRNs, credit and GPA checks, estimated
  graduation and the actions that need a petition.

### Data and monitoring

* **Past grade distributions and estimated difficulty.** Pass rates and an
  estimated difficulty are computed from the letter-grade distributions OBS
  publishes. This is guidance only.
* **Quota watch.** You get a notification when a seat opens in a course you
  picked (`make watch`). On macOS the watch can run in the background.
* **Change report.** New courses and filled quotas between two data updates
  are listed.
* **Fresh data during the term.** The website's catalog is republished
  whenever İTÜ Helper's sections change: daily during registration season
  (enrolled counts included), weekly otherwise. A new term's sections (for
  example spring in January) are picked up automatically.
* **Seat history archive.** During spring registration and add/drop
  (26 January – 12 February 2027), seat counts are saved every 30 minutes to
  a separate `kontenjan-arsivi` branch, so later terms can show how fast a
  section filled. Only CRNs and counts are stored.
* **Data source alarm.** A weekly check probes every outside source (İTÜ
  Helper files, the live seat file, OBS pages, the academic calendar, the
  archive). When one changes shape or stops answering it opens a GitHub
  issue, and closes it once everything is green again.

### Interface

* Views are grouped in a side rail on desktop and a bottom tab bar on
  phones: *Bu dönem* (this term: weekly timetable, courses you can and
  cannot take, saved timetable, recent changes, attendance, weekly study,
  deadlines), *Mezuniyet* (graduation: progress, roadmap, credit and grade
  thresholds, equivalences, applications, prerequisite tiers), *Araçlar*
  (tools), *Ayar* (settings) and *Yardım* (help). Attendance, weekly study
  and deadlines show only in the weeks they are useful, unless they already
  hold your entries.
* **Tools view and related tools.** The **Araçlar** view lists every tool
  in one place, grouped by when it helps: registration week, during the
  term, graduation and applications, data and devices. The end of each view
  shows the tools that belong to it, for example summer school, transfer
  matching and Erasmus under Applications.

  ![Tools view: every tool grouped by when it helps](docs/ekran/araclar.png)

* **What's new.** Returning users see a one-line strip listing features
  added since their last visit; the full list opens in a window with a
  button for each tool.
* **Report a bug or suggest something.** A footer button prepares a GitHub
  issue (or text to copy) with technical details such as the open view, the
  browser and recent errors. It never includes grades, courses, CRNs or
  any other personal data.
* **Phones.** The timetable is on the first screen, only one notice shows at
  a time, and the finals list starts folded.
* **Opens right away.** The page shows your last saved state at once and the
  calculator gets ready in the background (a small card shows its progress).
  You can already choose or change things; they are applied when it is ready.
  Calculations run in a web worker, so the page stays responsive.
* Light and dark themes; the system setting is followed and can be changed
  with the **Tema** button. Colour contrast was chosen by measurement.
* Keyboard use, screen reader labels and the reduced-motion preference are
  supported.

## Core principle: uncertainty is shown, never hidden

The tool tells students about their graduation plan, and a wrong positive
result can do real harm. So every component follows one rule: **something
unknown is never shown as if it were known.**

| Situation | What the tool does |
|---|---|
| A threshold not verified against the regulations | Marked with ⚠, not presented as fact |
| A requirement that cannot be computed (e.g. class rank) | Stated as "cannot be checked here"; not counted as met |
| A course without a grade | The worst case (DD) is assumed |
| An equivalence inferred from similar names | Only suggested; never applied without the user's approval |
| A rule that rules out a course | Shown with its reason |
| A prerequisite naming a course missing from the catalog | Reported as a separate category |
| Assumptions about future terms | Listed openly above the roadmap |

The computed GPA is an **estimate**; the official average is the one on OBS.

## Ways to use it

| | Runs in | Data stored in | Requirements |
|---|---|---|---|
| **Web version** | Browser (Pyodide) | The user's browser (IndexedDB) | None |
| **Local version** | The user's computer | `data/user.sqlite3` | Python 3.11 or later |

The web version runs **the same Python engine** as the local version, on
WebAssembly, so the two never disagree in their results. The only difference
is data updates: fetching from OBS is done only in the local version; the web
version uses the catalog published with the site.

<img src="docs/ekran/telefon.png" alt="Weekly timetable on a phone: the next class and the bottom tab bar" width="260" align="right">

**Add to home screen.** The web version can be added to a phone like an app:

* on iPhone, in Safari: **Share → Add to Home Screen**;
* on Android, in Chrome: **⋮ → Add to Home screen** (or **Install app**).

The shortcut opens with its own icon and without the address bar. Once
opened, it also works without a connection.

<br clear="right">

## Installation (local version)

Python 3.11 or later is required.

```bash
git clone https://github.com/Alptugan77/ITU_Ders_Planlama_Araci.git
cd ITU_Ders_Planlama_Araci
make setup            # virtual env, dependencies and sample config files
```

Then set up your programs and fetch the data:

```bash
make programs                  # lists double-major/minor plans and their IDs
$EDITOR config/settings.toml   # major and second program
make refresh                   # catalog, curricula and sections (OBS)
make app                       # opens the interface in the browser
```

The transcript can be entered term by term from the **Plandan işaretle**
window, or loaded by pasting the text copied from OBS.

## Commands

| Command | What it does |
|---|---|
| `make app` | Opens the editable interface with a local server |
| `make ui` | Builds a single-file static report that needs no server |
| `make refresh` | Updates the catalog, curricula and sections from OBS |
| `make offline` | Rebuilds the database from the İTÜ Helper data on disk, without network |
| `make all-plans` | Fetches every program's double-major/minor plans and official equivalences (slow; once a term is enough) |
| `make notdagilimi` | Fetches letter-grade distributions of past terms |
| `make finaller` | Fetches the final exam schedule (also part of `make refresh`) |
| `make havuz-dersleri` | Fills in the name, credits and ECTS of elective pool courses missing from the catalog (OBS) |
| `make programs` | Lists double-major/minor plans and their IDs (`T=yandal` for minors) |
| `make basvuru` | Lists double-major/minor programs you can apply to |
| `make suggest` | Lists candidate equivalences (course taken = course in plan) |
| `make student` / `make transcript FILE=x` | Sets up the student record and a transcript template / loads passed courses |
| `make recommend` | Prints timetable suggestions on the command line |
| `make progress` | Prints the progress panel on the command line |
| `make changes` | Reports the changes between the last two updates |
| `make watch` | Starts the quota watch |
| `make watch-kur` / `watch-durum` / `watch-kaldir` | Installs the watch in the background, shows its status, removes it (macOS) |
| `make status` | Shows a database summary |
| `make site` | Builds the static web version |
| `make vitrin` | Opens the interface with a fictional sample student (`ARGS="--ekran DIR"`: screenshots) |
| `make gizlilik` | Checks whether personal data has leaked into the repo or the site |
| `make tasarim` | Prints the CSS inventory (`ARGS=--denetle`: any value outside the scale?) |
| `make lint` | Runs static code quality checks (`ruff check src tools tests`) |
| `make js` | Checks the interface JavaScript with ESLint and the TypeScript checker |
| `make test` | Runs the test suite and the privacy check |

`make help` lists every command. Less frequent jobs run through
`python -m itucap.pipeline`: `ders-icerik` (course content from OBS catalog
forms), `kaynak-denetle` (data source check), `donem-izle` (new-term and
same-term update decision), `takvim-denetle` (does the academic calendar
cover the term) and `kontenjan-arsivle` (seat archive snapshot).

## Configuration

The files in `config/` can be edited by hand; changes made from the
interface keep the comment lines in the file.

| File | Contents | In the repo |
|---|---|---|
| `settings.toml` | Program choice, current term, credit limit, preferences | No (personal; `settings.example.toml` is the sample) |
| `denklikler.toml` | The user's equivalence and exemption declarations | No (personal; a sample file exists) |
| `kurallar.toml` | Regulation thresholds (GPA, credit load, graduation project, double-major floor) | Yes |
| `katalog-duzeltmeleri.toml` | Fixes for known errors in the OBS catalog | Yes |

Main settings in `settings.toml`:

| Setting | Meaning |
|---|---|
| `anadal_program` | Major program code (e.g. `BLGE`) |
| `second_kind` | Second program type: `cap` (double major), `yandal` (minor), `ikisi` (both) or `yok` (none) |
| `cap_program`, `yandal_program` | Second program codes |
| `donem` | Current term (0: automatic) |
| `cap_baslangic_yariyili` | Term the double major started; sets the per-term credit floor |
| `max_load` | Term credit limit |
| `yol_yuk` | Planning load for the roadmap (0: the regulation limit) |
| `mesgul` | Hours to keep free (e.g. `"PZT 12:30-14:30 iş"`) |
| `kilitli` | Courses locked to a section or time |
| `yol_onceligi` | Roadmap priority: `birlikte` (together) or `anadal` (major first) |
| `yol_sabit` | Courses pinned to a term in the roadmap, as `"COURSE@TERM"` (e.g. `"GEO 401E@202720"`) |

When the regulations change, only `kurallar.toml` needs updating; no code
changes. Every threshold is defined with the article it relies on and
whether it has been verified.

## Data sources and updates

| Source | Used for |
|---|---|
| [İTÜ Helper dataset](https://github.com/itu-helper/data) | Course catalog and prerequisite text; sections (time, room, quota); program and building codes |
| OBS curricula | Major, double-major and minor curricula |
| OBS official course equivalences | Official equivalences between courses |
| OBS grade distributions | Pass rates and estimated difficulty |
| OBS final exam schedule | Exam date, time and room of each section; refreshed twice a day before and during finals |
| İTÜ Mobil menu service, Student Affairs website | Canteen menu and announcements in Today (daily) |
| [ITU course schedule archive](https://github.com/keepdying/itu-web-archive) (MIT) | Last year's sections for the other season (roadmap time clashes) |
| İTÜ Helper seat file (refreshed from OBS every 5 minutes) | Live seat counts on the website and the seat archive |
| OBS course catalog forms | Course description, weekly topics, books and homework |
| İTÜ academic calendar | Term dates, holidays, finals and registration days |
| İTÜ internal transfer results and YÖK Atlas base scores | Past cut-offs for internal transfer chances (aggregated, no personal data) |

Data is fetched from public sources, with a pause between requests. During
registration week, running `make refresh` a few times a day makes the change
report (`make changes`) useful.

If one step of a refresh fails, the rest still run and the old data for
that source is kept. `make refresh` ends with a per-step report, and the
app's header names any source that could not be updated and how old its
data is.

## Privacy and security

* **Your personal data never leaves the browser on the web version.** All
  computation runs locally via Pyodide; grades, transcripts, and client
  preferences stay on your device and are sent nowhere. Pyodide and the
  fonts are self-hosted with the site rather than fetched from third-party
  CDNs. Only the published GitHub Pages build includes cookieless
  **Cloudflare Web Analytics** to measure anonymous aggregate traffic (it
  never reads grades or catalog data, and is absent from local `make app`
  and `make ui` outputs).
* **Backing up your data.** On the web version, data lives only in the
  browser you use. It is lost if browser data is cleared or you change
  devices. A file saved with **Yedek indir** (download backup) in settings can
  be restored on a new device with **Yedekten yükle** (restore from backup).
* **Offline use.** Once opened, the web version also opens without a
  connection; the date of the data is shown on screen.
* **Local version.** Personal data is kept only in `data/user.sqlite3`;
  client preferences, attendance, personal deadlines, course notes, and GPA
  scenarios are also synced to its `user_kv` table so switching local server
  ports never drops client settings. The `data/` folder is excluded from
  version control, and the local server is only reachable at `127.0.0.1`.
* `data/itucap.html`, built by `make ui`, contains your grades; do not
  share it.
* The tool never asks for your OBS password, never signs in to OBS and never
  registers courses.

## Architecture

```
src/itucap/
  sources/       OBS and İTÜ Helper data collectors
  http.py        rate-limited HTTP client and raw response archive
  pipeline.py    command line and data update steps
  config.py      config files and paths
  db.py          database connection (schema.sql, schema_user.sql)
  student.py     student record and transcript
  declared.py    the user's equivalence and exemption declarations
  normalize.py   course code, pool label and time normalisation
  prereq.py      prerequisite parser and grade scale
  rules.py       filling plan slots, equivalence closure, plan progress
  sequence.py    prerequisite tiers (critical path)
  recommend.py   candidate scoring and clash-free timetable search
  policy.py      regulations: credit load, GPA thresholds, credit requirements
  yolharitasi.py multi-term graduation plan
  notlar.py      grade distributions and estimated difficulty
  finaller.py    final exam schedule (parsing and lookup)
  canli_kontenjan.py  live seat counts from İTÜ Helper
  bos_derslik.py      empty classroom finder
  ders_katalog.py     course content from OBS catalog forms
  yaz_okulu.py        summer school checks and petition draft
  intibak.py          transfer/DGS course matching
  yatay_tahmin.py     internal transfer score and past cut-offs
  not_sonrasi.py      what changed after grades came in
  kayit_denetimi.py   saved timetable check after a data refresh
  pdf_transkript.py   PDF transcript reader
  ceviri.py           English interface strings
  donem_izleyici.py   new-term and same-term update decision
  kaynak_denetimi.py  data source probes
  kontenjan_arsivi.py seat history archive
  takvim_kapsami.py   academic calendar coverage
  progress.py    progress panel
  basvuru.py     application eligibility scan
  discover.py    candidate equivalence discovery
  changes.py     snapshots and change report
  watch.py       quota watch (nobet_servisi.py: macOS background service)
  quality.py     data quality checks (at the end of every update)
  verify.py      report comparing the OBS view with the database
  plans.py       plan resolution (no data-collection dependency, for the web version)
  istek.py       per-request cache
  server.py      application state and endpoint routing
  ui.py          HTML interface generator (page data + template)
  arayuz/        interface CSS (stil.css) and JavaScript (js/NN-topic.js, one script)
  tasarim.py     design system (colour, type and spacing scales)
  fonts/         fonts embedded in the site
  simge/         app icon (home screen, tab; generated by tools/simge_uret.py)
tools/
  site_kur.py            static site builder
  gizlilik_denetimi.py   personal data leak check
  tasarim_envanteri.py   CSS inventory and scale check
  kontrast_olcumu.py     colour contrast measurement
  vitrin.py              sample student for the interface and screenshots
  simge_uret.py          PNG/SVG files for the app icon
  ton_merdiveni.py       measurement of the course colour ladder
  hayalet_onsart.py      prerequisites naming courses missing from the catalog
  kod_gocu_taramasi.py   scan for courses whose code changed
  js_denetimi.py         ESLint and TypeScript check of the interface JavaScript
  ceviri_olcumu.py       English interface coverage
  kaynak_alarmi.py       opens and closes the data source alarm issue
web/
  app.js, sw.js          browser runner (Pyodide, IndexedDB, offline cache)
```

The application state (`server.State`) is shared by two carriers: the local
HTTP server and Pyodide in the browser. Endpoint routing is defined in one
place (`State.dispatch`), so both versions behave the same.

Data is kept in two separate databases: the public catalog
(`reference.sqlite3`) and personal data (`user.sqlite3`). The user's
equivalence declarations count as personal data and are stored only in
`user.sqlite3`.

The reasons behind measured design and rule decisions are in the phase
documents in `docs/` (`docs/fazNNN-*.md`, in Turkish). Each one describes the
request, the measured problem and the change; the matching tests are in
`tests/test_fazNNN_*.py`.

## Tests and quality checks

```bash
make test
```

* The suite has more than 2,490 tests: engine rules are tested against
  small hand-built catalogs, and end-to-end behaviour is tested with the
  sample student in a real browser (Playwright). Browser tests are skipped
  if Playwright is not installed.
* New rules are added only after confirming that the tests fail when the
  code is deliberately broken (mutation check).
* The privacy check (`tools/gizlilik_denetimi.py`) scans the built site;
  publishing stops if it finds a personal equivalence declaration, a local
  file path or student data.
* The design check confirms that the interface uses no value outside the
  design scale.
* `make js` checks the interface JavaScript with ESLint and the TypeScript
  checker, and the translation check confirms that the English interface
  has no Turkish strings left.
* Every pull request runs the suite on Python 3.11, 3.12 and 3.13 (tests
  run in parallel) plus the privacy check.

## Publishing the web version

The web version is published on GitHub Pages. GitHub Pages' free plan only
works for public repositories.

```bash
make refresh
gh release create katalog-$(date +%Y%m%d) data/reference.sqlite3
```

The catalog (about 15 MB) is not committed; the publishing workflow
(`.github/workflows/pages.yml`) downloads it from the latest `katalog-*`
release, builds the site and runs the privacy check before publishing. The
workflow runs on pushes to `main`, on new releases, or when triggered by
hand. Use `make site` to try it locally.

**New-term watcher.** A daily workflow (`.github/workflows/donem-izle.yml`)
compares İTÜ Helper's section file with the published catalog. When the
sections belong to a new term (for example spring sections in January), it
loads them into the latest catalog under the next term code, keeps the OBS
curricula, equivalences and grade data as they are, opens a new `katalog-*`
release if the quality check finds no errors, and starts the publishing
workflow. Run it by hand with `kuru` (dry run) on to see the decision
only. The same check is available locally as
`python -m itucap.pipeline donem-izle`. Within a term the same workflow
republishes the catalog when sections change: daily in registration season,
weekly on Mondays otherwise.

**Other workflows.** `ders-icerik.yml` (by hand) fetches course content
from OBS and publishes a `katalog-*-icerik` release; `havuz-dersleri.yml`
fills elective pool courses missing from the catalog;
`kontenjan-arsivi.yml` archives seat counts during registration; and
`kaynak-denetimi.yml` runs the weekly data source check. A run that
publishes something is always started by hand with `kuru` (dry run) off.

## Contributing

Bug reports and suggestions are welcome. The quickest way is the **Hata
bildir / öneri gönder** (report a bug / send a suggestion) button at the
bottom of the app, which prepares a GitHub issue without personal data.
Please keep in mind:

1. **Don't share personal data.** In a bug report, the error message and the
   steps to reproduce it are enough; no transcripts, grades or files from
   `data/`.
2. **Report regulation changes with their source.** A wrong threshold should
   be reported with the article number; every threshold in `kurallar.toml`
   has `kaynak` (source) and `dogrulandi` (verified) fields.
3. **Read the relevant phase document before changing a rule.** Most rules
   are assumptions that were corrected after measuring against real data.

## Disclaimer and license

This software is not an official tool of Istanbul Technical University and
has no institutional connection to it. Data comes from OBS and İTÜ Helper
and may be wrong or out of date. Confirm registration decisions with your
advisor and OBS.

The software is licensed under the [MIT License](LICENSE).
