# Next.js 16 + Mantine 9 upgrade

This is the spec for the upgrade. Every phase updates the checklist and notes in its own PR.

## Status

- [x] Phase 0: Baseline (approved December 29, 2026)
- [x] Phase 1: Fix PostCSS (merged December 29, 2026; its look is the current baseline)
- [x] Phase 2: Remove dead files (merged December 29, 2026)
- [x] Phase 3: Replace leftover Mantine v6 props (merged December 30, 2026; its look is the current baseline)
- [x] Phase 4: Next.js 16 and React 19.2+ (merged December 30, 2026; its look is the current baseline)
- [x] Phase 5: Mantine 8 (merged December 30, 2026; its look is the current baseline)
- [x] Phase 6: Mantine 9 (merged December 30, 2026; its look is the current baseline)
- [x] Finish: phase check on a preview, then the summary (December 30, 2026)

## Environment

- The default branch is `master`. Where the spec says "main", read `master`.
- Vercel team `urbanrivers`, project `wildmile`. Production is rangers.urbanrivers.org.
- Every pushed branch gets a preview at `https://wildmile-git-<branch>-urbanrivers.vercel.app`.
- Preview and Development use the database `wildmile_dev`, a copy of production (`test`) on the same
  Atlas cluster. Do not change production's `MONGODB_URI`. Never write to the production database.
- Previews share production's S3 bucket and Resend key. On a preview, do not upload files and do not
  submit the forgot-password form.
- The Claude Code cloud container cannot reach MongoDB, and only some sessions can reach `*.vercel.app`. Use a
  Vercel Sandbox for browser checks, timings and database checks.
- Screenshots contain copied production data and this repo is public, so never commit them.

### Taking screenshots

From a Vercel Sandbox, in a folder with `playwright` (and its Chromium), `pixelmatch` and `pngjs`
installed, next to the files from `docs/upgrades/tools/`:

The scripts accept only branch preview URLs, because other deployment URLs can use the production database.

1. `bash setup.sh <base url>` creates an ordinary test account in `wildmile_dev` (once) and finds record ids.
2. `node shots.mjs <base url> <out dir> <shard>/<of>` captures every page on desktop and mobile, and
   records console errors, page errors and failed requests in `result-<shard>.json`.
3. `node compare.mjs <before dir> <after dir> [diff dir]` lists every page that differs, and every error
   that is new or gone.

Capture the previous state and the new state on the same day, because the data in `wildmile_dev` changes.
The test account has the Admin and Super Admin roles in `wildmile_dev`. A new account needs both, or
`/admin/achievements`, `/admin/filters` and `/admin/migrations` show "Must Login".

Run the capture twice on a new deployment and use the second one. Slow pages such as
`/cameratrap/wildlife` can miss the first capture while the server's cache is cold. If the analytics pages are still
loading in the second one, run a third.

The latest screenshots (`base/`), the test login and the installed tools are in the private Vercel Sandbox
snapshot `snap_0354e64c3a3c3b25132bea485283`, in `/vercel/shots`. Its `README.md` lists the tools, such as the date recorder in
`dates/`, the chart and style comparisons in `p5/`, and one script for the whole phase check in `p6/`. It expires on
January 6, 2027, at 06:37 UTC. After that, capture
the baseline again from a preview of the previous state, and create a test account with a new email.

## Notes for later phases

- **Every phase:** import date pickers from `components/DatePickers.js`, not from `@mantine/dates`. They give `Date` objects,
  or `null` when cleared, and keep the time of the date they replace. `TimeInput` can still come from `@mantine/dates`.
- **Every phase:** open the analytics pages of one preview at a time. In phase 5, too many at once overloaded the database for a few
  minutes, and production uses the same cluster. Production logged no errors then, but it had few visitors.
- **Every phase:** after a push, the preview address first shows Vercel's "building" page, which also answers with status 200.
  Check that the new code is really served before testing.
- **Every Mantine update:** `components/DatePickers.js` uses `PickerInputBase` from `@mantine/dates`, which Mantine exports but
  doesn't document. Check it first, and repeat the date recording (`dates/` in the snapshot).
- **Every Mantine update:** `app/layout.js` holds theme settings that undo changes of Mantine 8 and 9. Check that each still works.
- **Always:** Recharts 3 freezes the data it gets. Never sort or change an array in place after passing it to a chart.
- **Always:** a direct child of `Grid` that is not a `Grid.Col` gets the gap of the grid since Mantine 9.
- **Date recorder:** set `DEP=<deployment id>` when you run only a part of `saves.mjs`. Otherwise every run creates a deployment.
- **Every phase:** Mantine's styles load after our CSS modules on the deployed site, but before them in development
  and in local builds. When a class and a Mantine component set the same property, check the preview.
- **Every phase:** check the CSS and pages that the preview really serves. A passing build does not prove that a
  config change took effect, because Vercel restores the previous build cache.
- **Every Next.js update:** `react-konva` checks the React version at runtime, and app routes use the React that Next.js
  bundles, not the one in `package.json`. Next.js 16.5.3 bundles a React 19.3 canary, so `react-konva` is pinned to 19.3.2. Check
  the bundled version with `grep -o 'reconcilerVersion: "[^"]*"' node_modules/next/dist/compiled/react-dom/cjs/react-dom-client.production.js`.
