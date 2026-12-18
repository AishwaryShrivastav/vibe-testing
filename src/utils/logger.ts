import { AsyncLocalStorage } from 'node:async_hooks'
import chalk from 'chalk'
import ora, { type Ora } from 'ora'

// Scope logging to one call. Progress output must never enter a JSON or MCP stream.
const output = new AsyncLocalStorage<'quiet' | 'stderr'>()
export function withLogOutput<T>(mode: 'quiet' | 'stderr', run: () => T) {
  return output.run(mode, run)
}
function print(...args: string[]) {
  const mode = output.getStore()
  if (mode === 'quiet') return
  if (mode === 'stderr') console.error(...args)
  else console.log(...args)
}

export const logger = {
  info:    (msg: string) => print(chalk.blue('  ›'), msg),
  success: (msg: string) => print(chalk.green('  ✓'), msg),
  warn:    (msg: string) => print(chalk.yellow('  ⚠'), msg),
  error:   (msg: string) => print(chalk.red('  ✗'), msg),
  dim:     (msg: string) => print(chalk.dim('    ' + msg)),
  section: (msg: string) => print('\n' + chalk.bold(msg)),
  spin:    (msg: string): Ora => ora(msg).start(),
}
