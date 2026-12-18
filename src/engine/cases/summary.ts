import type { RunCaseFilesOutput } from './index.js'

export function caseRunFailed(out: RunCaseFilesOutput, strict = false): boolean {
  const s = out.run.summary
  return s.fail + s.error > 0 || (strict && (!s.total || s.needs_steps + s.skip + out.warnings.length > 0))
}

function excerpt(text?: string) {
  return text && text.length > 300 ? text.slice(0, 299) + '…' : text
}

/** Keep every exception, including a pass that required a retry. The files remain complete. */
export function compactCases(out: RunCaseFilesOutput) {
  const variants = { total: 0, pass: 0, fail: 0, error: 0, skip: 0, outcome_verified: 0, passed_on_retry: 0 }
  const attention = out.run.cases.flatMap(c => {
    const details = c.variants.flatMap(v => {
      variants.total++
      variants[v.status]++
      const retry = v.result?.retry?.passed_on_retry
      const verified = v.result?.verification_status === 'outcome_verified'
      if (v.status === 'pass' && verified) variants.outcome_verified++
      if (retry) variants.passed_on_retry++
      if (v.status === 'pass' && !retry && verified) return []
      return [{ name: v.name, status: v.status, reason: excerpt(v.reason),
        verification: v.result?.verification_status ?? 'unknown', passed_on_retry: retry || undefined }]
    })
    if (!details.length && c.status === 'pass') return []
    return [{ id: c.id, where: c.line ? `${c.file}:${c.line}` : c.file, status: c.status,
      reason: details.length ? undefined : excerpt(c.reason), variants: details }]
  })
  return { summary: out.run.summary, variants, attention, warnings: out.warnings.map(excerpt),
    report_path: out.report_path, results_path: out.json_path, junit_path: out.junit_path,
    ledger_path: out.ledger_path, sha: out.sha }
}
