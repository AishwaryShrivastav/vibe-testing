import { describe, expect, it } from 'vitest'
import { compactCases, caseRunFailed } from '../src/engine/cases/summary.js'
import type { RunCaseFilesOutput } from '../src/engine/cases/index.js'

function output(): RunCaseFilesOutput {
  return {
    report_path: 'report.html', json_path: 'results.json', warnings: [],
    run: {
      started_at: '', duration_ms: 7,
      summary: { total: 1, pass: 1, fail: 0, error: 0, needs_steps: 0, skip: 0 },
      cases: [{
        id: 'TC-1', title: 'Check', file: 'one.md', line: 4, status: 'pass', duration_ms: 7,
        variants: [{ name: '390x844 full', viewport: [390,844], motion: 'full', status: 'pass', result: { verification_status: 'outcome_verified' } as never }],
      }],
    },
  }
}
describe('case feedback', () => {
  it('omits routine passes but preserves counts, warnings, evidence and recovery on retry', () => {
    const out = output()
    expect(compactCases(out)).toMatchObject({ variants: { total: 1, pass: 1 }, attention: [], results_path: 'results.json' })
    out.run.cases[0].variants[0].result = { retry: { passed_on_retry: true } } as never
    out.warnings.push('check file')
    expect(compactCases(out)).toMatchObject({ warnings: out.warnings, attention: [{ id: 'TC-1', where: 'one.md:4', variants: [{ name: '390x844 full', passed_on_retry: true }] }] })
    expect(caseRunFailed(out, true)).toBe(true)
    expect(caseRunFailed(out)).toBe(false)
  })
  it('keeps every affected variant and bounds diagnostics without changing evidence', () => {
    const out = output()
    const c = out.run.cases[0]
    c.status = 'fail'
    const v = c.variants[0]
    v.status = 'fail'
    v.reason = 'x'.repeat(1000)
    c.variants.push({ ...v, name: '390x844 reduce', status: 'error', reason: 'runner crash' })
    const summary = compactCases(out)
    expect(summary.variants).toMatchObject({ total: 2, fail: 1, error: 1 })
    expect(summary.attention[0].variants).toHaveLength(2)
    expect(JSON.stringify(summary)).not.toContain('x'.repeat(301))
    expect(v.reason).toHaveLength(1000)
  })
  it.each(['skip','needs_steps','fail','error'] as const)('accounts for %s without variants', status => {
    const out = output()
    Object.assign(out.run.summary, { pass: 0, [status]: 1 })
    Object.assign(out.run.cases[0], { status, reason: 'see file', variants: [] })
    expect(caseRunFailed(out, true)).toBe(true)
    expect(caseRunFailed(out)).toBe(['fail','error'].includes(status))
    expect(compactCases(out).attention[0]).toMatchObject({ status, reason: 'see file' })
  })
  it('blocks empty selections only in strict mode', () => {
    const out = output()
    out.run.summary.total = 0
    expect(caseRunFailed(out, true)).toBe(true)
    expect(caseRunFailed(out)).toBe(false)
  })
})
