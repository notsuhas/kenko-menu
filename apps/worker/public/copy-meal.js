const status = document.querySelector('[data-copy-status]')

if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll('[data-copy-meal]')) {
    button.hidden = false
    let resetTimer
    button.addEventListener('click', async () => {
      const name = button.dataset.copyMeal
      try {
        await navigator.clipboard.writeText(name)
        button.textContent = 'Copied'
        status.textContent = 'Copied ' + name
      } catch {
        button.textContent = 'Retry'
        status.textContent = 'Could not copy the meal name. Check clipboard permissions and try again.'
      }
      clearTimeout(resetTimer)
      resetTimer = setTimeout(() => { button.textContent = 'Copy' }, 2000)
    })
  }
}
