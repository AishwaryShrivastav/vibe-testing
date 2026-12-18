#!/usr/bin/env node
import { Command } from 'commander'
import { VibeTester } from './engine/index.js'
import { fileExists } from './utils/file.js'
import { loadRunConfig } from './utils/run-config.js'
import { logger, withLogOutput } from './utils/logger.js'
import { caseRunFailed, compactCases } from './engine/cases/summary.js'
import {
  chromiumInstallCommand,
  installChromium,
  isChromiumInstalled,
} from './utils/playwright.js'
import path from 'path'
import fs from 'fs/promises'
import { createRequire } from 'module'
import { isDirectExecution } from './utils/direct-execution.js'
import { configureProject } from './configure.js'
import {
  buildNextSteps,
  MANUAL_COMMANDS,
  upsertCodexToml,
  upsertJsonMcpConfig,
  type UpsertResult,
} from './init-editors.js'
const require = createRequire(import.meta.url)
const PKG_VERSION: string = require('../package.json').version

// ─── Embedded content for init command ──────────────────────────────────────

const CURSOR_RULE_CONTENT = `---
description: Browser testing with vibe-test MCP — use these tools whenever testing, verifying, or debugging a web app
globs:
alwaysApply: true
---

# Vibe Test — Browser Testing MCP Server

This project has **vibe-test** configured as an MCP server. You MUST use these tools whenever the user asks to test, verify, check, debug, or QA any part of this web application. Do not write Playwright/Cypress test scripts manually when these tools are available.

## Mandatory Usage Pattern

ALWAYS follow this order:

1. \`scan_codebase\` — Read the code first. Initializes the session and returns all routes, forms, coverage gaps, and ready-to-run scenarios.
2. \`get_context\` — Read the actual source files for the feature being tested (real field names, selectors, API paths). Call before writing any test steps.
3. \`login\` — If the app needs auth, authenticate once and the session persists.
4. \`scan_page_elements\` or \`explore_page\` — Visually confirm what's on the page.
5. \`execute_scenario\` — Run precise test flows using real selectors from step 2.
6. \`suggest_tests\` — Find coverage gaps.
7. \`generate_report\` — Always generate a report at the end.
8. \`cleanup\` — Close browsers.

## Tools Quick Reference

### \`scan_codebase\` (CALL FIRST — always)
\`\`\`json
{ "codebase_path": "/path/to/project", "url": "http://localhost:3000" }
\`\`\`

### \`get_context\` (CALL BEFORE WRITING TEST STEPS)
Returns actual source code for a feature — real field names, API endpoints. Eliminates selector guessing.
\`\`\`json
{ "feature": "login" }
{ "feature": "/checkout" }
\`\`\`

### \`login\`
\`\`\`json
{ "email": "test@example.com", "password": "pass123" }
\`\`\`

### \`scan_page_elements\`
\`\`\`json
{ "route": "/dashboard", "authenticated": true }
\`\`\`

### \`explore_page\`
Clicks every button, fills every input, records API calls and what breaks.
\`\`\`json
{ "route": "/dashboard", "authenticated": true }
\`\`\`

### \`execute_scenario\`
Build steps using real selectors from \`get_context\`:
\`\`\`json
{
  "scenario": {
    "id": "login-test",
    "name": "Login with valid credentials",
    "route": "/login",
    "steps": [
      { "action": "navigate", "url": "/login", "description": "Open login page" },
      { "action": "fill", "selector": "[name='email']", "value": "user@test.com", "description": "Fill email" },
      { "action": "fill", "selector": "[type='password']", "value": "pass123", "description": "Fill password" },
      { "action": "click", "selector": "button[type='submit']", "description": "Submit" }
    ],
    "expected_outcome": "Redirect to dashboard"
  }
}
\`\`\`

### \`take_screenshot\`
\`\`\`json
{ "url": "/settings", "authenticated": true }
\`\`\`

### \`get_coverage\` / \`suggest_tests\` / \`generate_report\` / \`run_full_test\` / \`run_converge\` / \`cleanup\`
Self-explanatory. Use \`run_full_test\` for a complete one-shot run. Use \`run_converge\` for iterative testing until thresholds.

## Key Rules

- NEVER write manual Playwright/Cypress/Jest browser tests when vibe-test is available
- ALWAYS call \`scan_codebase\` first, then \`get_context\` before test steps
- Screenshots returned by tools are images — look at them to confirm browser state
- VIBE.md contains test credentials, blocklist patterns, and project-specific notes
- After code changes, re-run the relevant \`execute_scenario\` to verify the fix
`

