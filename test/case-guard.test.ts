import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chromium } from 'playwright'
import { VibeConfigSchema } from '../src/types/config.js'
import { runScenarioWithRetry } from '../src/engine/browser/runner.js'
import { parseCaseMarkdown } from '../src/engine/cases/parse.js'
import { toLedger } from '../src/engine/cases/reports.js'
import { runCases, type CaseRunOptions } from '../src/engine/cases/run.js'

vi.mock('../src/utils/file.js', () => ({ ensureDir: vi.fn() }))
vi.mock('../src/engine/browser/runner.js', () => ({ runScenarioWithRetry: vi.fn() }))
vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn(async () => ({
      newContext: async () => ({ setDefaultTimeout() {}, close: async () => {} }),
      close: async () => {},
    })),
  },
}))

const config = VibeConfigSchema.parse({ url: 'http://localhost' })
const opts: CaseRunOptions = { outDir: 'out', projectRoot: '.' }
const file = (name = 'a.md', options = '') =>
  parseCaseMarkdown('### TC-1 Home\n```vibe\n' + options + '\nopen /\n```', name)
const runScenario = vi.mocked(runScenarioWithRetry)

beforeEach(() => {
  vi.clearAllMocks()
  runScenario.mockImplementation(async (scenario, _ctx, _config, dir) => ({
    scenario, status: 'pass', duration_ms: 1, step_logs: [], screenshot_path: path.join(dir, scenario.id + '.png'),
  }))
})

describe('case variant guards', () => {
  it.each([
    ['@motion', /motion/],
    ['@viewports', /viewport/],
  ] as const)('rejects an empty %s before signing in', async (directive, reason) => {
    const run = await runCases([file('a.md', '@auth\n' + directive)], config, opts)
    expect(run.cases[0]).toMatchObject({ status: 'error', variants: [], reason: expect.stringMatching(reason) })
    expect(chromium.launch).not.toHaveBeenCalled()
  })

  it.each([
    { viewports: [] }, { viewports: [[0, 800]] }, { motion: [] },
    { motion: ['full', 'invalid'] }, { motion: 'reduce' }, { motion: null },
  ])('rejects invalid run defaults %j without running any variant', async overrides => {
    const run = await runCases([file()], config, { ...opts, ...overrides } as CaseRunOptions)
    expect(run.summary).toMatchObject({ error: 1, pass: 0, skip: 0 })
    expect(chromium.launch).not.toHaveBeenCalled()
  })

  it('uses case overrides before validating run defaults', async () => {
    const run = await runCases([file('a.md', '@motion reduce')], config, { ...opts, motion: [] })
    expect(run.cases[0]).toMatchObject({ status: 'pass', variants: [{ name: '1280x800 reduce' }] })
  })

  it('fails a smoke-only pass in the variant, case and ledger only when an outcome is required', async () => {
    runScenario.mockImplementation(async scenario => ({
      scenario, status: 'pass', verification_status: 'smoke_check_passed', duration_ms: 1, step_logs: [],
    }))
    expect((await runCases([file()], config, opts)).summary.pass).toBe(1)
    const run = await runCases([file()], config, { ...opts, requireOutcome: true })
    const reason = 'No verified outcome. Add an assertion.'
    expect(run.summary).toMatchObject({ pass: 0, fail: 1 })
    expect(run.cases[0]).toMatchObject({
      status: 'fail', reason: `1280x800 full: ${reason}`,
      variants: [{ status: 'fail', reason, result: { status: 'fail', verification_status: 'smoke_check_passed' } }],
    })
    const ledger = JSON.parse(toLedger(run, { task: 'test', stage: 'test', by: 'test' }))
    expect(ledger).toMatchObject({ result: 'fail', summary: expect.stringContaining(reason) })
  })

  it('requires verified outcomes on every variant, including those with no verification status', async () => {
    runScenario.mockImplementationOnce(async scenario => ({
      scenario, status: 'pass', verification_status: 'outcome_verified', duration_ms: 1, step_logs: [],
    }))
    const run = await runCases([file()], config, { ...opts, requireOutcome: true, motion: ['full', 'reduce'] })
    expect(run.cases[0].variants.map(v => v.status)).toEqual(['pass', 'fail'])
    expect(run.cases[0].status).toBe('fail')
  })

  it('fails a case override that omits a requested setting in strict mode', async () => {
    const input = file()
    input.cases[0].options.motion = ['full']
    const run = await runCases([input], config, { ...opts, strict: true, motion: ['full', 'reduce'] })
    expect(run.cases[0]).toMatchObject({ status: 'error', reason: expect.stringContaining('omit') })
  })

  it('reports a skipped variant even if another passes', async () => {
    runScenario.mockImplementationOnce(async scenario => ({
      scenario, status: 'skip', ai_verdict: 'missing target', duration_ms: 1, step_logs: [],
    }))
    const run = await runCases([file()], config, { ...opts, motion: ['full', 'reduce'] })
    expect(run.cases[0]).toMatchObject({ status: 'skip', reason: '1280x800 full: missing target' })
    expect(run.summary).toMatchObject({ pass: 0, skip: 1 })
  })

  it('reports a later failure ahead of an earlier skip', async () => {
    runScenario.mockImplementationOnce(async scenario => ({
      scenario, status: 'skip', duration_ms: 1, step_logs: [],
    })).mockImplementationOnce(async scenario => ({
      scenario, status: 'fail', failure_reason: 'still moving', duration_ms: 1, step_logs: [],
    }))
    const run = await runCases([file()], config, { ...opts, motion: ['full', 'reduce'] })
    expect(run.cases[0]).toMatchObject({ status: 'fail', reason: '1280x800 reduce: still moving' })
  })

  it('keeps the first screenshot path and separates repeated IDs across files', async () => {
    const run = await runCases([file(), file('b.md'), file('c.md')], config, opts)
    const shots = run.cases.map(c => c.variants[0].result?.screenshot_path)
    expect(shots[0]).toBe(path.join('out', 'screenshots', 'TC-1.png'))
    expect(new Set(shots).size).toBe(3)
    expect(run.cases.map(c => c.id)).toEqual(['TC-1', 'TC-1', 'TC-1'])
  })

  it('protects step screenshots and equivalent sanitized names on case-insensitive disks', async () => {
    const files = ['TC/a', 'TC_a_step0_error', 'TC_A'].map((id, i) => {
      const parsed = file(`${i}.md`)
      parsed.cases[0].id = id
      return parsed
    })
    const run = await runCases(files, config, opts)
    const shots = run.cases.map(c => c.variants[0].result!.screenshot_path!.toLowerCase())
    expect(shots[1]).not.toBe(shots[0].replace('.png', '_step0_error.png'))
    expect(shots[2]).not.toBe(shots[0])
  })
})
