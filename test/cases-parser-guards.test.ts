import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseSteps } from '../src/engine/cases/dsl.js'
import { mergeCaseFiles, parseCaseMarkdown, readCaseFiles } from '../src/engine/cases/parse.js'

const source = '### TC-1 Cart\n```vibe\nopen /\nsee h1 Cart\n```\n'

describe('case file diagnostics', () => {
  it('marks a case incomplete when its last block never closes', () => {
    const file = parseCaseMarkdown(source + '~~~vibe\nsee p "1 item"', 'cart.md')
    expect(file.cases[0].parse_error).toMatch(/line 6: unclosed vibe fence/)
  })

  it('reports unclosed defaults and fences that hide subsequent headings', () => {
    const defaults = parseCaseMarkdown('```vibe\n@motion reduce', 'defaults.md')
    expect(defaults.errors).toEqual(['defaults.md:1: unclosed vibe fence'])
    const hidden = parseCaseMarkdown(source + '```text\n### TC-2 Checkout', 'cart.md')
    expect(hidden.errors).toEqual(['cart.md:6: unclosed text fence'])
  })

  it('warns on a file without cases but accepts an overlay that adds only steps', () => {
    const merged = mergeCaseFiles([
      parseCaseMarkdown(source, 'cart.md'),
      parseCaseMarkdown('### Checkout', 'empty.md'),
      parseCaseMarkdown('### TC-1 More\n```vibe\nsee p Empty\n```', 'overlay.md'),
    ])
    expect(merged.flatMap(f => f.errors)).toEqual(['empty.md: no test cases found'])
    expect(merged.flatMap(f => f.cases)).toHaveLength(1)
    expect(merged[0].cases[0].steps).toHaveLength(3)
  })

  it('propagates an unclosed overlay to the original case', () => {
    const merged = mergeCaseFiles([
      parseCaseMarkdown(source, 'cart.md'),
      parseCaseMarkdown('### TC-1 More\n```vibe-json\n[]', 'overlay.md'),
    ])
    expect(merged[0].cases[0].parse_error).toBe('overlay.md: line 2: unclosed vibe-json fence')
  })
})

describe('JSON variant options', () => {
  it.each([
    { viewports: null }, { viewports: '390x844' }, { viewports: [] }, { viewports: ['00x844'] },
    { viewports: [[390]] }, { viewports: [[390, 844, 2]] }, { viewports: [[true, 844]] },
    { viewports: [[390.5, 844]] }, { viewports: [[0, 844]] },
    { motion: null }, { motion: 'reduce' }, { motion: [] }, { motion: [['full']] }, { motion: ['invalid'] },
  ])('rejects %j instead of falling back to defaults', opts => {
    expect(() => parseSteps(JSON.stringify({ ...opts, steps: [] }))).toThrow(/viewport|motion/)
  })

  it('preserves named sizes, dimensions, numeric pairs and motion settings', () => {
    const { options } = parseSteps(JSON.stringify({
      viewports: ['phone', '800x600', [1280, 720]], motion: ['full', 'reduce'], steps: [],
    }))
    expect(options).toEqual({ viewports: [[390, 844], [800, 600], [1280, 720]], motion: ['full', 'reduce'] })
  })

  it('keeps valid JSON cases, invalid cases and empty input diagnostics together', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'vibe-parser-'))
    try {
      const cases = join(dir, 'cases.json')
      const empty = join(dir, 'empty.json')
      const steps = [{ action: 'navigate', url: '/' }]
      await writeFile(cases, JSON.stringify([{ id: 'good', steps }, { id: 'bad', steps, motion: 'reduce' }]))
      await writeFile(empty, '[]')
      const files = await readCaseFiles([cases, empty])
      expect(files[0].cases[0].steps).toHaveLength(1)
      expect(files[0].cases[1].parse_error).toMatch(/JSON case 2: motion/)
      expect(files.flatMap(f => f.errors)).toEqual([`${empty}: no test cases found`])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
