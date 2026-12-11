import {publicMealImage} from '../menu/photo.ts'
import type {IWeek} from '../menu/week.ts'
import {escapeText, shortDate, weekday} from './format.ts'

type TMeal = IWeek['days'][number]['meals'][number]
const statusLabel = {planned: 'Regular plan', scheduled: 'Scheduled', packed: 'Packed', cancelled: 'Cancelled', paused: 'Paused', delivered: 'Delivered'}

function mealCard(meal: TMeal, eager: boolean) {
  const parts = /^(.+?)\s+(?:served\s+)?with\s+(.+)$/is.exec(meal.dish ?? '')
  const title = meal.dish ? '<h3>' + escapeText(parts?.[1] ?? meal.dish) + '</h3>' : ''
  const subtitle = parts ? '<p class="subtitle">With ' + escapeText(parts[2]) + '</p>' : ''
  const status = meal.status ?? 'planned'
  const photo = publicMealImage(meal.image)
  const media = photo ? `<div class="photo"><img src="${escapeText(photo)}" alt="" width="720" height="420"
    loading="${eager ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer"></div>` : ''
  return `<article class="meal${photo ? '' : ' no-photo'}">
    ${media}<div class="meal-copy"><div class="meal-meta"><span class="slot">${meal.slot}</span>
    <span class="status ${status}">${statusLabel[status]}${meal.statusSource === 'owner' ? ' · Owner reported' : ''}</span></div>
    ${title}${subtitle}${photo ? '' : '<p class="absent-photo">Photo unavailable</p>'}</div></article>`
}

export function daySection(day: IWeek['days'][number], today: string, first: boolean, hideEmptySlots: boolean, subscribedSlots: IWeek['subscribedSlots']) {
  const date = new Date(day.date)
  const cards = (['Lunch', 'Dinner'] as const).map(slot => {
    const meals = day.meals.filter(meal => meal.slot === slot && (!hideEmptySlots || meal.dish))
    if (meals.length || hideEmptySlots || (subscribedSlots && !subscribedSlots.includes(slot))) return meals.map(meal => mealCard(meal, first)).join('')

    return `<article class="meal no-photo empty-slot"><div class="meal-copy"><span class="slot">${slot}</span>
      <p>No meal listed</p></div></article>`
  }).join('')
  return `<section class="day" id="day-${day.date}" aria-labelledby="label-${day.date}">
    <div class="day-heading"><div><h2 id="label-${day.date}">${weekday.format(date)}</h2>
    <time class="day-date" datetime="${day.date}">${shortDate.format(date)}</time>
    ${today === day.date ? '<span class="today">Today</span>' : ''}</div></div>
    <div class="cards">${cards}</div></section>`
}