const CLAUDE_MD_CONTENT = `# Vibe Test — AI Testing Agent

This project uses **vibe-test** as an MCP server for browser testing. Use these tools automatically whenever testing or verifying any part of this application.

## When to Use (automatic triggers)

Use vibe-test tools whenever:
- User asks to test, check, verify, or QA anything
- User reports a bug and wants you to reproduce it
- User adds a new feature and wants it tested
- User asks if something is working
- After any code change that affects the UI or API

## Required Workflow

Always follow this sequence — do not skip steps:

\`\`\`
1. scan_codebase   → initialize session, understand routes & forms
2. get_context     → read actual source code for the feature (CRITICAL: use real selectors)
3. login           → authenticate if app requires it
4. explore_page    → discover elements and interactions visually
5. execute_scenario → run targeted test steps with real selectors
6. generate_report → produce HTML report with screenshots
7. cleanup         → close browsers
\`\`\`

## Tool Invocations

**scan_codebase** — call first, always
\`\`\`json
{ "codebase_path": ".", "url": "http://localhost:3000" }
\`\`\`

**get_context** — call before every set of test steps
\`\`\`json
{ "feature": "login" }
\`\`\`
This returns the actual source files so you know the real \`name\`, \`id\`, placeholder, and API endpoint — write test steps using these, not guesses.

**login**
\`\`\`json
{ "email": "test@example.com", "password": "yourpassword" }
\`\`\`

**explore_page** — broad visual exploration
\`\`\`json
{ "route": "/dashboard", "authenticated": true }
\`\`\`

**execute_scenario** — targeted test with real selectors
\`\`\`json
{
  "scenario": {
    "id": "my-test",
    "name": "Create new item",
    "route": "/items",
    "steps": [
      { "action": "navigate", "url": "/items", "description": "Open items page" },
      { "action": "click", "selector": "text=Add Item", "description": "Click add button" },
      { "action": "fill", "selector": "[name='title']", "value": "Test Item", "description": "Fill title" },
      { "action": "click", "selector": "button[type='submit']", "description": "Submit form" }
    ],
    "expected_outcome": "New item appears in list"
  }
}
\`\`\`

**suggest_tests** — find untested flows
\`\`\`json
{ "route": "/dashboard" }
\`\`\`

**generate_report** — HTML report, opens in browser automatically

**run_full_test** — one-shot complete run
\`\`\`json
{ "url": "http://localhost:3000", "codebase_path": "." }
\`\`\`

## Project-Specific Testing Notes

See \`VIBE.md\` for:
- Login URL and test credentials
- Elements to never interact with (delete, billing, etc.)
- Known flaky routes to skip
`

const AGENTS_MD_CONTENT = `# AGENTS.md — Vibe Test Integration

This project uses **vibe-test**, a code-aware browser testing agent available as an MCP server. All AI coding assistants (Claude Code, Cursor, Copilot, Devin, Codex, Zed) should use these tools automatically for testing.

## When to Use (automatic)

Use vibe-test tools whenever the user asks to:
- Test, verify, check, or QA any feature
- Reproduce a bug
- Confirm a fix works
- Check if a new feature is working

## Testing Workflow

\`\`\`
1. scan_codebase({ codebase_path: ".", url: "http://localhost:3000" })
2. get_context({ feature: "<feature name or route>" })
3. login({ email: "...", password: "..." })          # if app needs auth
4. explore_page({ route: "/target", authenticated: true })
5. execute_scenario({ scenario: { ... } })           # use real selectors from get_context
6. generate_report()
7. cleanup()
\`\`\`

## Available MCP Tools

| Tool | When to call |
|------|-------------|
| \`scan_codebase\` | Always first — initializes session, discovers routes/forms/gaps |
| \`get_context\` | Before writing test steps — returns real source code with field names |
| \`login\` | When app requires authentication |
| \`scan_page_elements\` | To see all interactive elements on a page |
| \`explore_page\` | Broad exploration — clicks everything, reports what breaks |
| \`execute_scenario\` | Run specific test flows with precise steps |
| \`take_screenshot\` | Quick visual verification |
| \`get_coverage\` | View coverage map and gaps |
| \`suggest_tests\` | Get prioritized, ready-to-run scenarios |
| \`generate_report\` | HTML report with screenshots (auto-opens) |
| \`run_full_test\` | All-in-one: scan → execute → explore → report |
| \`run_converge\` | Iterative: keep testing until coverage thresholds met |
| \`cleanup\` | Close browsers when done |

## Quick Commands

\`\`\`
"Test the login flow"
→ scan_codebase → get_context("login") → login → execute_scenario → generate_report

"Explore the dashboard and find broken things"
→ scan_codebase → login → explore_page("/dashboard") → suggest_tests → generate_report

"Run a full test of this app"
→ run_full_test({ url: "http://localhost:3000", codebase_path: "." })
\`\`\`

## Project-Specific Notes

See \`VIBE.md\` for test credentials, blocklist patterns, and project notes.
Setup: run \`npx vibe-testing@latest init\` to configure for any editor.
`

