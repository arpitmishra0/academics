# App source: one folder per feature

The app is still delivered as **one page** (`app/academics_app.html`), because that is what the APK, the iPhone app and the
website upload use. That file is now **built** from the parts in this folder. Change the parts here, then build.

```
python build_app.py          # the page only (seconds) - then open app/academics_app.html to try it
python build_app.py --all    # page + Android APK + iPhone web app + website upload folder
```
Never edit `app/academics_app.html` directly: the next build overwrites it.

## Where each feature lives

| Folder | What is in it | Screen (`view.html`) |
|---|---|---|
| `shell/` | page top, styles (`base.css`: colours light/dark from the IIT Ashram demo, `screens.css`), header and menu, `ui.js` (icons `ic()`, side menu / phone tab bar with counts `setCount()`, theme, EN/ગુ/हि `tr()`, `toast()` with Undo, `sheet()`), page end | - |
| `attention/` | **Needs attention**: the admins' start page, a to-do list built from the data (leave, substitutes, attendance not taken, absent in a row, score drops, requests, marks missing, low attendance); follow-ups in `DATA.follow` | `view.html` |
| `requests/` | backup class / leave early from students and parents; admins approve or say no | `view.html` |
| `privacy/` | Visibility & privacy switches (`R.vis`, `visOn()`: marks, batch comparison as a band, rank off by default, topics) and parents' consent | `view.html` |
| `core/` | `config.js` (Supabase keys: demo/live), `demo_data.js`, `model.js` (data and save), `migration.js` (older saved data), `dates.js`, `csv.js`, `start.js` (menu switching + start-up) | - |
| `timetable/` | `solver.js` (the timetable search, comfort score, rule check), `timetable_ui.js` (board, replay, leave re-plan), `rules_ui.js`, `data_ui.js`, `rooms.js`, `clashes.js`, `replan.js`, `keep.js` (draft, **Publish**, versions, what changed per batch/teacher), `excel_upload.js` (upload the timetable from Excel/CSV, template) | `view.html`, `rules_view.html`, `data_view.html` |
| `daily/` | `day.js` (**the day engine**: `lessonsOn(date)` = the published week + calendar + that day's changes; substitute candidates), `today.js` (admins' morning board: substitute / cancel / online, attendance taken) | `view.html` |
| `calendar/` | term calendar: holiday (Super Admin), centre closed, test day, event, online classes, extra lecture | `view.html` |
| `attendance/` | one-tap attendance per lecture (teacher today/yesterday, substitute, admins), reports, the learner's own record | `view.html` |
| `notices/` | the notice feed built from the data (timetable changes, day changes, calendar, leave, exams, results, absences, homework due), posted notices, substitute accept/decline | `view.html` |
| `import/` | the institute workbook (`templates/Institute_Data_Templates.xlsx`): import with checks by sheet and row (Super Admin, Data tab; starts the term fresh) and export of the current data in the same layout | card on the Data tab |
| `people/` | `batches.js`, `students.js` (students, parents, Excel/CSV import) | `view.html` |
| `exams/` | `exams.js` (exams, marks, Excel upload, results), `online_import.js`, `answer_keys.js`, `progress.js` | `view.html` |
| `leave/` | teacher leave | `view.html` |
| `topics/` | topics covered | `view.html` |
| `homework/` | the student's homework tracker and day plan | `view.html` |
| `settings/` | settings and choices | `view.html` |
| `home/` | home screen per person | `view.html` |
| `roles/` | `roles.js` (who is signed in as what), `tabs.js` (which tabs each role sees) | - |
| `login/` | sign-in, password, lockout (demo mode) | - |
| `live/` | live mode: Supabase sign-in, load, save | - |

`build_order.txt` lists every part in the order it goes into the page.

## Adding a new feature (example: fees)
1. Make `src/fees/` with `view.html` (its `<section id="tab-fees" hidden>…</section>`) and `fees.js` (a `renderFees()` function).
2. In `build_order.txt`, add `fees/view.html` after the other `view.html` lines (before `shell/script_start.html`),
   and `fees/fees.js` before `core/start.js`.
3. Add the menu button in `shell/header.html`, the tab to the roles that see it in `roles/tabs.js` (`TABS_BY_ROLE`), and
   `fees:()=>renderFees()` to `TAB_RENDER` in `core/start.js`. Anything people should be told goes in `notices/notices.js`.
4. If it keeps data on the server: a table in `backend/supabase/academics_schema.sql` and an entry in `live/live.js`
   (`LV_TABLES`, and `LV_WRITE` for who may write it).
5. `python build_app.py`, try it, then `python build_app.py --all` for the phones and the website.

The build warns if a `.js`, `.css` or `.html` file in `src/` is missing from `build_order.txt`.

## Rules that keep it working
- All the files share one page, so a function in any file can call one in any other. Only code that **runs at once**,
  outside a function (mostly `core/start.js`, data set-up in `core/`), needs the files it uses to come earlier in the order.
- Keep one feature per folder. Shared helpers (`$`, `save`, `DATA`, dates, CSV) stay in `core/`.
- Put a backup copy of a file aside before a big change. The last single-file version before the split is in
  `app/_before_split_backup/`.
