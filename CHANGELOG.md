# Changelog

All notable changes to **vibe-test** are documented here.

---

## [Unreleased]

---

## [0.7.1] — 2026-12-18

### Fixed

- Added the required `--mcp` argument to registry installs. A client that uses the manifest now starts the stdio server. The registry also links to the setup guide and icon. The CLI and the browser checks are unchanged.

## [0.7.0] — 2026-12-18

### Added

- Use `cases --compact` or MCP `run_test_cases` with `compact: true` to send exception details and counts to an agent. Complete results and screenshots stay on disk.
- Use `--require-outcome` or `require_outcome: true` to fail smoke-only checks. A check before the last interaction no longer proves its outcome.
- MCP now supports `strict: true`. CLI `--strict` also rejects skips, empty selections, unmatched IDs, file warnings and missing requested browser settings. Review suites with intentionally manual cases before enabling this gate.

### Fixed

- Detect malformed or incomplete case blocks, invalid browser settings and mixed pass/skip results. Keep retries and colliding screenshot names separate.
- Keep progress logs out of MCP protocol output. Preserve file warnings in HTML and JSON.
- Match changed pages through symlinked project paths and handle Unicode file names in Git.

## [0.6.0] — 2026-11-27

### Added

- **`vibe-testing cases <files...>` and MCP `run_test_cases`.** Run the test cases a team already wrote in markdown (`### TC-<id> Title (P0)` headings) or JSON. Steps go in a fenced `vibe` block, one command per line (`open`, `fill`, `press`, `see`, `in-viewport`, `still`, `a11y`, `request`, `status`, `json`, ...). Priorities, hints and manual/live markers are read from headings, `priority:` lines and summary tables. A case with only a prose hint is reported as needing steps, never as passed. Steps can live in a separate overlay file with the same ids; an overlay that only says `@skip` for a case skips it. Reference: [docs/test-cases.md](docs/test-cases.md).
- **Viewport and reduced-motion matrix.** `@viewports 1440x900 390x844` and `@motion full reduce` (or `--viewports` / `--motion`) run each case once per combination.
- **New step actions** (also in `execute_scenario`): `press`, `request` / `header` / `expect_status` / `expect_json` for JSON APIs and MCP endpoints with the browser's session (event-stream bodies are read), `eval`, `in_viewport`, `no_horizontal_scroll`, `still` (no running animations) and `a11y` (axe-core).
- **Sessions without a login form.** `auth.storage_state` (a Playwright storage-state file, e.g. saved after Google sign-in) and `auth.cookies` (e.g. a fixture-minted session cookie) sign in `run`, `converge` and `@auth` cases. Named `auth.accounts` work per case with `@auth <name>`.
- **CI outputs.** `cases` writes `report.html` and `results.json`; `--junit` writes JUnit XML; `--ledger` appends one evidence line per case (`kind: vibe-run`, `ref`, `result`, `sha`). Exit code 1 on a failed case, or with `--strict` on a case that needs steps.
- **`--no-open`** for `run` and `converge`; reports also stay closed when `CI` or `VIBE_NO_OPEN` is set.

---

## [0.5.0] — 2026-11-13

