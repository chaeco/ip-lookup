;(() => {
  'use strict'

  const root = document.documentElement
  const en = root.lang === 'en'
  const localize = (english, chinese) => en ? english : chinese
  const themeKey = 'chaeco-docs-theme'
  const themeButton = document.querySelector('[data-theme-toggle]')
  if (themeButton) {
    function setTheme(value) {
      root.dataset.theme = value
      themeButton.textContent = value === 'dark' ? localize('Light', '浅色') : localize('Dark', '深色')
      themeButton.setAttribute('aria-label', value === 'dark'
        ? localize('Switch to light theme', '切换浅色主题')
        : localize('Switch to dark theme', '切换深色主题'))
    }
    let initial = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    try {
      const previous = localStorage.getItem(themeKey)
      if (previous === 'dark' || previous === 'light') initial = previous
    } catch { /* theme remains usable without persistent storage */ }
    setTheme(initial)
    themeButton.hidden = false
    themeButton.addEventListener('click', () => {
      const value = root.dataset.theme === 'dark' ? 'light' : 'dark'
      setTheme(value)
      try { localStorage.setItem(themeKey, value) } catch { /* session only */ }
    })
  }

  const sampleSelector = document.querySelector('[data-sample-controls]')
  const sampleData = document.getElementById('sample-data')
  if (sampleSelector && sampleData) {
    const scenarios = JSON.parse(sampleData.textContent)
    const buttons = [...sampleSelector.querySelectorAll('button[data-sample]')]
    const fields = {
      code: document.getElementById('sample-call'),
      output: document.getElementById('sample-output'),
      provider: document.getElementById('sample-source'),
      message: document.getElementById('sample-note'),
    }
    const panel = sampleSelector.parentElement
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let animation
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const entry = scenarios[Number(button.dataset.sample)]
        if (!entry || button.getAttribute('aria-pressed') === 'true') return
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
        for (const key of Object.keys(fields)) fields[key].textContent = entry[key]
        animation?.cancel()
        if (!reduced.matches && panel.animate) {
          animation = panel.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 160 })
        }
      })
    }
    sampleSelector.hidden = false
  }

  for (const button of document.querySelectorAll('button[data-copy]')) {
    const code = document.getElementById(button.dataset.copy)
    if (!code) continue
    let timer
    button.hidden = false
    button.setAttribute('aria-live', 'polite')
    button.addEventListener('click', async () => {
      clearTimeout(timer)
      try {
        await navigator.clipboard.writeText(code.textContent)
        button.textContent = localize('Copied', '已复制')
      } catch {
        const selection = window.getSelection()
        if (selection) {
          const range = document.createRange()
          range.selectNodeContents(code)
          selection.removeAllRanges()
          selection.addRange(range)
        }
        button.textContent = localize('Selected', '已选中')
      }
      timer = setTimeout(() => { button.textContent = localize('Copy', '复制') }, 1800)
    })
  }
})()
