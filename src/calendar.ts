import { dayOf, iso, shift, type Reminder } from './model'

// Events use floating local times. Fold long UTF-8 lines without splitting
// characters so names like "Återhämtning" work across calendar apps.
function fold(line: string) {
  const encoder = new TextEncoder()
  let out = '',
    length = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    if (length + bytes > 75) {
      out += '\r\n '
      length = 1
    }
    out += char
    length += bytes
  }
  return out
}

export function calendar(reminders: Reminder[], now = new Date()) {
  const weekdays = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
  const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Setwise//Weekly reminders//EN']
  for (const reminder of reminders.filter((r) => r.enabled)) {
    const name = reminder.name
      .replace(/\\/g, '\\\\')
      .replace(/\r\n?|\n/g, '\\n')
      .replace(/[,;]/g, '\\$&')
    let date = iso(now)
    for (let i = 0; i < 7 && !reminder.days.includes(dayOf(date)); i++) date = shift(date, 1)
    const start = date.replaceAll('-', '') + 'T' + reminder.time.replace(':', '') + '00'
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + reminder.id + '@setwise.local',
      'DTSTAMP:' + stamp,
      'DTSTART:' + start,
      'DURATION:PT10M',
      'SUMMARY:' + name,
      'RRULE:FREQ=WEEKLY;BYDAY=' + reminder.days.map((d) => weekdays[d]).join(','),
      'BEGIN:VALARM',
      'TRIGGER:PT0S',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + name,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
