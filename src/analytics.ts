import { byDate, round, shift, total, volume, type Workout } from './model'

// A point represents seven local calendar dates, including its endpoint.
export type Point = { x: string; y: number }
export function history(
  workouts: Workout[],
  date: string,
  count: number,
  metric: string,
  multiplier: number,
  lift = '',
): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const x = shift(date, (i + 1 - count) * 7)
    const begin = shift(x, -6)
    const week = workouts.filter((w) => w.date >= begin && w.date <= x)
    const y =
      metric === 'Sessions'
        ? week.length
        : metric === 'Duration'
          ? total(week, (w) => w.minutes)
          : metric === 'Best load'
            ? Math.max(
                0,
                ...week.flatMap((w) =>
                  w.exercises
                    .filter((e) => e.name === lift)
                    .flatMap((e) => e.sets.map((s) => s.kg * multiplier)),
                ),
              )
            : Math.round(total(week, volume) * multiplier)
    return { x, y: round(y) }
  })
}

export function records(workouts: Workout[]) {
  const best = new Map<string, { name: string; kg: number; reps: number; date: string }>()
  for (const w of byDate(workouts))
    for (const e of w.exercises)
      for (const s of e.sets) {
        const value = best.get(e.name)
        if (!value || s.kg > value.kg || (s.kg === value.kg && s.reps > value.reps))
          best.set(e.name, { name: e.name, kg: s.kg, reps: s.reps, date: w.date })
      }
  return byDate([...best.values()])
}

// Work in hundredths of a unit to keep fractional plates exact on both sides.
export function platesFor(load: number, bar: number, unit: 'kg' | 'lb') {
  const weights = unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5]
  let remaining = Math.round((load - bar) * 100)
  const groups = weights
    .map((weight, index) => {
      const count = Math.max(0, Math.floor(remaining / (weight * 200)))
      remaining -= weight * 200 * count
      return { weight, count, index }
    })
    .filter((g) => g.count > 0)
  return { groups, remaining: remaining / 100 }
}