- **Every phase:** in a server component, import `Link` from `components/Link` to use `component={Link}`. Since Next.js 16,
  `next/link` is a plain function there, and React can't pass it to Mantine. The build only catches this on prerendered pages.
- **Every phase:** `wildmile/vercel.json` sets the build command to `npm run build`, because the Vercel project settings run
  `next build` and skip the `--webpack` flag.
- **Every phase:** `next dev` writes `wildmile/AGENTS.md`. Don't commit it unless the user decides to keep it.
- **Phases 4 to 6:** a Mantine `Portal` without a `target` that wraps a page can leave the page invisible when
  `app/loading.js` shows during the first load. It happened in about 1 of 20 loads of the section maps, so
  load those pages many times when checking them.
- **Later:** the nav is rendered twice on `/cameratrap/analytics/*`, by the root layout and by
  `app/cameratrap/analytics/layout.js`. Both bars sit at the same place, so it looks like one.

## Phase 0 record

Measured on `master` at `5ce4be1`, before any change.

| Check | Result |
|---|---|
| Node | 22.24.0 locally, 22.x on Vercel (from `engines`) |
| `npm install` in `wildmile/` | Passes |
| Production build | Passes on Vercel (Next.js 15.1.11) |
| `npm run dev` | Fails: `cross-env: not found`. Fixed in phase 0 |
| `npm run lint` | Fails: `Failed to load config "next" to extend from`, referenced from the root `.eslintrc`. Not fixed |
| Phase 0 branch | `npm ci` and the Vercel build pass, and `npm run dev` starts |
| `/_next` CSS on the home page | Contains 2 `@mixin`, 1 `$mantine-` and 7 `rem(` |

The root `package.json` is used only by the root `.eslintrc` (its ESLint packages) and `.travis.yml`, which
runs `npm install`, `npm run lint` and `npm test` at the root although no such scripts exist there. The
Dockerfile and Vercel use `wildmile/package.json`.

The lockfile adds `cross-env` and its one dependency. Compared with `master`, 75 of 84 screenshots were
identical with it in one run and 71 in another. Every difference was traced to a page whose content changes
by itself (listed below) or to a slow first load, except a few pixels on the mobile plant page.

### Pages that change between captures

All of these except the home page also differed between two captures of the same deployment.

- `/`: a random plant, picked at build time and refreshed hourly
- `/cameratrap`: live content that loads at different speeds
- `/cameratrap/identify`: a random image
- `/trash/log`: the current time in the form

### Errors that exist before the upgrade

These are not regressions if they show up in a later phase.

- `/projects/[project]/sections/[section]` and its `new` page crash in the baseline: the `react-konva` mismatch
  above. Fixed in a separate PR after phase 0.
- `/burp/samples/new` crashes: `Cannot read properties of undefined (reading 'coordinates')`.
- `/projects/[project]/edit` can return a 500 on a cold server: `projects.findOne()` timed out waiting for a
  database connection.
- `/cameratrap/locations/[id]` calls four analytics routes that do not exist (404).
- `/trash/log` and `/trash/log/[id]/edit` log React hydration error 418.
- The default avatar from `api.multiavatar.com` is blocked by the browser on every signed-in page.

## Phase 1 record

- Both PostCSS packages moved to `dependencies`, because the Vercel install skips `devDependencies`.
- `autoprefixer` was added, which the prompt did not ask for. A PostCSS config replaces the one built into
  Next.js. Without `autoprefixer` the built CSS lost 166 prefixed declarations, including
  `-webkit-user-select` and `-webkit-backdrop-filter`, which Safari needs.
- `next.config.js` now lists the PostCSS config and the lockfile as build cache dependencies. Next.js leaves it out of its cache
  key, so the first preview passed its build but shipped the old CSS from the restored Vercel cache.
- The only visible change is the nav bar: 60px tall instead of 53px, with a bottom border and hover color, and
  42px tall links in the mobile menu instead of 22px. With the nav hidden, every other page matched, apart from
  pages that change or fail by themselves.
- The phone rule for nav links now uses Mantine's `smaller-than` mixin. As a `max-width` query it also matched
  at exactly 768px, where the desktop nav shows, and broke the bar on upright iPads.
- `components/nav_bar.js` had margins that made up for the broken nav CSS. They pushed the row out of the fixed
  bar, so they were removed, and the logo went from 61px to 52px tall to fit inside it.
- From 768px to 991px the user's name is hidden and the avatar stays. The user menu used to wrap to a second
  row there, and with the fixed height it would cover the page.
- The nav dropdowns were reworked after review. Entries showed two hover boxes once the CSS worked. On phones and
  tablets, tapping Trash or Plants left for that page without showing its sub-pages. Phones now expand them in
  the menu. On tablets the first tap opens the dropdown and the second follows the link.
- The phone menu showed "Log in" and "Sign up" to signed-in users and had no way to log out. It now shows
  Account settings, Admin (with a role) and Logout instead.
- The built CSS has no literal `@mixin`, `$mantine-` or `rem(` calls. Before, it had 2, 1 and 7.

## Phase 2 record

- Removed 58 files that no route could reach: 24 that import Mantine, and 34 others the user also approved. The
  prompt expected about 42 Mantine files. That number could not be reproduced.
