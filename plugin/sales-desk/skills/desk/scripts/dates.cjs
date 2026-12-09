'use strict';
// Pure calendar helpers. Callers supply one message instant and validated operator zone.
const DAY = 86400000;
function calendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Expected YYYY-MM-DD');
  const date = new Date(value + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Invalid calendar date');
  return date;
}
function operatorDate(messageInstant, zone) {
  if (typeof messageInstant !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(messageInstant)) throw new Error('Message instant needs an offset');
  if (typeof zone !== 'string' || !zone.trim()) throw new Error('Operator zone required');
  const instant = new Date(messageInstant);
  if (!Number.isFinite(instant.getTime())) throw new Error('Invalid message instant');
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(instant);
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
const normalize = word => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const weekdays = ['sunday domingo', 'monday lunes', 'tuesday martes', 'wednesday miercoles', 'thursday jueves', 'friday viernes', 'saturday sabado'];
function weekdayIndex(word) {
  const index = weekdays.findIndex(names => names.split(' ').includes(normalize(word)));
  if (index < 0) throw new Error('Unknown weekday');
  return index;
}
function resolveRelative(referenceDate, phrase, tense = 'unclear') {
  if (!['past', 'future', 'unclear'].includes(tense)) throw new Error('Clarify date tense');
  const date = calendarDate(referenceDate), text = normalize(phrase);
  const relative = {today: 0, hoy: 0, yesterday: -1, ayer: -1, tomorrow: 1, manana: 1, 'last night': -1, anoche: -1};
  let delta = relative[text];
  if (delta === undefined) {
    // Callers supply tense from the operator's sentence. Recognize common full-sentence
    // examples too; unknown wording must not manufacture a tense.
    const match = /(?:^|\s)(sunday|domingo|monday|lunes|tuesday|martes|wednesday|miercoles|thursday|jueves|friday|viernes|saturday|sabado)(?: (pasado))?$/.exec(text);
    if (!match) throw new Error('Clarify date wording');
    let prefix = text.slice(0, match.index).trim();
    const qualifier = /(?:^|\s)(el pasado|next|last|el)$/.exec(prefix);
    if (qualifier) prefix = prefix.slice(0, qualifier.index).trim();
    const explicitPast = qualifier?.[1] === 'last' || qualifier?.[1] === 'el pasado' || match[2] === 'pasado';
    const explicitFuture = qualifier?.[1] === 'next';
    const hasPast = /\b(hable|hable con|talked|spoke|called|met)\b/.test(prefix);
    const hasFuture = /\b(llamare|hablare|voy a|will|i'll|going to)\b/.test(prefix);
    if (hasPast && hasFuture) throw new Error('Clarify date tense');
    const detected = hasPast ? 'past' : hasFuture ? 'future' : 'unclear';
    if (tense !== 'unclear' && detected !== 'unclear' && tense !== detected) throw new Error('Conflicting date tense');
    const direction = tense === 'unclear' ? detected : tense;
    if ((explicitPast && direction === 'future') || (explicitFuture && direction === 'past')) throw new Error('Conflicting date tense');
    if (prefix && detected === 'unclear' && tense === 'unclear') throw new Error('Clarify date tense');
    const target = weekdayIndex(match[1]), forward = (target - date.getUTCDay() + 7) % 7;
    if (explicitPast) delta = -((date.getUTCDay() - target + 7) % 7 || 7);
    else if (explicitFuture || direction === 'future') delta = forward || 7;
    else if (direction === 'past') delta = -((date.getUTCDay() - target + 7) % 7);
    else if (forward === 0) throw new Error('Clarify date tense');
    else delta = forward;
  }
  return new Date(date.getTime() + delta * DAY).toISOString().slice(0, 10);
}
function checkWeekday(date, weekday) {
  return calendarDate(date).getUTCDay() === weekdayIndex(weekday);
}
function formatDate(date, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'}).format(calendarDate(date));
}
module.exports = {operatorDate, resolveRelative, checkWeekday, formatDate};
