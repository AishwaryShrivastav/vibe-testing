const analyticsEndpoint = document.querySelector('meta[name="analytics-endpoint"]')?.content?.trim()

function track(event, properties = {}) {
  const detail = { event, properties, path: location.pathname, timestamp: new Date().toISOString() }
  window.dispatchEvent(new CustomEvent('vibe:analytics', { detail }))

  try {
    const counts = JSON.parse(localStorage.getItem('vibe_site_events') || '{}')
    counts[event] = (counts[event] || 0) + 1
    localStorage.setItem('vibe_site_events', JSON.stringify(counts))
  } catch {}

  if (analyticsEndpoint) {
    navigator.sendBeacon(analyticsEndpoint, new Blob([JSON.stringify(detail)], { type: 'application/json' }))
  }
}

document.querySelectorAll('[data-event]').forEach(element => {
  element.addEventListener('click', () => track(element.dataset.event, { href: element.getAttribute('href') || undefined }))
})

document.querySelectorAll('[data-copy-command]').forEach(button => {
  const code = button.closest('[data-command-block]').querySelector('code')
  button.setAttribute('aria-live', 'polite')
  button.innerHTML = '<svg aria-hidden="true"><use href="#copy"/></svg><span>Copy</span>'
  const label = button.querySelector('span')
  let timeout
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent.trim())
      label.textContent = 'Copied'
    } catch {
      const selection = window.getSelection()
      selection.selectAllChildren(code)
      label.textContent = 'Selected'
    }
    clearTimeout(timeout)
    timeout = setTimeout(() => { label.textContent = 'Copy' }, 1800)
  })
})

const modes = document.querySelectorAll('[data-mode]')
modes.forEach(button => {
  button.addEventListener('click', () => {
    modes.forEach(candidate => {
      candidate.setAttribute('aria-pressed', String(candidate === button))
      document.getElementById(candidate.dataset.mode).hidden = candidate !== button
    })
    track('install_method', { method: button.dataset.mode })
  })
})

const demo = document.querySelector('.demo')
const runs = demo.querySelectorAll('[data-run]')
const outcome = demo.querySelector('#outcome')
const replay = demo.querySelector('[data-replay]')
let timer

function showResult(previous) {
  clearTimeout(timer)
  demo.classList.remove('playing')
  demo.classList.toggle('passed', previous)
  outcome.textContent = previous ? 'Order confirmed' : 'Payment failed'
  demo.querySelector('#status').textContent = previous ? '200' : '500'
  demo.querySelector('#mark').textContent = previous ? '✓' : '×'
  replay.removeAttribute('aria-disabled')
}

runs.forEach(button => {
  button.addEventListener('click', () => {
    runs.forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)))
    showResult(button.dataset.run === 'previous')
    track('report_run_switch', { run: button.dataset.run })
  })
})

replay.addEventListener('click', () => {
  if (demo.classList.contains('playing')) return
  const previous = demo.classList.contains('passed')
  demo.classList.add('playing')
  replay.setAttribute('aria-disabled', 'true')
  outcome.textContent = 'Checking order…'
  timer = setTimeout(() => showResult(previous), matchMedia('(prefers-reduced-motion: reduce)').matches ? 350 : 1700)
  track('example_replay')
})