- How it was proved: every import was traced from the 131 entry points (route files and config files), including
  `import()`, `require()`, re-exports, CSS modules and the `/components/...` and `components/...` styles. A separate
  list of the modules webpack bundles matched the trace exactly.
- Some removed files shared a name with a live one, so check the full path. For example,
  `components/cameratrap/LocationForm.js` was removed, and `components/cameratrap/locations/LocationForm.js` and
  `components/macros/LocationForm.js` are in use.
- Five unreachable files were kept: `app/burp/identify.js`, `app/burp/microscope.js` and `app/plants/observe.js` are
  unfinished pages, open PR 269 uses `models/PlantObservation.js`, and `lib/db/updateUserStats.js` is written as a
  command-line script. It does not run with plain `node`, because of its import paths, so it may be safe to remove too.
- Ten more files are imported by live files that never use them, so they stay: `LocationMap.js` and
  `RecentCaptures.js` in `components/cameratrap/locations/`, `components/image_card_grid.js`, `PlantAccordian.js`,
  `PlantMenu.js` and `tools/PdfDownloader.js` in `components/projects/`, `components/trash/TrashImageUpload.js`,
  `components/SubmitButton.js`, `lib/pdfgen.js` and `styles/toolbar.module.css`. Removing them means editing live pages.
- `passport-local`, `cookie`, `connect-mongo` and `next-connect` are no longer imported by any file. They are still in `package.json`.
- Phase check, against the phase 1 preview (the same code as `master`) on the same day: 72 of 84 screenshots matched at
  once. The rest are the pages listed under phase 0, plus `/projects/[project]/edit`, `/cameratrap/explore` and the section
  map, whose maps and photos load at different speeds. Those matched exactly in another capture. The server logs show the
  same errors and slow routes on both previews.
- Four open PRs edit removed files and will conflict: 321 (`UserInfoComponent.js`), 318 (`ModMapWrapper.js`),
  280 (`nav.js`) and 268 (`config/passport.js`). Keep the deletion.
- Found on the way: the tiles for `/burp/identify`, `/burp/microscope`, `/plants/observe` and `/macros/samples` lead to a 404.

## Phase 3 record

- The type check reported 268 unknown props in 65 files before, 257 of them on Mantine components. After, it reports 14:
  3 on Mantine components, listed below, and 11 on other components.
- 279 props were renamed by a script that matches the component each tag imports from `@mantine/core`. That includes 64
  `Text` `color` props, which the type check cannot catch. The rest were edited by hand, in separate commits.
- Setup, not committed: `npm install --no-save typescript@5 @types/react@19 @types/react-dom@19`, then `tsc` with a
  temporary config: `allowJs`, `checkJs`, `noEmit`, `strict: false`, `jsx: preserve`, `moduleResolution: bundler`,
  `skipLibCheck`, and `app`, `components`, `lib` and `utils` as `include`.

Unknown props that stay, because they work:

- `components/Tabs.js`: `href` on `Tabs.Tab`. It goes to the `Link` in `component`.
- `components/cameratrap/ImageAnnotationPage.js`: `id` on `Button.Group`. It reaches the page.
- `components/projects/SearchBox.js`: `type` on `PillsInput`. It goes to the `button` in `component`.
- The other 11 are on `react-zoom-pan-pinch` (`defaultScale`) and on our own components, which ignore them. `PieChart` in
  `components/cameratrap/locations/SpeciesDetected.js` also gets `series` and `labels`, hidden behind a `data` type error.
  The Species Distribution chart was already empty before this phase.

Decisions:

- `NumberInput` `precision` in `components/cameratrap/deployments/DeploymentForm.js` was removed, not changed to
  `decimalScale` as the prompt lists. In a test, `decimalScale` cut a typed tilt of 7.89 to 7.8 and sent 7.8 to the server,
  and stored data must not change. Mantine 7 ignored `precision`, so the inputs work as before.
  Decided after the phase: these inputs stay without decimal limits.
- `SimpleGrid` on the plant pages: 1 column on phones, 2 from 36em, 3 from 48em, then 5 and 4 as before.
- `Container` `maxwidth="95%"` never was a Mantine prop. It is now `maw`, so `/plants/species` and `/cameratrap/deployment/*`
  are wider.
- The `sx` around the map toolbar in `app/projects/[project]/sections/[section]/section-page.js` was removed. It would have
  moved the toolbar off the right edge of the screen.
- `Stepper` `breakpoint` on `/signup` was removed. Mantine 7 has no such prop, and the steps already wrap.
- Props without a meaning in any version were removed, such as `value` on `Paper` and `wrap` on `Button`.

Phase check:

- A clean install and a production build pass.
- `master` changed during the phase (PRs 332 and 333), so both sides were captured again after merging it. "Before" is the
  preview of `claude/fix-locations-map`, which matches `master` except for the login checks in PR 333. "After" is the third
  capture, because a cold cache slowed the first two.
- Of 84 screenshots, 23 are identical and 23 differ only in the nav bar, where the user's name moved closer to the avatar.
  The other 38 are pages with the changes below, plus the pages that change by themselves.
