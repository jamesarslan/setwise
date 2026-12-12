import { describe, expect, it } from 'vitest'
import {
  completed,
  factor,
  freshWorkout,
  initial,
  nutrition,
  schema,
  shift,
  volume,
  week,
  type Journal,
  type Workout,
} from '../src/model'
import { history, platesFor, records } from '../src/analytics'
import { calendar } from '../src/calendar'
import { indexCatalog, lookup, portion, type FoodRow } from '../src/catalog'

const date = '2026-12-12'
function workout(day: string, kg: number, reps: number): Workout {
  return {
    date: day,
    name: 'Strength',
    minutes: 30,
    note: '',
    id: 'w' + day,
    exercises: [{ name: 'Bench', sets: [{ kg, reps, done: true }] }],
  }
}
describe('journal integrity', () => {
  it('starts private journals without personal records and loads demo data explicitly', () => {
    const empty = initial(false, date)
    expect(empty.workouts).toHaveLength(0)
    expect(empty.reminders).toHaveLength(0)
    expect(empty.meals).toHaveLength(0)
    expect(empty.measurements).toHaveLength(0)
    expect(empty.routines.length).toBeGreaterThan(1)
    const demo = initial(true, date)
    expect(demo.workouts.length).toBeGreaterThan(20)
    expect(schema.parse(JSON.parse(JSON.stringify(demo)))).toEqual(demo)
  })
  it('rejects negative values and invalid dates, names or versions in backups', () => {
    const state = initial(true, date)
    const valid = (change: Partial<Journal>) => schema.safeParse({ ...state, ...change }).success
    expect(valid({ water: { [date]: -1 } })).toBe(false)
    expect(valid({ water: { '2025-02-29': 50 } })).toBe(false)
    expect(valid({ profile: { ...state.profile, name: ' ' } })).toBe(false)
    expect(schema.safeParse({ ...state, version: 2 }).success).toBe(false)
  })
  it('uses local calendar dates including leap days and DST transitions', () => {
    expect(week(date)).toBe('2026-12-07')
    expect(shift('2024-03-01', -1)).toBe('2024-02-29')
    expect(shift('2026-03-29', 1)).toBe('2026-03-30')
    expect(shift('2026-10-25', 1)).toBe('2026-10-26')
  })
})

describe('training', () => {
  it('includes only checked sets and never edits the routine', () => {
    const template = initial().routines[0]
    const session = freshWorkout(template)
    expect(completed(session).exercises).toHaveLength(0)
    session.exercises[0].sets[0] = { kg: 55, reps: 9, done: true }
    session.elapsed = 180000
    session.started = null
    const saved = completed(session)
    expect(saved.minutes).toBe(3)
    expect(saved.exercises).toHaveLength(1)
    expect(volume(saved)).toBe(495)
    expect(template.exercises[0].sets[0].kg).not.toBe(55)
  })
  it('can reload an unfinished name or a paused workout', () => {
    const state = initial()
    const live = freshWorkout()
    const draft = { ...live, name: '', elapsed: 500000, started: null }
    expect(schema.parse({ ...state, live: draft }).live).toEqual(draft)
    expect(completed(draft).name).toBe('Freestyle')
  })
  it('groups rolling weeks without including future sessions or double counting', () => {
    const sessions = [
      workout(date, 10, 5),
      workout(shift(date, -6), 20, 5),
      workout(shift(date, -7), 30, 5),
      workout(shift(date, 1), 90, 1),
    ]
    expect(history(sessions, date, 2, 'Sessions', 1).map((p) => p.y)).toEqual([1, 2])
    expect(history(sessions, date, 2, 'Volume', 1).map((p) => p.y)).toEqual([150, 150])
    expect(history(sessions, date, 2, 'Duration', 1).map((p) => p.y)).toEqual([30, 60])
    expect(history(sessions, date, 2, 'Best load', factor('lb'), 'Bench').map((p) => p.y)).toEqual([
      66.1, 44.1,
    ])
  })
  it('uses load, then reps, then latest date to break record ties', () => {
    const sessions = [
      workout(date, 55, 9),
      workout(shift(date, -1), 55, 10),
      workout(shift(date, -2), 55, 10),
      workout(shift(date, -3), 50, 15),
    ]
    expect(records(sessions)).toEqual([{ name: 'Bench', kg: 55, reps: 10, date: shift(date, -1) }])
  })
  it('keeps plate pairs symmetric and reports unachievable fractions', () => {
    expect(platesFor(225, 45, 'lb').groups).toEqual([{ count: 2, index: 0, weight: 45 }])
    const plan = platesFor(58, 20, 'kg')
    expect(plan.remaining).toBe(0.5)
    expect(plan.groups.reduce((n, g) => n + 2 * g.weight * g.count, 20)).toBe(57.5)
  })
})

describe('food diary', () => {
  const oats: FoodRow = ['Oats, dry', 380, 14, 66, 6]
  it('scales a 125 g portion and preserves combined diary totals', () => {
    const item = portion(oats, 125)
    expect(item).toEqual({ name: 'Oats, dry (125 g)', kcal: 475, protein: 17.5, carbs: 82.5, fat: 7.5 })
    const meal = { ...item, id: 'm', type: 'Breakfast' as const, date }
    expect(nutrition([meal, meal])).toEqual({ kcal: 950, protein: 35, carbs: 165, fat: 15 })
  })
  it('caps derived names without truncating the portion size', () => {
    const item = portion(['a'.repeat(220), 42, 1.3, 3.8, 0.4], 175)
    expect(item.name.length).toBeLessThanOrEqual(80)
    expect(item.name.endsWith(' (175 g)')).toBe(true)
    const meal = { ...item, id: 'm', type: 'Lunch', date }
    expect(schema.safeParse({ ...initial(), meals: [meal] }).success).toBe(true)
  })
  it('matches punctuation, accents and multiple words in any order', () => {
    const index = indexCatalog([oats, ['Jalapeño, red', 10, 1, 1, 1]])
    expect(lookup(index, ' DRY oats ')).toEqual([oats])
    expect(lookup(index, 'jalapeno')[0][0]).toBe('Jalapeño, red')
    expect(lookup(index, '  ')).toEqual([])
  })
})

describe('calendar export', () => {
  it('exports enabled reminders at the next matching weekday, with escaped names and folded UTF-8 lines', () => {
    const reminder = {
      name: 'Pack, train; ' + 'Å'.repeat(45),
      id: 'gym',
      enabled: true,
      days: [0, 2],
      time: '07:30',
      completed: [],
    }
    const result = calendar(
      [reminder, { ...reminder, id: 'hidden', enabled: false }],
      new Date(2026, 11, 12, 12),
    )
    expect(result).toContain('DTSTART:20261214T073000')
    expect(result).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE')
    expect(result).toContain('SUMMARY:Pack\\, train\\;')
    expect(result).not.toContain('hidden')
    expect(result.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })
})