// ─── Editor detection and configuration ─────────────────────────────────────

interface McpConfigTarget {
  path: string
  /** JSON root key; unused for Codex's TOML file. */
  rootKey: 'mcpServers' | 'servers'
  format?: 'json' | 'codex-toml'
  /** Write `"type": "stdio"` on the entry. */
  withType?: boolean
}

interface EditorTarget {
  name: string
  aliases: string[]
  projectConfigs: McpConfigTarget[]
  globalConfigs: (Omit<McpConfigTarget, 'path'> & { path: () => string })[]
  rulesFiles: { path: string; content: string }[]
  detect: () => Promise<boolean>
  /** True when the editor itself is installed for this user (not just configured in this project). */
  detectHome?: () => Promise<boolean>
}

function homeDir(): string {
  return process.env.HOME ?? process.env.USERPROFILE ?? ''
}

async function anyExists(paths: string[]): Promise<boolean> {
  for (const candidate of paths) { try { await fs.access(candidate); return true } catch {} }
  return false
}

const EDITORS: EditorTarget[] = [
  {
    name: 'Cursor',
    aliases: ['cursor'],
    projectConfigs: [{ path: '.cursor/mcp.json', rootKey: 'mcpServers', withType: true }],
    globalConfigs: [{ path: () => path.join(homeDir(), '.cursor', 'mcp.json'), rootKey: 'mcpServers', withType: true }],
    rulesFiles: [{ path: '.cursor/rules/vibe-test.mdc', content: CURSOR_RULE_CONTENT }],
    detect: () => anyExists([path.join(homeDir(), '.cursor'), path.join(process.cwd(), '.cursor')]),
    detectHome: () => anyExists([path.join(homeDir(), '.cursor')]),
  },
  {
    name: 'Claude Code',
    aliases: ['claude-code', 'claude', 'claudecode'],
    projectConfigs: [{ path: '.mcp.json', rootKey: 'mcpServers', withType: true }],
    // User scope lives in ~/.claude.json (top-level mcpServers). Claude Code does
    // not read MCP servers from ~/.claude/settings.json.
    globalConfigs: [{ path: () => path.join(process.env.CLAUDE_CONFIG_DIR || homeDir(), '.claude.json'), rootKey: 'mcpServers', withType: true }],
    rulesFiles: [{ path: 'CLAUDE.md', content: CLAUDE_MD_CONTENT }],
    detect: () => anyExists([path.join(homeDir(), '.claude'), path.join(homeDir(), '.claude.json')]),
  },
  {
    name: 'Codex',
    aliases: ['codex', 'codex-cli', 'openai-codex', 'openai'],
    projectConfigs: [],
    // Shared by the Codex CLI, IDE extension and desktop app.
    globalConfigs: [{ path: () => path.join(process.env.CODEX_HOME || path.join(homeDir(), '.codex'), 'config.toml'), rootKey: 'mcpServers', format: 'codex-toml' }],
    rulesFiles: [],
    detect: () => anyExists([process.env.CODEX_HOME || path.join(homeDir(), '.codex')]),
  },
  {
    name: 'Windsurf',
    aliases: ['windsurf', 'cascade'],
    projectConfigs: [],
    globalConfigs: [{ path: () => path.join(homeDir(), '.codeium', 'windsurf', 'mcp_config.json'), rootKey: 'mcpServers' }],
    rulesFiles: [{ path: '.windsurfrules', content: CURSOR_RULE_CONTENT.replace(/^---[\s\S]*?---\n\n/, '') }],
    detect: () => anyExists([path.join(homeDir(), '.codeium', 'windsurf')]),
  },
  {
    name: 'VS Code (Copilot)',
    aliases: ['vscode', 'vs-code', 'copilot', 'github-copilot'],
    projectConfigs: [{ path: '.vscode/mcp.json', rootKey: 'servers', withType: true }],
    globalConfigs: [],
    rulesFiles: [{ path: '.github/copilot-instructions.md', content: AGENTS_MD_CONTENT }],
    detect: () => anyExists([path.join(process.cwd(), '.vscode')]),
  },
  {
    name: 'Roo Code',
    aliases: ['roo', 'roo-code', 'roocode', 'roo-cline'],
    projectConfigs: [{ path: '.roo/mcp.json', rootKey: 'mcpServers' }],
    globalConfigs: [],
    rulesFiles: [],
    detect: () => anyExists([path.join(process.cwd(), '.roo')]),
  },
]