- What changed: titles and buttons moved to opposite ends of their row, tighter spacing, wider plant and deployment pages,
  search and menu icons, bold numbers, centered page numbers under image grids, and padding in the map's template box.
- No new errors. Menus, dialogs, drawers, tabs and the map's edit mode were compared too. `base-extra/` has those screenshots,
  and `extra.mjs`, `ex2.mjs` and `ex3.mjs` in the snapshot take them.

Found on the way, not fixed:

- `styles={{ modal: ... }}` on `Modal` in `components/cameratrap/RandomFavorite.js` and `ImageAnnotation.js`, and `"&:hover"`
  in `styles` in `components/projects/ModuleTemplate.js`, have no effect since Mantine 7.
- The tables in `components/cameratrap/locations/DeploymentList.js` use plain `<thead>` and `<tr>`, so they miss Mantine's
  borders and stripes.
- The two plant grids repeat the same column settings.

## Phase 4 record

- Installed `next` 16.5.3, `react` and `react-dom` 19.3.1, and `react-konva` 19.3.2. ESLint 8 and Mantine 7 stay.
- The codemod changed exactly the two expected files.
- `next build` no longer accepts `--no-lint`. For a local build without a database, use
  `npm run build -- --experimental-build-mode compile`.
- `npm run lint` now runs `eslint .` and still fails, because the root `.eslintrc` can't find its `next` config.

Decisions and differences from the prompt:

- `updateTag` is used in 1 of the 3 server action calls, not 3. The other two are in `updateUserProgress`, which only a route
  handler calls, and `updateTag` throws there. They and the 10 route handler calls use `revalidateTag(tag, { expire: 0 })`.
- The nav bar has the pathname as its `key`, so every page gets a new one with the phone menu, its sections and all dropdowns
  closed. Before, the phone menu stayed open when moving within one section (such as `/trash/log` to `/trash/history`), when
  tapping a link to the current page, and when going back. Now it closes in all three cases.
- Tapping Trash or Plants while already on that page leaves its dropdown open until you tap elsewhere, as before.
- `postcss.config.cjs` now lists the browsers of Next.js 16 (Chrome, Edge and Firefox 111, Safari 16.4), because its JavaScript
  needs them too. Safari's `-webkit-user-select` and `-webkit-backdrop-filter` are still added.
- The `buildDependencies` lines in `next.config.js` still work. After a change to the browser list, a build with a cache
  changed the CSS. Without those lines, the same build shipped the old CSS.
- `dbConnect()` was added to ten functions that never opened a database connection. They worked only when another request had
  opened one in the same server instance. That failed on Next.js 15 too, but more often on 16: in one test the camera edit form
  filled in 33 of 36 loads on 15 and in 0 of 27 on 16. Only the camera and project edit forms were seen failing. The others are trash
  counts, planting templates, saving plants, removing modules, and forgot and reset password.

Phase check, against the phase 3 preview (the same code as `master`) on the same day:

- A clean install and the Vercel build pass, and the preview serves the new CSS.
- PR 335, merged during the phase, puts the names in Top Observers on `/cameratrap` back next to their pictures. The saved
  screenshots are from before that, so this list differs from them.
- 69 of 84 screenshots are identical. The rest are random photos and plants, clocks, and one area of
  `/cameratrap/identify/[id]` on phones that also differs between two captures of Next.js 15. No new errors: React's error 418 on the trash log pages
  only has a different link.
- The nav's computed styles match at seven widths, loaded directly and reached by clicking. The avatar background differs by
  1 of 255 in color.
- Menus, dialogs, tabs and the map's edit mode match too, apart from random photos and one chart that varies by itself. In the
  snapshot, `nav4.mjs` tests the nav, `cssorder.mjs` its styles, `maps.mjs` the map and `edits.mjs` real edits.
- The section map appeared in all 220 direct loads and all 45 loads reached by clicking.
- Edits to a camera, a location and a deployment show up at once and were undone. After saving a camera, the list now shows the
  change. On Next.js 15 it showed the old name until a reload.
- Achievements: creating, editing and deleting work, and only the test achievement was deleted.
- Not tested: creating a camera or deployment (they can't be deleted again), assigning a folder of images (it times out on
  Next.js 15), sending the forgot-password form, and changing trash counts.
- One test location is left in `wildmile_dev`, retired and named "ZZ-next16 test, safe to delete". The app can't delete locations.

Found on the way, not fixed:

- Deleting an achievement doesn't remove it from user progress: the handler looks for `achievements.achievementId`, but the
  field is `achievements.achievement`.
- `/api/user/progress/update` works only the first time for each user. After that it fails with a `VersionError`, because it
  saves an old copy of the record.
- `DELETE /api/cameratrap/locations/[id]` always fails with a 500, because it searches deployments by `location` instead of
  `locationId`. No page uses it.
- `PUT` and `DELETE` on `/api/cameratrap/locations/[id]` and `PUT` on `/api/cameratrap/camera` don't check for a login.
- `/api/cameratrap/getMediaByPath`, and `/cameratrap` when signed in, often time out after 15 seconds, on both versions.
- The hourly activity chart on `/cameratrap/locations/[id]` lists the hours in random order.
- Next.js warns about two lockfiles, in the root and in `wildmile/`.

## Phase 5 record

