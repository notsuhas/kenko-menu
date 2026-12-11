const header = document.querySelector('.week-header')
const nav = header.querySelector('.day-nav')
const links = [...nav.querySelectorAll('a[href^="#"]')]
const sections = links.map(link => document.getElementById(link.hash.slice(1)))
let selected = nav.querySelector('[aria-current]')
let pending = false

function selectVisibleDay() {
  pending = false
  const edge = Math.ceil(nav.getBoundingClientRect().bottom)
  let index = 0
  for (let i = 1; i < sections.length; i++) {
    if (Math.floor(sections[i].getBoundingClientRect().top) > edge) break
    index = i
  }
  const page = document.scrollingElement
  if (page.scrollTop > 0 && Math.ceil(page.scrollTop + page.clientHeight) >= page.scrollHeight) {
    index = links.length - 1
  }
  if (selected === links[index]) return
  selected?.removeAttribute('aria-current')
  selected = links[index]
  selected.setAttribute('aria-current', 'location')
}

function scheduleSelection() {
  if (pending) return
  pending = true
  requestAnimationFrame(selectVisibleDay)
}

window.addEventListener('scroll', scheduleSelection, {passive: true})
window.addEventListener('pageshow', scheduleSelection)
window.addEventListener('hashchange', scheduleSelection)
const resize = new ResizeObserver(() => {
  header.parentElement.style.setProperty('--sticky-week-height', header.getBoundingClientRect().height + 'px')
  scheduleSelection()
})
resize.observe(document.documentElement)
resize.observe(header)
selectVisibleDay()