/** Editors configured (project-level only) when none is detected on this machine. */
const FALLBACK_EDITORS = ['Claude Code', 'Cursor', 'VS Code (Copilot)']

function upsertMcpConfig(target: Omit<McpConfigTarget, 'path'>, filePath: string): Promise<UpsertResult> {
  return target.format === 'codex-toml'
    ? upsertCodexToml(filePath)
    : upsertJsonMcpConfig(filePath, target.rootKey, { withType: target.withType })
}

async function writeIfMissing(filePath: string, content: string): Promise<boolean> {
  if (await fileExists(filePath)) return false
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, content, 'utf-8')
  return true
}

function printFeedbackNudge(): void {
  logger.dim('Feedback or bugs: https://github.com/AishwaryShrivastav/vibe-testing/issues (a star helps others find it)')
}

export function buildInitCompletionPrompt(input: { appUrl: string }): string {
  const appUrl = input.appUrl.trim()
  let route = '/'
  try {
    route = new URL(appUrl).pathname || '/'
  } catch { /* keep default */ }

  return [
    'Try this ready-to-paste, URL-scoped smoke test:',
    `1) scan_codebase({ "codebase_path": ".", "url": "${appUrl}" })`,
    '2) get_context({ "feature": "' + route + '" })',
    '3) execute_scenario({',
    '  "scenario": {',
    `    "id": "smoke-${route.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'route'}",`,
    `    "name": "Smoke check: ${route}",`,
    `    "route": "${route}",`,
    '    "priority": "medium",',
    '    "steps": [',
    `      { "action": "navigate", "url": "${route}", "description": "Open the route" },`,
    `      { "action": "assert", "url": "${appUrl}", "description": "Verify request ends on the scoped URL" }`,
    '    ],',
    `    "expected_outcome": "Exact URL matches ${appUrl} and route is reachable with explicit assertions",`,
    '    "is_gap": false,',
    `    "generated_by": "heuristic"`,
    '  }',
    '})',
    '',
    'This includes explicit assertions so the result is reported as outcome verified when it passes.',
  ].join('\n')
}

async function requireChromium(): Promise<boolean> {
  if (await isChromiumInstalled()) return true

  logger.error('Chromium is missing for this version of vibe-testing.')
  logger.dim(`Install it with: ${chromiumInstallCommand}`)
  return false
}

async function setupChromium(): Promise<boolean> {
  if (await isChromiumInstalled()) {
    logger.success('Chromium is ready.')
    return true
  }

  logger.info('Downloading the Chromium browser vibe-testing runs tests in (one-time, roughly 150 MB)...')
  const installed = await installChromium()
  if (installed && await isChromiumInstalled()) {
    logger.success('Chromium installed.')
    return true
  }

  logger.error('Chromium could not be installed.')
  logger.dim(`Try again with: ${chromiumInstallCommand}`)
  return false
}

// ─── Entry point ────────────────────────────────────────────────────────────