- Installed Mantine 8.3.18 and `mantine-datatable` 8.3.13, with a plain `npm install`.
- Tests for the date helper: `npm test` in `wildmile/`. It uses Node's own test runner, so there is no new dependency, and runs
  once with the clock set to Chicago and once to UTC.
- The type check still lists the same 14 unknown props as after phase 3, and no new ones.

Dates:

- `lib/pickerDate.js` is the helper from the prompt. `components/DatePickers.js` wraps the four Mantine pickers and calls it, so
  forms only changed an import.
- **The helper in the prompt was not enough.** In Mantine 7, a day picked in `DateInput` or `DateTimePicker` keeps the time of
  the date it replaces, to the millisecond. Mantine 8 drops it. With `dayjs(value).toDate()` alone, changing the day of a
  deployment that started at 12:33 PM would have saved midnight. The wrappers keep the time.
- Mantine 8 also drops a time that is typed into `DateInput`, such as "July 15, 2026 3:20 PM". Our `dateParser` keeps it.
- Mantine 8 has its own time field in `DateTimePicker`, and it reads some typing differently: 1430 became 00:30. Our
  `DateTimePicker` is built from Mantine's calendar and input and the browser's time field, as in Mantine 7. Phones keep their
  own time picker.
- Without a value, Mantine 8 opens a calendar on the month of a `minDate` in the past. "Deployment End" would have opened on the
  start month instead of the current one. The wrapper opens it where Mantine 7 did.

How it was checked:

- On Mantine 7, 152 cases were recorded on the phase 4 preview, with the browser in Chicago and its clock fixed: saves in every
  live form with a date, and every date filter. 143 were recorded before the upgrade, and 9 more after the code review. They
  cover winter and summer, both clock changes, typed, cleared and unchanged dates, start after end, records with odd times, and
  links with dates. Repeating a part of them on Mantine 7 gave the same results.
- After the upgrade, all 152 give the same requests, web addresses and stored values. The only differences are the server's own
  `updatedAt`, and an error message in two Mantine 7 recordings because the server was slow.
- `/burp/samples/new` still crashes when opened, so its pickers were compared on a local page without the map. Same values.
- `dates/` in the snapshot has the scripts and results: `forms.mjs`, `saves.mjs`, `filters.mjs`, and `diff.cjs` to compare.

What Mantine 8 changed, and `app/layout.js` or our components change back:

- Photos in the galleries grew from 138px to 200px high, segmented controls got 2 to 4px lower, and password text went from 14px to 16px.
- Switches got a dot, the gap around closed sections disappeared, and dropdowns closed when their button scrolled out of view.
- The location dropdowns on `/admin/filters` and in the filters on `/cameratrap/identify` lost their arrow. A `null` `rightSection`
  now removes it.

What looks different now:

- Dropdowns that can be cleared show both the X and the arrow when they have a value. Before, the X replaced the arrow.
- The text on white buttons, such as "Log in", is pure black instead of almost black.
- Disabled buttons and fields have a slightly darker gray background, and disabled arrows in number fields are a bit darker.
- Switches that are off have a slightly darker track, without a border.
- Calendars are 1px lower, accordion arrows are 1px wider, and code on `/admin/migrations` has a lighter background.
- Bullets in the warning about images that already belong to another deployment are indented, and messages with an icon have more
  space next to it.
- `/cameratrap/deployment` is 96px shorter: `mantine-datatable` has less empty space around "No records" (see below).

Phase check, against the phase 4 preview (the same code as `master`) on the same day:

- A clean install, the tests and a production build pass, here and on Vercel.
- 58 of 84 screenshots are identical, and there are no new errors. Of the other 26, 20 differ by less than 0.2%, from the changes
  above. The other six are the home page, `/cameratrap` and `/cameratrap/identify`, on desktop and mobile, which show random photos.
- The menu works the same with a mouse, at phone size and on a touch tablet. At seven widths, only the text color of
  "Log in" changed.
- The section map appeared in all 165 loads, 45 of them after clicking through. Edit mode and the plant list work.
- Every chart has the same shapes, colors and labels. The Analytics tab of a location shows random numbers, so it was compared with
  the random generator fixed: identical.
- The dialogs and menus look the same, apart from the changes above.
- The server logs show only timeouts and connection errors of the database on both previews. No API code changed.

Found on the way, not fixed:

- The new section form never saves its Date Installed. `newEditSection` in `app/actions.js` leaves the field out.
- Clearing the end date of a deployment and saving does nothing: the form skips empty dates.
- A new deployment can only be saved after changing its start date. If you leave today's date, the form doesn't send it, and
  the server refuses the deployment.
- In the image filter on the deployment page, a click on a month arrow closes the menu, so only days in the current month can be picked.
- On `/admin/filters` and in the filters on `/cameratrap/identify`, a time can't be entered. The field goes back to empty.
- The new camera form shows "Invalid Date" before a date is picked.
- The styles of `mantine-datatable` are not loaded, so "No records" always shows under the table on `/cameratrap/deployment`.
- `components/project_form.js` and `components/projects/module_form.js` import a date picker that they never use.
- The Analytics tab on `/cameratrap/locations/[id]` always shows made-up numbers. Its four data routes don't exist, so
  `SpeciesDetected.js` falls back to random sample data without saying so.