Detection, depth modes and coverage work by [@nrhirani](https://github.com/nrhirani) (#12, #13, #14).

**Breaking:** `explore_page` returns `problems` and `diagnostics` instead of `errors`, and the `routes` setting is ignored (use `scope`).

### Added

- **Test depth modes.**
  - `mode` now sets how deeply each page is tested: `deep` (default, every page thoroughly), `fast` (every page lightly: load, server and console errors, broken values), `auto` (pages changed since the last run thoroughly, the rest lightly) and `changed` (only changed pages).
  - `scope.since` (CLI `--since`, MCP `since`) picks what "changed" is compared against.
  - With source code, changes come from git and the import graph. Without source code, from page fingerprints saved each run.
  - A page that shows a problem at a light depth is retested thoroughly in the same run.
  - Each page's depth and reason is listed in the run summary (`summary.plan`) and the report.
- **Functional checks while exploring.**
  - Server crashes and boundary-input probes.
  - Console errors.
  - Broken values and resources (`[object Object]`, `NaN`, `Invalid Date`, leaked templates, missing images and scripts), with placeholders such as "Category: Unknown" as warnings.
  - Actions that report success on an empty page.
  - Created values that never appear (create-then-verify).
  - Totals that don't match their items.
  - A logout round-trip.
  - An in-app journey that keeps client-side state.
- **Cross-user check.** With two accounts (`auth.accounts`), each run checks that one user cannot open another user's pages.
- **`explore.writes`.** `safe` (default) never overwrites existing data, re-saves edit forms or submits sign-up forms. `all` and `none` are also available. Every data-changing request exploration made is listed under "Changes made to the app".
- **Retry rule (`retries`, default 1).** Logins, scenarios and page loads get one more try, and success on a retry is reported under "Needs attention", never hidden.
- **Codex setup.** `init` detects Codex and registers vibe-test in `~/.codex/config.toml` (shared by the CLI, IDE extension and desktop app). It appends its table, keeps the rest of the file, and does nothing on a second run. `init --editor codex` forces it.
- **More routes found.** Express routes anywhere in server code (including mounted routers), web apps in subfolders (for example Next.js under a Maven root), and crawled links with query strings.

### Changed

- **MCP summaries.**
  - `run_full_test`, `run_converge` and `generate_report` list failed scenarios with a one-line reason (`summary.failed_scenarios`), problems found while exploring, retries, warnings and changes.
  - One `isError` rule applies across tools.
- **`explore_page` output.** It returns `problems` (real app failures, which set `isError`) and `diagnostics` (vibe-test's own notes) instead of `errors`, plus `warnings` and `changes_made_to_app`.
- **HTML report.**
  - Opens with a "Bugs Found" table.
  - Shows the real run duration.
  - Embeds small JPEG thumbnails and links the full-size screenshots in `.vibe/screenshots/`, for example 19 MB → 770 KB.
  - The Markdown report carries the same findings.
- **Faster runs in every mode.** Links are checked by request instead of navigating away and back. Pages settle on a quiet network and DOM. Pages built from one template are tested thoroughly once.
- **`routes` setting.** It is deprecated and ignored. Use `scope`.
- **`init`, Claude Code.** The global registration now goes to `~/.claude.json` (user scope). Earlier versions wrote `~/.claude/settings.json`, which Claude Code does not read for MCP servers, so vibe-test only worked in projects that had `.mcp.json`. Run `init` again to register it everywhere.
- **`init`, safer and clearer.**
  - A config file that is not plain JSON is left untouched with a warning. Earlier versions replaced it.
  - Entries for VS Code, Cursor and Claude Code carry `"type": "stdio"`, which VS Code requires.
  - A project folder that contains `.cursor/` no longer causes writes to the home directory when Cursor is not installed. With no editor installed, `init` writes project configs only and prints the one-line commands.
  - The closing "Next steps" lists what to do in each configured editor and the sentence to say to the agent.

### Fixed

- **URLs and login.**
  - User-supplied URLs are honoured, with same-origin redirects followed.
  - Login fields are found for username, phone and ID logins.
  - Login success is judged by the form going away, not a "login" URL.
- **Config and the crawl.** `vibe.config.json` is honoured in MCP runs. The crawl and the explorer wait for client-rendered pages.
- **Memory.** It no longer permanently skips routes that errored before, and learns "needs sign-in" only from evidence. Stored intelligence is migrated.
- **False findings removed.**
  - "Failed to fetch" console errors caused by navigation.
  - Checkboxes treated as text fields.
  - Search/filter/pagination/upload scenarios guessed from prose.
  - Duplicate reports of one bug.
- **Report metrics.** "Live pages observed" counts crawled and explored pages.
- **First run on real apps.** Found by running vibe-test on cypress-realworld-app and shadcn-admin:
  - shadcn/ui forms are no longer reported as "error visible on page". Healthy labels carry `data-error="false"`, which was read as an error.
  - Framework dev overlays (TanStack Query and Router devtools, the Next.js dev overlay, Vite error overlay, Vue/Nuxt devtools, Astro dev toolbar) are no longer explored.
  - A login whose form disappears before the URL changes is accepted on the first attempt, and a login form that renders late is waited for.
  - React Router routes declared outside `App`/`router` files are found, including guard tags such as `<PrivateRoute>` and v5 paths like `/(a|b)?`.
  - A generated scenario whose guessed target isn't on the page is skipped in 4 seconds with the reason, and listed under "Skipped Scenarios". It used to wait 15 seconds and appear under "Bugs Found".
  - One error seen by several scenarios on a page is reported once.
  - A short error screen (for example the app's own 404 page) fails with what it shows; it used to read "Could not determine result".
- **Report footer.** Reads "Tested with vibe-testing" and links to the project.
- **CI.** The Build & Test job is pinned to `ubuntu-24.04`. Playwright 1.59 can't install its browser dependencies on Ubuntu 26.

---

## [0.4.6] — 2026-09-22

### Added

- **Portable Agent Plugin packaging.** The repository now bundles the MCP server with a `release-qa` Agent Skill for evidence-backed browser testing and release verdicts. It includes Agent Plugins 1.0, Claude Code, and marketplace manifests so the same QA workflow can be distributed beyond MCP directories.
- **Project configuration over MCP.** The new `configure` tool detects the framework, active local server, and authentication method before a run. The server now exposes 14 tools.
- **TanStack Router support.** Static discovery understands pathless route groups, index routes, and dynamic segments. A bounded same-origin crawl can recover safe smoke scenarios when static discovery has no runnable scenarios.
- **Canonical product site.** Package and site metadata now use `https://vibetesting.tfgstudio.com`, with a Pages CNAME, canonical tags, robots, sitemap, and SoftwareApplication structured data.

### Fixed

- **Installed CLI execution.** Package-manager symlinks now run `help` and `init` correctly through `npx`-style installs.
- **Truthful report metrics.** Reports separate static routes, live pages, and executed scenario outcomes. Source test files are labeled as source evidence and are never presented as browser-tested routes.
- **Bounded server and authentication detection.** Configuration probes loopback HTML servers, recognizes Google OAuth and password flows, and returns diagnostics instead of stack traces when no safe scenario can run.

### Verification

- The release candidate was installed into a disposable copy of AI Astrology Guru. `npx vibe-testing --help` and project-only `init` completed, TanStack Router was detected, port `8080` was selected, and Google OAuth at `/auth` was identified.
- The packed MCP server listed 14 tools and configured the project. Static analysis found 22 routes. A focused public-home scenario attempted 1 check, passed 1, failed 0, skipped 0, and generated `.vibe/report.html`. The original Guruji working tree was unchanged.

## [0.4.5] — 2026-09-15

### Added

- **Evidence-based QA verdicts.** Reports now distinguish outcomes proved by explicit URL or element assertions from browser steps that completed without proving the expected product result.
- **Verification details in HTML reports.** Each scenario shows the assertion evidence behind its status so a builder can see what was checked and what still needs human review.
- **Interactive init prompt.** `init` asks whether to install Chromium when running interactively while preserving predictable behavior in scripts and CI.

### Fixed

- **Heuristic checks no longer overclaim success.** Expected error messages, SPA auth gates, and DOM error checks are reported as smoke checks unless an explicit assertion proves the outcome.

---

## [0.4.4] — 2026-09-14

### Added

- **Reliable browser setup.** `init` installs the Chromium build required by its bundled Playwright version. `install-browser` repairs or installs that exact build without relying on whichever Playwright version `npx` resolves globally.
- **Early browser check.** `run` and `converge` now stop before scanning when Chromium is missing and print one working recovery command.
- **`--skip-browser-install` for `init`.** CI images and managed environments can skip the download explicitly.

### Fixed

- **Glama container evaluation.** The Docker image now compiles from a clean checkout, installs Chromium with its system dependencies, and verifies the MCP handshake in CI. `server.json` now matches the published package version.
- **Assertions now affect the verdict.** Selector visibility, visible text, and exact URL assertions execute in Playwright and fail the scenario when they do not match.
- **Uploads now use the browser.** Upload steps validate the local file and set it on the requested file input instead of returning success without interacting with the page.
- **Empty runs fail clearly.** A scan that discovers no runnable scenarios now exits with an error in both the CLI and MCP paths. Failed MCP runs also set `isError`.
- **Default route scope covers real apps.** The default `/**` scope includes the root route and nested routes while treating regex metacharacters as literal path characters.
- **CLI and MCP share one runner.** Both entry points now execute the same action and assertion logic, so the result no longer depends on how vibe-testing was started.
- **Real-browser CI coverage.** The test suite now installs Chromium and exercises browser assertions, uploads, empty-run failures, route matching, and MCP error results. Test count: 140.

---

## [0.4.3] — 2026-09-14

Focus: turning vibe-test into a real assistant for AI coding tools — config you provide actually gets used, dynamic routes are testable, and auth detection catches modern Next.js/NextAuth patterns. No new heuristic noise; only fixes that make the existing browser execution honest.

### Fixed

- **`npx vibe-testing@latest` now resolves the CLI.** The package keeps the existing `vibe-test` and `vibe-test-mcp` binaries and adds a `vibe-testing` CLI alias matching the package name, so npm can select the intended executable.
- **The installed `vibe-test-mcp` binary now starts with Node.** The source lacked an executable shebang, so invoking the npm binary directly caused the shell to parse JavaScript as shell commands.
- **`config.auth.credentials` are now passed to the scenario generator.** Previously the configured email/password were used only for the initial `performLogin` call — the generated authenticated scenarios still filled `vt...@gmail.com` / `Test1234!`, so any project relying on real seeded test accounts (e.g. `teacher.dev@dhyanhq.local`) failed to log in. The credentials supplied in `vibe.config.json` now flow straight into `recommendations.saved_credentials` and into the login scenario steps.
- **Login route detection no longer hardcoded to substring `"login"`.** Modern Next.js / NextAuth conventions use `/signin`, `/sign-in`, `/log-in`. All four are now recognized as login routes for scenario generation, redirect-to-login assertions, and the public-paths whitelist.
- **`auth.login_url` from config (or `VIBE.md`) now binds the login route explicitly.** Useful for apps with non-standard login paths (e.g. `/access`, `/authenticate`) that wouldn't be caught by keyword matching.
- **Broader auth-pattern detection in `inferAuthRequirement`.** Added `getSessionUser`, `getCurrentUser()`, `currentUser()`, `clerkAuth`, `useUser()`, and `redirect('/signin' | '/sign-in')` patterns. Pages using these now correctly get `requires_auth: true` instead of being treated as public.

### Added

- **`scope.seed_routes` config option.** Lists concrete URLs that the static route parser can't enumerate (dynamic segments like `/live/[slug]`). Each seeded route inherits `requires_auth` and `file_path` from its dynamic parent, so behaviour extraction still works. Required for testing any app with slug-based pages — chat sessions, live classes, blog posts, user profiles.

  ```json
  {
    "scope": {
      "seed_routes": ["/live/dev-mode-a-now", "/live/dev-mode-b-now"]
    }
  }
  ```

- **7 new vitest cases** covering credentials forwarding, `/signin` detection, configurable `login_url`, `seed_routes` schema, `getSessionUser` auth detection, and `redirect('/signin')` auth detection. Test count: 56 → 63.
- **2 package contract tests** covering the default `npx` alias and executable shebangs. Test count: 63 → 65.

- **CLI feedback line** — after `run` and `converge` complete, the CLI prints one dim line pointing to GitHub issues for feedback.
- **`docs/0.5.0-scope.md`** — scope document for the planned `vibe-scenarios.yaml` feature (AI-authored test plans as YAML, targeting 0.5.0).

### Changed

- **README repositioned around "code-aware browser testing"** — leads with the regression diff (run it twice and it tells you what you broke) and the zero-LLM-calls architecture. Same technical content, sentence-case headings, ASCII throughout.
- **MCP server version string reads from `package.json`** — was hardcoded to `0.3.9`, so MCP clients saw a stale server version. Now always matches the published package.

---

## [0.4.2] — 2026-05-27

### Changed

- **Docs-only release** — synced README, CHANGELOG, llms.txt, and CLAUDE.md with the 0.3.2 → 0.4.1 changes. No code changes.

---

## [0.4.1] — 2026-05-27

### Fixed

- **`converge()` now emits snapshot diff** — `run_converge` and the `converge` CLI now save run snapshots and report newly-passing/newly-failing routes, matching `run()` behaviour. The `snapshot_diff` field is included in the `VibeRunResult` returned by both methods.

---

## [0.4.0] — 2026-05-27

### Added

- **Route manifest diffing** — `scan_codebase` now writes `.vibe/route-manifest.json` and compares against the previous scan. New and removed routes are logged inline and surfaced as `route_changes: { new_routes, removed_routes }` on the returned product model. Lets the AI see "5 new routes since you last tested — should we cover them?" automatically.
- **Run snapshot regression detection** — Each run writes `.vibe/run-snapshot.json` capturing per-route pass/fail status. The next run diffs against it and emits `snapshot_diff: { newly_passing, newly_failing, still_failing, new_routes, removed_routes }`. Regressions and fixes are now visible without scrolling the report.
- **`routes` config option** — `vibe.config.json` accepts `routes: 'auto' | 'config'` (default `auto`) to control whether routes are discovered or read from config.
- **Manifest test suite** — 11 new vitest tests covering route manifest diff and run snapshot diff behaviour.

---

## [0.3.11] — 2026-05-27

### Fixed

- **MCP server defaults to headless browser** — when launched as an MCP server, the browser now runs headless by default (was opening visible windows that disrupted editor sessions). CLI behaviour unchanged (still headed by default).

---

## [0.3.10] — 2026-05-27

### Added

- **Dockerfile** — multi-stage Node 20 + Chromium image for Glama.ai quality scoring. Ships compiled `dist/`, installs Playwright Chromium, runs MCP server over stdio.

### Fixed

- **Improved MCP tool descriptions for Glama TDQS scoring** — each tool now has a more discoverable, intent-rich description so the Glama registry tool-description-quality-score (TDQS) ranks the server higher.

---

## [0.3.9] — 2026-05-27

### Fixed

- **CI: dropped Node 18 from test matrix** — vitest 4.x requires Node 20+. CI now runs on Node 20 and 22 only. Local Node 18 builds may still work for the runtime but `npm test` will fail.

---

## [0.3.8] — 2026-05-27

### Added

- **vitest test suite (44 tests)** — covers config parsing, framework detection, route parsing, gap analysis, scenario enrichment, and memory recommendations. Run with `npm test`.
- **Automated MCP Registry publishing** — GitHub Actions workflow publishes to the official MCP Registry on git tag, using OIDC trusted publishing.

---

## [0.3.7] — 2026-05-27

### Changed

- **Docs: clarified Vue + Vite requires vue-router** — README and llms-full.txt now note that Vue route detection requires `vue-router` to be installed (no fallback for unrouted SPAs).

---

## [0.3.6] — 2026-05-27

### Fixed

- **Resolved 5 critical gaps from full project audit** — fixes covering selector escaping, scope filter edge cases, memory schema migration, error swallowing in explorer, and report generation when no scenarios are produced.

---

## [0.3.5] — 2026-05-27

### Fixed

- **CLI version reads from package.json** — `vibe-test --version` was hardcoded to an old number. Now reads `package.json` at runtime so the version always matches what npm shipped.

---

## [0.3.4] — 2026-05-27

### Fixed

- **MCP Registry: added `title` field** — improves search discoverability on the official MCP Registry.

---

## [0.3.3] — 2026-05-27

### Fixed

- **`mcpName` case corrected** — `io.github.AishwaryShrivastav/vibe-testing` (was lowercase). Required to match GitHub username casing for trusted publisher OIDC verification.

---

## [0.3.2] — 2026-05-27

### Added

- **MCP Registry support** — added `server.json` and `mcpName` field in `package.json`. vibe-test is now listed in the official Model Context Protocol Registry, discoverable from any MCP-aware editor.

---

## [0.3.1] — 2026-05-27

### Fixed

- **SvelteKit and Nuxt route detection** — added proper `'sveltekit'` and `'nuxt'` framework types with dedicated route parsers (`+page.svelte`, `pages/*.vue`, `+server.ts`, `server/api/**`). Previously returned `'react-spa'` and `'nextjs-pages'` respectively, producing 0 routes.
- **HTTP Basic Auth support** — added `'basic'` as a valid auth strategy. Sets credentials on the browser context via `context.setHTTPCredentials()` for preview-gated staging sites. Previously crashed with a raw Zod stack trace.
- **Auth login on forms without name/id attributes** — login now tries cascading selectors: `[name]`, `[type]`, `#id`, `[placeholder*="email"]`, `[aria-label*="email"]`, `input[type="text"]:first-of-type`. Previously timed out on React controlled components with no identifying attributes.
- **Phantom "text=Active" click scenarios** — removed hardcoded `['All', 'Active']` fallback in enricher's `findFilterOptions`. When no real filter tabs are found, no filter scenario is generated instead of producing guaranteed failures.
- **Package name consistency** — replaced all `@aishwaryshrivastava/vibe-test` references with `vibe-testing@latest` across README, MCP-SETUP.md, CLAUDE.md, AGENTS.md template, and CLI init output.

### Changed

- Updated `llms.txt` and `llms-full.txt` to document all 13 MCP tools (was 11, missing `get_context` and `run_converge`).

---

## [0.3.0] — 2026-05-22

### Added

- **`get_context` MCP tool** — returns the most relevant source files for a given feature or route with relevance scoring. Gives the LLM real field names, selectors, and API endpoints before it writes test steps, eliminating selector guesswork. Ported from testpilot pattern.
- **Monorepo detection** — `init` and `scan_codebase` now detect Turborepo, pnpm workspaces, yarn workspaces, and Lerna. Automatically finds the frontend app in `apps/` or `packages/` by scoring dependencies.
- **Port auto-detection** — `init` reads `.env.local` → `.env.development` → `.env` for `PORT=`, then `vite.config.{ts,js}` for `port:`, then falls back to framework defaults (Next.js: 3000, Vite/React: 5173). Writes the correct URL into `vibe.config.json` automatically.
- **More frameworks in detector** — Nuxt, SvelteKit, Fastify, Vue, and `src/app` / `src/pages` Next.js variants.
- **Global registration by default** — `init` now registers vibe-test in global editor configs (`~/.claude/settings.json`, `~/.cursor/mcp.json`, `~/.codeium/windsurf/mcp_config.json`) by default, not just project-level. Every future session in any project has the tools available. Use `--no-global` to opt out.
- **Correct Claude Code global path** — fixed from `~/.claude.json` to `~/.claude/settings.json`.
- **Windsurf gets `.windsurfrules`** — project-level instructions file created on init.
- **VS Code Copilot gets `.github/copilot-instructions.md`** — picked up automatically by GitHub Copilot.
- **`CLAUDE.md` shipped with package** — included in npm `files` so it's available immediately after install.
- **GitHub Actions CI** — builds and type-checks on Node 18, 20, 22. Dry-run publish on non-tagged commits, real publish on git tags.
- **`.npmignore`** — keeps the npm package clean (excludes `src/`, `test/`, `.github/`, etc.).
- **`MCP-SETUP.md`** — quick reference for manually adding vibe-test to any editor.

### Changed

- Package name corrected to `vibe-test` (was accidentally set to `vibe-testing` in a previous commit).
- `init --global` flag flipped to `init --no-global` — global is now the default.
- Init output now shows `(global)` next to globally registered configs.
- Stronger mandatory language in all AI assistant templates: `MUST use`, `ALWAYS call`, `NEVER write manual Playwright tests`.
- `CLAUDE.md` template (written to user projects) now includes `get_context` step in the required workflow.
- Cursor rule (`alwaysApply: true`) ensures the rule is injected into every Cursor conversation.

### Fixed

- Claude Code global config path was `~/.claude.json` — corrected to `~/.claude/settings.json`.

---

## [0.2.0] — 2026-04-28

### Added

- **`converge` command and `run_converge` MCP tool** — iterative testing: baseline run, then automatic follow-up rounds from coverage gaps and failures until pass-rate / gap thresholds or max rounds.
- **Multi-editor `init`** — auto-detects Cursor, Claude Code, Windsurf, VS Code, Roo Code and configures all of them in one command.
- **`AGENTS.md`** — universal agent instructions file created on init (works with Codex, Devin, Zed).
- **`run_converge` MCP tool** — exposes converge behavior to editor LLMs.

### Changed

- `init` now creates `vibe.config.json` with sensible defaults.
- Cursor rules use `alwaysApply: true` to inject into every conversation.

---

## [0.1.0] — 2026-04-10

### Added

- Initial release.
- MCP server with 11 tools: `scan_codebase`, `login`, `scan_page_elements`, `explore_page`, `execute_scenario`, `get_coverage`, `suggest_tests`, `take_screenshot`, `generate_report`, `run_full_test`, `cleanup`.
- CLI: `vibe-test run`, `vibe-test reset`, `vibe-test report`.
- Framework detection: Next.js App Router, Next.js Pages Router, React SPA, Express.
- Static code analysis: routes, forms, buttons, dialogs, feature extraction.
- Playwright browser engine: scenario runner, page explorer, heuristic verifier.
- Memory system: persists selectors, credentials, flaky flows, run history.
- HTML report: self-contained, dark theme, embedded screenshots.
- `VIBE.md` support: project-specific login URL, credentials, blocklist, flaky routes.
- Action blocklist: prevents destructive interactions during exploration.