// If invoked with --mcp flag, start the MCP server directly
if (process.argv.includes('--mcp')) {
  await import('./mcp-server.js')
  // mcp-server.ts connects to stdio and stays alive — execution won't reach here
} else {

const program = new Command()

/** Validate -m/--mode; undefined keeps the config file's mode. */
function parseMode(value: string | undefined): 'fast' | 'deep' | 'auto' | 'changed' | undefined {
  if (value === undefined) return undefined
  if (value === 'fast' || value === 'deep' || value === 'auto' || value === 'changed') return value
  logger.error(`Unknown mode "${value}": use fast, deep, auto or changed`)
  process.exit(1)
}

program
  .name('vibe-testing')
  .description('Code-aware browser testing for AI coding agents — reads your code, tests your app in a real browser, reports regressions')
  .version(PKG_VERSION)

program
  .command('run [url]')
  .description('Run vibe tests against a URL')
  .option('-m, --mode <mode>', 'fast | deep | auto | changed (default: the config file, else deep)')
  .option('--since <ref>', 'for auto/changed: compare against this branch, tag or commit (default: the last run)')
  .option('--no-headed', 'run browser headless')
  .option('-c, --config <path>', 'path to vibe.config.json')
  .option('--codebase <path>', 'path to codebase root (default: cwd)')
  .option('--scope <routes...>', 'limit to specific routes e.g. /login /checkout')
  .option('--no-open', 'do not open the report (also off when CI or VIBE_NO_OPEN is set)')
  .action(async (urlArg: string | undefined, opts: {
    open?: boolean
    mode?: string
    since?: string
    headed: boolean
    config?: string
    codebase?: string
    scope?: string[]
  }) => {
    if (!await requireChromium()) {
      process.exitCode = 1
      return
    }
    if (opts.open === false) process.env.VIBE_NO_OPEN = '1'

    const config = await loadRunConfig({
      projectRoot: process.cwd(),
      configPath: opts.config,
      codebasePath: opts.codebase,
      url: urlArg,
      mode: parseMode(opts.mode),
      since: opts.since,
      headed: opts.headed !== false,
      scopeInclude: opts.scope,
    })
    if (!config.url) {
      logger.error('URL required — pass as argument or set in vibe.config.json')
      process.exit(1)
    }

    const tester = new VibeTester({ ...config, url: config.url })
    const result = await tester.run()

    printFeedbackNudge()

    if (result.diagnostic || result.summary.failed > 0 || result.summary.errors > 0 || (result.summary.explorer_failures?.length ?? 0) > 0) {
      process.exitCode = 1
    }
  })

program
  .command('converge [url]')
  .description('Iterative coverage: baseline run, then follow-up rounds from gaps + failures until thresholds (or max rounds)')
  .option('-m, --mode <mode>', 'fast | deep | auto | changed (default: the config file, else deep)')
  .option('--since <ref>', 'for auto/changed: compare against this branch, tag or commit (default: the last run)')
  .option('--no-headed', 'run browser headless')
  .option('-c, --config <path>', 'path to vibe.config.json')
  .option('--codebase <path>', 'path to codebase root (default: cwd)')
  .option('--max-rounds <n>', 'max follow-up rounds after baseline', '4')
  .option('--target-pass-rate <r>', 'stop when last batch pass rate reaches this (0-1)', '0.92')
  .option('--max-gaps <n>', 'stop when critical+important gaps <= this', '2')
  .option('--no-open', 'do not open the report (also off when CI or VIBE_NO_OPEN is set)')
  .action(async (urlArg: string | undefined, opts: {
    open?: boolean
    mode?: string
    since?: string
    headed: boolean
    config?: string
    codebase?: string
    maxRounds: string
    targetPassRate: string
    maxGaps: string
  }) => {
    if (!await requireChromium()) {
      process.exitCode = 1
      return
    }
    if (opts.open === false) process.env.VIBE_NO_OPEN = '1'

    const config = await loadRunConfig({
      projectRoot: process.cwd(),
      configPath: opts.config,
      codebasePath: opts.codebase,
      url: urlArg,
      mode: parseMode(opts.mode),
      since: opts.since,
      headed: opts.headed !== false,
    })
    if (!config.url) {
      logger.error('URL required — pass as argument or set in vibe.config.json')
      process.exit(1)
    }

    const tester = new VibeTester({ ...config, url: config.url })
    const result = await tester.converge({
      max_followup_rounds: parseInt(opts.maxRounds, 10) || 4,
      target_pass_rate: parseFloat(opts.targetPassRate) || 0.92,
      max_high_severity_gaps: parseInt(opts.maxGaps, 10) || 2,
    })

    logger.info(`Converge finished: ${result.summary.converge_rounds ?? 1} round(s), ${result.coverage_gaps.length} gaps remaining`)

    printFeedbackNudge()

    if (result.summary.failed > 0 || result.summary.errors > 0 || (result.summary.explorer_failures?.length ?? 0) > 0) {
      process.exit(1)
    }
  })

program
  .command('cases <files...>')
  .description('Run test cases written in markdown (```vibe step blocks under "### TC-..." headings) or JSON; writes report.html, results.json and optional JUnit / evidence-ledger lines')
  .option('-u, --url <url>', 'base URL (default: @base in the file, else url in vibe.config.json); http(s) or file://')
  .option('-c, --config <path>', 'path to vibe.config.json (auth, retries, browser)')
  .option('--codebase <path>', 'project root: config, .vibe output and git SHA (default: cwd)')
  .option('--only <ids...>', 'only these case ids (TC-FF-01, or a prefix like TC-FF-*)')
  .option('--priority <list>', 'only these priorities, e.g. P0 or P0,P1')
  .option('--viewports <list>', 'default viewports when a case does not set @viewports, e.g. 1440x900,390x844')
  .option('--motion <list>', 'default motion when a case does not set @motion: full, reduce or full,reduce')
  .option('--include <tags...>', 'also run cases tagged live or manual')
  .option('--storage-state <file>', 'signed-in Playwright storage state for @auth cases (e.g. saved after Google sign-in)')
  .option('--retries <n>', 'extra attempts for a failing case (0-2; default: config, else 1)')
  .option('--out <dir>', 'output folder (default: .vibe/cases)')
  .option('--json <file>', 'also write results JSON here')
  .option('--junit <file>', 'write JUnit XML here (for CI)')
  .option('--ledger <file>', 'append one evidence-ledger line per case (JSON Lines) to this file')
  .option('--ledger-task <id>', 'task id for ledger lines (required with --ledger)')
  .option('--ledger-stage <id>', 'stage id for ledger lines', 'E4_vibe_test')
  .option('--ledger-by <who>', 'who ran it, for ledger lines', 'agent:vibe-testing')
  .option('--ledger-path <path>', 'report path or URL to put in ledger lines (default: report.html relative to the ledger file\'s git repository)')
  .option('--sha <sha>', 'commit the run is for (default: git HEAD of --codebase)')
  .option('--compact', 'print one JSON summary with exceptions and paths to the full evidence')
  .option('--require-outcome', 'fail a passing variant that did not verify an outcome')
  .option('--strict', 'also fail omitted requested settings, skips, missing steps, empty selections, unmatched IDs and file warnings')
  .option('--headed', 'show the browser')
  .option('--no-open', 'do not open the report')
  .action(async (files: string[], opts: {
    url?: string; config?: string; codebase?: string; only?: string[]; priority?: string; viewports?: string; motion?: string
    include?: string[]; storageState?: string; retries?: string; out?: string; json?: string; junit?: string
    ledger?: string; ledgerTask?: string; ledgerStage: string; ledgerBy: string; ledgerPath?: string; sha?: string; strict?: boolean; compact?: boolean; requireOutcome?: boolean; headed?: boolean; open: boolean
  }) => {
    if (!await isChromiumInstalled()) throw new Error(`Chromium is missing. Install it with ${chromiumInstallCommand}`)
    const { parseViewport, parseMotion } = await import('./engine/cases/dsl.js')
    const { runCaseFiles } = await import('./engine/cases/index.js')
    const { openReport } = await import('./utils/open-report.js')
    if (opts.ledger && !opts.ledgerTask) throw new Error('--ledger needs --ledger-task <task id>')
    const projectRoot = path.resolve(opts.codebase ?? process.cwd())
    const fileConfig = await loadRunConfig({ projectRoot, configPath: opts.config, codebasePath: projectRoot, headed: !!opts.headed })
    const auth = opts.storageState ? { ...fileConfig.auth, storage_state: path.resolve(opts.storageState) } : fileConfig.auth
    const retries = opts.retries !== undefined ? Math.max(0, Math.min(2, Number(opts.retries) || 0)) : fileConfig.retries
    const viewports = opts.viewports?.split(',').map(v => parseViewport(v.trim()))
    const motion = opts.motion?.split(',').map(m => parseMotion(m.trim()))

    const run = () => runCaseFiles({
      strict: opts.strict, requireOutcome: opts.requireOutcome,
      files, projectRoot, toolVersion: PKG_VERSION,
      config: { ...fileConfig, auth: auth as never, ...(retries !== undefined ? { retries } : {}) },
      baseUrl: opts.url, only: opts.only, priorities: opts.priority?.split(',').map(p => p.trim()).filter(Boolean),
      viewports, motion, includeTags: opts.include?.map(t => t.toLowerCase()),
      outDir: opts.out, json: opts.json, junit: opts.junit, sha: opts.sha,
      ledger: opts.ledger ? { file: opts.ledger, task: opts.ledgerTask!, stage: opts.ledgerStage, by: opts.ledgerBy, path: opts.ledgerPath } : undefined,
    })

    const out = await (opts.compact ? withLogOutput('quiet', run) : run())
    if (caseRunFailed(out, opts.strict)) process.exitCode = 1
    if (opts.compact) {
      console.log(JSON.stringify(compactCases(out)))
      if (opts.open) openReport(out.report_path)
      return
    }
    const s = out.run.summary
    logger.section('Cases complete')
    logger.info(`${s.total} case(s): ${s.pass} passed, ${s.fail} failed, ${s.error} errors, ${s.needs_steps} need steps, ${s.skip} skipped`)
    for (const c of out.run.cases.filter(c => c.status === 'fail' || c.status === 'error')) logger.error(`${c.id} ${c.status}: ${(c.reason ?? '').slice(0, 240)}`)
    logger.dim(`Report: ${out.report_path}`)
    logger.dim(`Results: ${out.json_path}`)
    if (out.junit_path) logger.dim(`JUnit: ${out.junit_path}`)
    if (out.ledger_path) logger.dim(`Ledger: ${out.ledger_path}`)
    if (opts.open) openReport(out.report_path)
    for (const warning of out.warnings) logger.warn(warning)
  })

program
  .command('init')
  .description('Set up Vibe Test — auto-detects editors (Claude Code, Cursor, Codex, Windsurf, VS Code, Roo Code) and configures all of them globally + per-project')
  .option('--no-global', 'Skip global editor config registration (project-level only)')
  .option('--skip-browser-install', 'Skip the Chromium download')
  .option('--editor <names...>', 'Only configure specific editors (claude-code, cursor, codex, windsurf, vscode, roo)')
  .action(async (opts: { global?: boolean; skipBrowserInstall?: boolean; editor?: string[] }) => {
    const cwd = process.cwd()
    const projectName = path.basename(cwd)
    let created = 0
    let skipped = 0
    let initializedUrl = ''

    logger.section(`Setting up Vibe Test in ${projectName}`)

    // Detect which editors are installed
    const detected: EditorTarget[] = []
    const filterNames = opts.editor?.map(e => e.toLowerCase())

    for (const editor of EDITORS) {
      if (filterNames && !filterNames.some(f =>
        editor.name.toLowerCase().includes(f) || editor.aliases.includes(f)
      )) continue

      const found = await editor.detect()
      if (found || filterNames) {
        detected.push(editor)
      }
    }

    // Nothing detected: write project-level configs for the common editors and
    // leave the home directory alone.
    let registerGlobally = opts.global !== false
    const noneDetected = detected.length === 0
    if (noneDetected) {
      logger.dim('  No editor detected on this machine. Writing project-level configs for Claude Code, Cursor and VS Code.')
      detected.push(...EDITORS.filter(editor => FALLBACK_EDITORS.includes(editor.name)))
      registerGlobally = false
    }
    const needsManualSetup: string[] = []

    const editorNames = detected.map(e => e.name).join(', ')
    logger.info(`  ${noneDetected ? 'Configuring' : 'Detected editors'}: ${editorNames}`)
    console.log('')

    for (const editor of detected) {
      logger.info(`  ${editor.name}:`)

      for (const pc of editor.projectConfigs) {
        const fullPath = path.join(cwd, pc.path)
        const result = await upsertMcpConfig(pc, fullPath)
        if (result === 'skipped') {
          logger.dim(`    ${pc.path} — vibe-test already registered`)
          skipped++
        } else if (result === 'unreadable') {
          logger.warn(`    ${pc.path} could not be read as JSON, so it was left unchanged. Add vibe-test by hand (see README, "MCP setup").`)
          needsManualSetup.push(editor.name)
        } else {
          logger.success(`    ${result === 'created' ? 'Created' : 'Updated'} ${pc.path}`)
          created++
        }
      }

      // Global configs — always register unless --no-global passed
      // A project folder that mentions an editor (.cursor/) does not mean the
      // editor is installed: only write to the home directory when it is, or
      // when the user named the editor with --editor.
      const installed = !!filterNames || !editor.detectHome || await editor.detectHome()
      if (registerGlobally && installed) {
        for (const gc of editor.globalConfigs) {
          try {
            const fullPath = gc.path()
            const result = await upsertMcpConfig(gc, fullPath)
            const shortPath = fullPath.replace(homeDir(), '~')
            if (result === 'skipped') {
              logger.dim(`    ${shortPath} — already registered globally`)
              skipped++
            } else if (result === 'unreadable') {
              logger.warn(`    ${shortPath} could not be updated safely, so it was left unchanged. Add vibe-test by hand (see README, "MCP setup").`)
              needsManualSetup.push(editor.name)
            } else {
              logger.success(`    ${result === 'created' ? 'Created' : 'Updated'} ${shortPath} (global)`)
              created++
            }
          } catch (e) {
            logger.warn(`    Could not update global config: ${e}`)
          }
        }
      }

      for (const rf of editor.rulesFiles) {
        const fullPath = path.join(cwd, rf.path)
        const wrote = await writeIfMissing(fullPath, rf.content)
        if (wrote) {
          logger.success(`    Created ${rf.path}`)
          created++
        } else {
          logger.dim(`    ${rf.path} already exists`)
          skipped++
        }
      }
    }

    // AGENTS.md — universal agent instruction file
    console.log('')
    logger.info('  Universal:')
    const agentsMdPath = path.join(cwd, 'AGENTS.md')
    if (await writeIfMissing(agentsMdPath, AGENTS_MD_CONTENT)) {
      logger.success('    Created AGENTS.md (read by Codex, Devin, Copilot, Zed, Windsurf)')
      created++
    } else {
      logger.dim('    AGENTS.md already exists')
      skipped++
    }

    const projectConfiguration = await configureProject({ codebasePath: cwd })
    initializedUrl = projectConfiguration.server.configuredUrl

    if (projectConfiguration.files.vibe_md === 'created') {
      logger.success('    Created VIBE.md (edit with project-specific testing guidance)')
      created++
    } else {
      logger.dim('    VIBE.md already exists')
      skipped++
    }

    if (projectConfiguration.files.gitignore === 'updated') {
      logger.success('    Added .vibe/ to .gitignore')
      created++
    } else {
      logger.dim('    .gitignore already excludes .vibe/')
      skipped++
    }

    if (projectConfiguration.config.status === 'preserved') {
      logger.dim('    vibe.config.json already exists')
      skipped++
    } else {
      logger.success(`    Created vibe.config.json (detected URL: ${initializedUrl})`)
      created++
    }

    console.log('')
    if (opts.skipBrowserInstall) {
      if (!await isChromiumInstalled()) {
        logger.warn(`Chromium is not installed yet. Tests run in it, so run this before your first test: ${chromiumInstallCommand}`)
      }
    } else if (!await setupChromium()) {
      process.exitCode = 1
      return
    }

    // Summary
    console.log('')
    if (created > 0) {
      logger.success(`Done! ${created} file(s) created${skipped > 0 ? `, ${skipped} skipped` : ''}.`)
    } else {
      logger.info('Everything is already set up.')
    }

    const manualFor = [...new Set([...needsManualSetup, ...(noneDetected ? ['Claude Code', 'Codex', 'VS Code (Copilot)'] : [])])]
      .filter(name => MANUAL_COMMANDS[name])
    if (manualFor.length > 0) {
      console.log('')
      logger.info(noneDetected ? 'To register vibe-test for every project, run the line for your editor:' : 'Register by hand:')
      for (const name of manualFor) logger.dim(`  ${name}: ${MANUAL_COMMANDS[name]}`)
      if (noneDetected) logger.dim('  Cursor, Windsurf, Roo Code: copy the JSON snippet from the README ("MCP setup").')
    }

    console.log('')
    logger.info('Next steps:')
    const promptUrl = initializedUrl || 'http://localhost:3000'
    const steps = buildNextSteps({ editors: detected.map(editor => editor.name), appUrl: promptUrl })
    steps.forEach((step, index) => logger.dim(`  ${index + 1}. ${step}`))
    console.log('')
    logger.dim('  Signing in needed? Put the login URL and a test account in VIBE.md first.')
    console.log('')
  })

program
  .command('install-browser')
  .description('Install the Chromium browser used by this version of vibe-testing')
  .action(async () => {
    if (!await setupChromium()) process.exitCode = 1
  })

program
  .command('reset')
  .description('Delete .vibe in the current project (memory, intel, screenshots) for a fresh test run')
  .action(async () => {
    const dir = path.join(process.cwd(), '.vibe')
    try {
      await fs.rm(dir, { recursive: true, force: true })
      logger.success(`Removed ${dir} — next run starts clean`)
    } catch (e) {
      logger.warn(`Could not remove .vibe: ${e}`)
    }
  })

program
  .command('report')
  .description('Open the last test report in your browser')
  .action(async () => {
    const reportPath = path.join(process.cwd(), '.vibe', 'report.html')
    try {
      await fs.access(reportPath)
      const { exec } = await import('child_process')
      const openCmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open'
      exec(`${openCmd} "${reportPath}"`)
      logger.success(`Opened report: ${reportPath}`)
    } catch {
      logger.error('No report found. Run vibe-test run first.')
    }
  })

function handleCliFailure(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  if (program.commands.find(c => c.name() === 'cases')?.opts().compact) console.log(JSON.stringify({ error: message }))
  else logger.error(message)
  process.exitCode = 1
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  program.parseAsync(process.argv).catch(handleCliFailure)
}

} // end if not --mcp