Test entries left in `wildmile_dev`, because the app can't delete them. All are named "ZZ phase 5 test": 4 cameras, 4 trash logs
(the name is in the notes), 3 sampling locations and 3 sections of the Wildmile project. Three deployments use those cameras at the
"ZZ-next16 test" location. The filter defaults were changed during the test and put back.

## Phase 6 record

- Installed Mantine 9.9.3, `mantine-datatable` 9.9.3 and Recharts 3.11.3, with a plain `npm install`.
- `Collapse` `in` is now `expanded` (6 places) and `Grid` `gutter` is now `gap` (3 places). The type check then lists the same
  14 unknown props as after phase 3. The 4 `color` props on `Text` that a search finds are in comments.

Where the spec was not enough:

- **`fontWeights: { medium: "500" }` alone makes buttons thinner.** They were 600 in Mantine 8, and Mantine 9 ties them to medium
  text. The theme sets them back to 600, and the text inside switches too.
- **Mantine 9 changes more than its guide lists.** Found by comparing the packages, a test page and the previews.

What `app/layout.js` and our components change back:

- Hidden tabs and closed sections stopped their effects and ran them again when shown. That would reset filters and load data again.
- `cssVariablesResolver` is a function, but `v8CssVariablesResolver` comes from a client module, so a server component can pass it.
  `components/pageKeys.js` works the same way.
- Page Up and Page Down changed a focused number field by 10 instead of scrolling, and Shift with an arrow key did too.
- Photos on plant cards no longer reached the edges, because Mantine 9 can't recognize a `CardSection` from a server component.
- Text in buttons and chips was trimmed, the selected segment had sharper corners, closed sections lost the gap around them, open dropdowns
  stayed on one side, tooltips hid when their target scrolled away, and checkboxes and switches got a hand cursor.
- `Grid` uses a real gap instead of negative margins. The panes on `/cameratrap/identify`, the trash form and the plant page relied on
  the old margins and were adjusted.
- Legends were sorted by name.
- `PasswordInput` no longer needs the size set in phase 5. The other settings from phase 5 are still needed.

**A crash that the upgrade would have caused:** `SpeciesDetected.js` sorted its chart data in place. Recharts 3 freezes that data, so
switching tabs on `/cameratrap/locations/[id]` after opening Analytics replaced the page with "Something went wrong". It now sorts a
copy, in the same order as before.

Dates:

- `PickerInputBase` still works the same way. New: after closing the calendar with the keyboard, the field has the focus again.
- All 152 cases were repeated: 65 forms, 40 saves and 47 filters. Every saved date, request parameter and web address matches Mantine 7 and 8.
  Three cases first differed in what had loaded by then. Repeated on both versions, they match.
  `npm test` passes.

What looks or works different now:

- The eye in password fields is a new drawing and larger, 20px instead of 15px.
- Titles of vertical chart axes are centered on the axis. They were about 20px higher.
- Bars in some charts are up to 1px wider. When pointing at a chart with bars and a line, the dashed line is drawn over the bar.
- Charts can be reached with the Tab key and read with the arrow keys.
- The empty chart in the Human Presence tab of a location shows its axis title.
- Editing a trash log shows the saved Cloud Cover when it is stored as a number. It was blank before. Saving sends the same data.
- In the image filter on the deployment page, the names of the weekdays are centered over the days. They were too far left.
- The admin pages are 8 to 14px shorter at the bottom on phones. Nothing visible moves.
- Page Up and Page Down on the trashiness slider move it by 1. Before, they did nothing.

Phase check, against the phase 5 preview (the same code as `master`) on the same day:

- A clean install, the tests and a production build pass, here and on Vercel.
- 54 of 84 screenshots are identical, and there are no new errors. Of the other 30, 24 differ by less than 0.25%, from the changes above,
  the clock in the trash form, and maps that differ between two captures of Mantine 8 too. The other six are the home page, `/cameratrap`
  and `/cameratrap/identify`, on desktop and mobile, which show random photos.
- Every chart has the same shapes, colors, labels, legends and axis ranges. Tooltips were compared on a test page with made-up data, and
  so was the Analytics tab of a location, because its numbers are random.
- The menu works the same with a mouse, at phone size and on a touch tablet, and its styles match at seven widths.
- The section map appeared in all 165 loads, 45 of them after clicking through.
- Dialogs, drawers and tabs look the same, apart from the changes above.
- The dates were recorded on the first build of this branch. The later changes don't touch the pickers.

Found on the way, not fixed:

- The chart in the Human Presence tab is always empty, because its series names don't match its data.
- `/plants/species/[id]` crashes for a plant that doesn't exist, on both versions.
- `/api/cameratrap/getMediaByPath` still times out after 15 seconds on the deployment edit page, on both versions.

Test entries added in `wildmile_dev`, because the app can't delete them: 1 camera, 1 trash log, 1 sampling location and 1 section of the
Wildmile project, all named "ZZ phase 5 test", and 5 deployments of those cameras at the "ZZ-next16 test" location. The filter
defaults were changed during the test and put back.

## Finish record

The phase check ran on the phase 6 preview (commit `fbdca003`, the same code as `master`) with the dev database.

