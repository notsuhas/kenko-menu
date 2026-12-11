const status = document.querySelector('[data-copy-status]')

if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll('[data-copy-meal]')) {
    button.hidden = false
    let resetTimer
    button.addEventListener('click', async () => {
      const name = button.dataset.copyMeal
      try {
        await navigator.clipboard.writeText(name)
        button.dataset.feedback = 'copied'
        status.textContent = 'Copied ' + name
      } catch {
        button.dataset.feedback = 'error'
        status.textContent = 'Could not copy the meal name. Check clipboard permissions and try again.'
      }
      clearTimeout(resetTimer)
      resetTimer = setTimeout(() => { delete button.dataset.feedback }, 2000)
    })
  }
}
