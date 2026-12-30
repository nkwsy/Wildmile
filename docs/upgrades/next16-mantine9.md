# Next.js 16 + Mantine 9 upgrade

This is the spec for the upgrade. Every phase updates the checklist and notes in its own PR.

## Status

- [x] Phase 0: Baseline (approved December 29, 2026)
- [x] Phase 1: Fix PostCSS (merged December 29, 2026; its look is the current baseline)
- [ ] Phase 2: Remove dead files (PR open, waiting for approval)
- [ ] Phase 3: Replace leftover Mantine v6 props
- [ ] Phase 4: Next.js 16 and React 19.2+ (must ship before January 31, 2027)
- [ ] Phase 5: Mantine 8
- [ ] Phase 6: Mantine 9
- [ ] Finish: phase check on a preview, then the summary

## Environment

- The default branch is `master`. Where the spec says "main", read `master`.
- Vercel team `urbanrivers`, project `wildmile`. Production is rangers.urbanrivers.org.
- Every pushed branch gets a preview at `https://wildmile-git-<branch>-urbanrivers.vercel.app`.
- Preview and Development use the database `wildmile_dev`, a copy of production (`test`) on the same
  Atlas cluster. Do not change production's `MONGODB_URI`. Never write to the production database.
- Previews share production's S3 bucket and Resend key. On a preview, do not upload files and do not
  submit the forgot-password form.
- The Claude Code cloud container cannot reach `*.vercel.app` or MongoDB. Use a Vercel Sandbox for
  browser checks, timings and database checks.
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
`/cameratrap/wildlife` can miss the first capture while the server's cache is cold.

The latest screenshots (`base/`), the test login and the installed tools are in the private Vercel Sandbox
snapshot `snap_8682b6b6572da1d0cb955be8a785`, in `/vercel/shots`. It expires on January 6, 2027, just after midnight UTC. After that, capture
the baseline again from a preview of the previous state, and create a test account with a new email.

## Notes for later phases

- **Phase 5:** `components/trash/trash_form.js` and `components/cameratrap/deployments/DeploymentForm.js`
  also call `.toISOString()` on date values.
- **Phase 4:** `wildmile/postcss.config.cjs` lists the browsers that Next.js 15 supports, so that prefixes stay
  the same. Next.js 16 supports newer browsers only. Update the list to match, or decide to keep it.
- **Every phase:** Mantine's styles load after our CSS modules on the deployed site, but before them in development
  and in local builds. When a class and a Mantine component set the same property, check the preview.
- **Every phase:** check the CSS and pages that the preview really serves. A passing build does not prove that a
  config change took effect, because Vercel restores the previous build cache.
- **Phase 4:** `react-konva` checks the React version at runtime, and app routes use the React that Next.js
  bundles, not the one in `package.json`. 19.3 crashed the section map pages because Next.js 15.1.11
  bundles React 19.0, so it is pinned to 19.0.3, the last version built for React 19.0. Change the pin to the
  version that matches the React bundled with Next.js 16.
- **Phases 4 to 6:** a Mantine `Portal` without a `target` that wraps a page can leave the page invisible when
  `app/loading.js` shows during the first load. It happened in about 1 of 20 loads of the section maps, so
  load those pages many times when checking them.
- **Phase 4:** the nav does show twice on `/cameratrap/analytics/*`.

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
- `/cameratrap/deployment/edit/[id]`: sometimes fails to load, see below

### Errors that exist before the upgrade

These are not regressions if they show up in a later phase.

- `/projects/[project]/sections/[section]` and its `new` page crash in the baseline: the `react-konva` mismatch
  above. Fixed in a separate PR after phase 0.
- `/burp/samples/new` crashes: `Cannot read properties of undefined (reading 'coordinates')`.
- `/cameratrap/deployment/edit/[id]` sometimes gets a 500, because its API populates `DeploymentLocation`
  without importing that model. Fixed in PR 332.
- `/projects/[project]/edit` can return a 500 on a cold server: `projects.findOne()` timed out waiting for a
  database connection.
- `/api/cameratrap/deployments` times out after 15 seconds. Fixed in PR 332.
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
- `/api/cameratrap/deployments/[id]` returned a 500 on 8 of 8 requests on both previews, until another route on the same
  server had loaded the `DeploymentLocation` model. Then the edit page matched exactly.
- Four open PRs edit removed files and will conflict: 321 (`UserInfoComponent.js`), 318 (`ModMapWrapper.js`),
  280 (`nav.js`) and 268 (`config/passport.js`). Keep the deletion.
- Found on the way: `/cameratrap/locations` shows no dots, because `/api/cameratrap/deployments` times out (issue 330).
  The tiles for `/burp/identify`, `/burp/microscope`, `/plants/observe` and `/macros/samples` lead to a 404.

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