- A clean install without flags passes, and so does `npm test`. Vercel built both the preview and production.
- All 42 pages load on desktop and mobile. Against the phase 6 baseline, 67 of 84 screenshots are identical, 11 differ by less than
  0.13%, and the other six show random photos. There are no new errors.
- Against the preview of the original code, no page fails that worked before. The `react-konva` crash is gone. The hydration
  error on the trash log pages was there before.
- Dates: 151 of the 152 cases were repeated and compared with Mantine 7. Every saved date and date parameter is the same. Three cases
  differ in something else: an image request that finished in time, an error that is gone, and a map message. The left out case,
  `create/save`, only creates another test deployment.
- The section map appeared in all 100 loads.
- The menu, a submenu and Logout work at phone size, and a submenu works with a mouse.
- The user list answers 401 when signed out and 403 without an admin role, and no reply contains a password hash.
- Production answers on seven public pages. In the 22 hours before the check it logged 70 error lines, 58 of them on the build from before
  this work, and none after December 29, 23:44 UTC. It had been on phase 6 for only about 10 minutes.
- `npm audit --omit=dev` lists 22 packages, 6 of them critical. Before the upgrade it was 24 and 7. The critical ones are `mongoose`,
  `mongodb`, `connect-mongo`, `jspdf`, `mongoose-slugger-plugin` and `@typegoose/auto-increment`. Each needs its own major update.

Not verified: file uploads, the forgot-password email, and real phones.

Test entries added in `wildmile_dev`: 1 camera, 1 trash log, 1 sampling location and 1 section of the Wildmile project, all named "ZZ phase 5
test", and one account, "Final Check Test".

---

# Original prompt

# Goal
Upgrade the app in `wildmile/` from Next.js 15.1 + Mantine 7 to Next.js 16 + Mantine 9. Behavior and stored data must not change. The only visual changes allowed are broken styles and ignored props that start working. Next 15 security releases end January 31, 2027, so phase 4 must ship before then even if phases 5 and 6 slip.

# How to work
- Do one phase per session, on its own branch with its own PR. Then stop, report, and wait. Start each phase from main after I merge the previous PR.
- In phase 0, save this prompt as `docs/upgrades/next16-mantine9.md` with a status checklist, and commit it. It is the spec. Update it in every phase's PR.
- Commit codemod and find-and-replace edits separately from hand edits.
- Never push to main or deploy to production. Never write to a production database or S3 bucket, or send real email.
- Before phase 0, ask me for a dev `MONGODB_URI`, the other env values you need, and a test login with admin rights. The build itself needs a reachable database and a `RESEND_API_KEY` (a dummy value works for builds).
- The facts below were checked on December 29, 2026 at commit `84e609b`. If the repo disagrees, trust the repo and tell me.
- Read the official guide before each upgrade phase:
  - https://nextjs.org/docs/app/guides/upgrading/version-16
  - https://mantine.dev/llms/guides-7x-to-8x.md
  - https://mantine.dev/llms/guides-8x-to-9x.md
- Don't use `--legacy-peer-deps` or `--force` with npm install. Every version set below resolves without them.
- Out of scope: redesign, TypeScript, Turbopack, React Compiler, Cache Components, ESLint upgrades, unrelated refactors. List anything you notice instead of fixing it.
- If the mattpocock-skills are installed, use:
  - `tdd` for the date helper in phase 5
  - `diagnosing-bugs` when something breaks and the cause isn't obvious
  - `code-review` at the end of each phase, against that phase's starting commit, with the saved spec
  - `pr` for PR descriptions

# Phase check (run at the end of every phase)
1. Clean install and production build pass.
2. Open pages from each area (home, login, profile, admin, plants, projects, burp, trash, camera trap explore, deployment edit, analytics) with no new console or server errors.
3. Compare desktop and mobile screenshots with the current baseline, and explain every difference. Once I approve, they become the new baseline.

# Phase 0: Baseline
- Confirm Node is 20.9 or later. Record whether install and build pass before changing anything.
- `npm run dev` fails on a fresh install because `cross-env` isn't in `package.json`. Add it as a dev dependency.
- Lint doesn't run from `wildmile/` today, because the root `.eslintrc` extends `next` and can't find it there. Record this. Don't fix it.
- The root `package.json` pins Next 14 and React 18, and may exist only for lint. Don't change it. Tell me what uses it.
- `package-lock.json` is gitignored. Un-ignore and commit `wildmile/package-lock.json`.
- Take the baseline screenshots.

# Phase 1: Fix PostCSS
There is no PostCSS config, so files like `styles/nav.module.css` ship invalid CSS (`rem(60px)`, `@mixin hover`). Add `wildmile/postcss.config.cjs` with `postcss-preset-mantine` and `postcss-simple-vars`, using Mantine's default breakpoint variables. Both packages are already in `package.json`.
Done when: built CSS contains no literal `@mixin`, `$mantine-` or `rem(` calls.

# Phase 2: Remove dead files
About 42 files that import Mantine appear unreachable from any `app/` route. Prove it by tracing imports, show me the list, and delete only after I approve.

# Phase 3: Replace leftover Mantine v6 props
Build the full list from Mantine's own types. Install `typescript`, `@types/react` and `@types/react-dom` with `--no-save`, run `tsc` with `allowJs` and `checkJs` from a temporary config, and filter for `does not exist on type 'IntrinsicAttributes` on Mantine components. Don't commit the config. Expect:
- `Group` `position` → `justify` (`apart` → `space-between`, `right` → `flex-end`)
- `Group` and `Stack` `spacing` → `gap`
- `Group` `direction="column"` → `Stack`
- `Text` and `Title` `weight` → `fw`
- `Text` and `Title` `align` → `ta` (still works today through the old HTML attribute)
- `icon` on `Menu.Item`, `Tabs.Tab` and `TextInput` → `leftSection`
- `SimpleGrid` `breakpoints` → responsive `cols`. v6 used max-width and v7 is mobile-first, so invert the logic.
- `Tooltip` `width` → `w`, `NumberInput` `precision` → `decimalScale`
- `sx` → style props or CSS modules
- Imports that no longer exist, such as `createStyles`, `Col` and `TimeInputInput`

The type check can't catch `Text` `color`, because `color` is a valid HTML attribute. Search for it separately and change it to `c`. It works in v7 but was removed in v9.
Match by component, not blind text replace. Layout will shift and missing icons will appear, so show me before and after screenshots.
Done when: the type check reports no unknown props on Mantine components, apart from any you list and explain.

# Phase 4: Next.js 16 and React 19.2+ (keep Mantine 7)
- Install by hand: `npm install next@^16 react@^19.2.0 react-dom@^19.2.0`. Do NOT run `@next/codemod upgrade`. It adds `export const instant = false` to 35 files, which fails the build here, and it bumps ESLint to a version that conflicts with `eslint-config-airbnb-base`.
- Commit, then run only `npx @next/codemod@canary next-async-request-api .` from `wildmile/`. It should change exactly two files: `app/api/admin/achievements/[id]/route.js` and `app/api/projects/section/[name]/route.js`. The first one's DELETE handler also edits user progress records, so test it on dev data.
- Keep webpack: `next.config.js` has a custom `canvas` external for Konva, so use `--webpack` for both dev and build.
- `revalidateTag` has 13 single-argument calls in 7 files, and that form is deprecated. 3 are in server actions, where `updateTag` is available. 10 are in route handlers, where it isn't. Check the docs for immediate expiry there. Users must still see their own edits right away.
- The build fails on `/_global-error` because `app/template.js` renders `HeaderNav` outside `MantineProvider`. Move it into `app/layout.js`, inside the provider and wrapping `children`.
- The mobile drawer closes after navigation today only because the template remounts. A layout doesn't, so close the drawer and user menu when the pathname changes.
- `app/cameratrap/analytics/layout.js` also renders its own `HeaderNav`. Tell me if the nav shows twice there. Don't fix it yet.
- `next lint` is gone. Change the script to `eslint .` and keep ESLint 8. Lint doesn't have to pass.

# Phase 5: Mantine 8
**Before upgrading:** in the dev app, save one entry through every form that has a date picker, and test the date filters. Run the server with `TZ=UTC` and the browser in America/Chicago. Record the exact stored timestamps and request parameters.

Then move all `@mantine/*` packages to ^8 together, and `mantine-datatable` to ^8.

**Highest risk: dates.** Pickers now return strings instead of `Date` objects.
- Calls like `filters.startDate.toISOString()` will throw. They are in the camera trap analytics tabs, `FilterDefaultsAdmin.js` and `DeploymentImages.js`.
- Other places fail silently. `new Date("2026-05-01")` is UTC midnight, which is April 30 in Chicago. `new Date("2026-05-01 09:00:00")` uses the server's timezone, so saved times can shift 5 to 6 hours. Do not use the guide's `new Date(val)` suggestion.
- Write one small helper that converts picker values to `Date` in the browser with `dayjs(value).toDate()`. Return `null` for `null`, `undefined` and `""`, because `dayjs(undefined)` means "now" and `dayjs(null)` is an invalid date. Pass existing `Date` objects through unchanged.
- Use the helper everywhere picker values enter state, so API payloads and stored values stay exactly as they are now.
- Test the helper with TZ set to America/Chicago and to UTC, including cleared values. There is no test runner, so propose the smallest option.
- Check every live picker, especially:
  - `components/trash/trash_form.js`: `getInputProps` overrides its `onChange`, and it compares start with end
  - `components/cameratrap/deployments/DeploymentForm.js`
  - `app/cameratrap/explore/page.js`: uses `instanceof Date` and round-trips dates through the URL
  - `CameraForm.js`, `section_form.js`, and the forms in `components/macros/`

Done when: repeating every recorded save and filter gives identical timestamps and parameters.

# Phase 6: Mantine 9
- Move all `@mantine/*` to ^9, `mantine-datatable` to ^9 and `recharts` to ^3.
- `Collapse` `in` → `expanded`. `Grid` `gutter` → `gap`. Rerun the phase 3 type check to catch the rest.
- Keep the current look: set `defaultRadius: "sm"` and `fontWeights: { medium: "500" }` in the theme, and pass `cssVariablesResolver={v8CssVariablesResolver}` to `MantineProvider`.
- Check every chart, since Recharts changes major version.

# Finish
Run the phase check on a Vercel preview that uses the dev database. Then give me a short summary: what changed, what you couldn't verify, and the follow-ups you noticed.
