import { z } from 'zod'

const amount = z.number().min(0).max(99999)
const label = z.string().trim().min(1).max(80)
const day = z.iso.date().refine((d) => d >= '1900-01-01' && d <= '9999-12-31')
const token = z.string().regex(/^[A-Za-z0-9_-]{1,60}$/)
const protein = { kcal: amount, protein: amount, carbs: amount, fat: amount }
export const exercises = z
  .array(
    z.object({
      name: label,
      sets: z
        .array(z.object({ kg: amount, reps: amount.int().min(1), done: z.boolean() }))
        .min(1)
        .max(100),
    }),
  )
  .max(100)
const routine = z.object({ id: token, name: label, exercises, minutes: amount.int().min(1) })
const cardio = z.object({ activity: label, km: amount })
const workout = routine.extend({ date: day, note: z.string().max(2000), cardio: cardio.optional() })
const meal = z.object({
  id: token,
  date: day,
  name: label,
  type: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack']),
  ...protein,
})
const checkIn = z.object({ date: day, kg: amount.min(0.1), arm: amount, waist: amount, chest: amount })
const reminder = z.object({
  id: token,
  name: label,
  time: z.iso.time({ precision: -1 }),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  enabled: z.boolean(),
  completed: z.array(day),
})
export const schema = z.object({
  version: z.literal(1),
  profile: z.object({
    name: label,
    unit: z.enum(['kg', 'lb']),
    weekly: z.number().int().min(1).max(7),
    goal: z.string().max(100),
    target: amount,
    rest: amount.int(),
    water: amount.min(1),
    ...protein,
  }),
  routines: z.array(routine),
  workouts: z.array(workout),
  meals: z.array(meal),
  measurements: z.array(checkIn),
  reminders: z.array(reminder),
  water: z.record(day, amount),
  plan: z.record(day, token),
  live: workout
    .extend({
      name: z.string().max(80),
      started: z.number().nullable(),
      elapsed: z.number().min(0),
      restUntil: z.number(),
    })
    .nullable(),
})
export type Journal = z.infer<typeof schema>
export type Meal = z.infer<typeof meal>
export type Measurement = z.infer<typeof checkIn>
export type Workout = z.infer<typeof workout>
export type Routine = z.infer<typeof routine>
export type Reminder = z.infer<typeof reminder>
export type Active = NonNullable<Journal['live']>
export type Exercise = Routine['exercises'][number]
export type Macro = keyof typeof protein

export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('')
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const asDate = (d: string) => new Date(d + 'T12:00:00')
export function shift(date: string, days: number) {
  const d = asDate(date)
  d.setDate(d.getDate() + days)
  if (d.getFullYear() < 1900) return '1900-01-01'
  if (d.getFullYear() > 9999) return '9999-12-31'
  return iso(d)
}
export const dayOf = (date: string) => (asDate(date).getDay() + 6) % 7
export const week = (date: string) => shift(date, -dayOf(date))
export const pretty = (date: string, full = false) =>
  asDate(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(full ? { weekday: 'short', year: 'numeric' } : {}),
  })
export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const byDate = <T extends { date: string }>(list: T[]) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date))
export const total = <T>(list: T[], cb: (x: T) => number) => list.reduce((sum, x) => sum + cb(x), 0)
export const volume = (w: Routine) => total(w.exercises, (ex) => total(ex.sets, (s) => s.kg * s.reps))
export const plural = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's')
export const round = (n: number) => Math.round(n * 10) / 10
export const fmt = (n: number) => round(n).toLocaleString('en-US')
export const factor = (unit: 'kg' | 'lb') => (unit === 'kg' ? 1 : 2.20462262)
export const macros = ['protein', 'carbs', 'fat'] as const
export const mealNames = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const
export function nutrition(meals: Meal[]) {
  return {
    kcal: total(meals, (m) => m.kcal),
    protein: total(meals, (m) => m.protein),
    fat: total(meals, (m) => m.fat),
    carbs: total(meals, (m) => m.carbs),
  }
}
export function elapsed(live: Active) {
  return live.elapsed + (live.started === null ? 0 : Math.max(0, Date.now() - live.started))
}
export function completed(live: Active): Workout {
  const { id, date, name, note } = live
  return {
    id,
    date,
    name: name.trim() || 'Freestyle',
    note,
    minutes: Math.max(1, Math.min(99999, Math.round(elapsed(live) / 60000))),
    exercises: live.exercises
      .map((ex) => ({ ...ex, sets: ex.sets.filter((s) => s.done) }))
      .filter((ex) => ex.sets.length),
  }
}
export function freshWorkout(r?: Routine): Active {
  return {
    id: uid(),
    name: r?.name || 'Freestyle',
    minutes: r?.minutes || 45,
    note: '',
    date: iso(),
    exercises:
      r?.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, done: false })) })) || [],
    started: Date.now(),
    elapsed: 0,
    restUntil: 0,
  }
}
export const library: Record<string, string[]> = {
  Chest: [
    'Bench press',
    'Incline bench press',
    'Dumbbell press',
    'Incline dumbbell press',
    'Chest fly',
    'Push-up',
    'Dips',
    'Cable crossover',
  ],
  Back: [
    'Deadlift',
    'Barbell row',
    'Pull-up',
    'Lat pulldown',
    'Seated cable row',
    'Dumbbell row',
    'Chin-up',
    'Face pull',
    'T-bar row',
  ],
  Legs: [
    'Back squat',
    'Front squat',
    'Leg press',
    'Leg curl',
    'Romanian deadlift',
    'Hip thrust',
    'Bulgarian split squat',
    'Lunge',
    'Leg extension',
    'Calf raise',
    'Goblet squat',
  ],
  Shoulders: [
    'Overhead press',
    'Lateral raise',
    'Arnold press',
    'Rear delt fly',
    'Upright row',
    'Shrug',
  ],
  Arms: [
    'Hammer curl',
    'Barbell curl',
    'Triceps pushdown',
    'Dumbbell curl',
    'Triceps extension',
    'Skull crusher',
  ],
  Core: ['Crunch', 'Leg raise', 'Russian twist', 'Ab wheel', 'Cable crunch', 'Dead bug'],
}
const ex = (name: string, kg: number, reps: number, count = 3): Exercise => ({
  name,
  sets: Array.from({ length: count }, () => ({ kg, reps, done: true })),
})
const programs: Routine[] = [
  {
    id: 'pull',
    name: 'Pull day',
    minutes: 50,
    exercises: [
      ex('Deadlift', 120, 5, 4),
      ex('Pull-up', 0, 8),
      ex('Barbell row', 60, 8),
      ex('Lat pulldown', 55, 10),
      ex('Face pull', 20, 12),
      ex('Hammer curl', 14, 12),
    ],
  },
  {
    id: 'push',
    name: 'Push day',
    minutes: 45,
    exercises: [
      ex('Bench press', 75, 6, 4),
      ex('Overhead press', 40, 8),
      ex('Incline dumbbell press', 25, 10),
      ex('Lateral raise', 10, 12),
      ex('Triceps pushdown', 25, 10),
    ],
  },
  {
    id: 'legs',
    name: 'Leg day',
    minutes: 55,
    exercises: [
      ex('Back squat', 100, 6, 4),
      ex('Romanian deadlift', 80, 8),
      ex('Leg press', 140, 10),
      ex('Leg curl', 45, 10),
      ex('Calf raise', 35, 12),
    ],
  },
  {
    id: 'full',
    name: 'Full body',
    minutes: 35,
    exercises: [
      ex('Goblet squat', 30, 10),
      ex('Dumbbell press', 24, 8),
      ex('Barbell row', 55, 8),
      ex('Hip thrust', 90, 8),
      ex('Crunch', 0, 15),
    ],
  },
]
export function initial(demo = false, today = iso()): Journal {
  const journal: Journal = {
    version: 1,
    profile: {
      name: demo ? 'Alex Morgan' : 'Athlete',
      unit: 'kg',
      goal: 'Build strength',
      weekly: 4,
      rest: 90,
      target: demo ? 82 : 0,
      water: 2500,
      kcal: 2400,
      protein: 160,
      carbs: 280,
      fat: 70,
    },
    routines: programs,
    workouts: [],
    live: null,
    plan: {},
    water: {},
    measurements: [],
    meals: [],
    reminders: [],
  }
  if (!demo) return journal
  journal.plan = {
    [today]: 'pull',
    [shift(today, 2)]: 'legs',
    [shift(today, 4)]: 'push',
    [shift(today, 6)]: 'full',
  }
  for (let i = 0; i < 30; i++) {
    const date = shift(today, -(2 * i + 1)),
      r = programs[[1, 2, 0, 3][i % 4]]
    const lighter = [5, 12, 16, 19, 21, 24, 25, 26].includes(i)
    journal.workouts.push({
      ...r,
      id: uid(),
      date,
      minutes: r.minutes + (i % 5) - 2,
      note: '',
      exercises: r.exercises.map((e) => ({
        ...e,
        sets: e.sets
          .slice(0, lighter ? 1 : undefined)
          .map((s) => ({ ...s, kg: Math.max(0, s.kg - (s.kg > 30 ? Math.floor(i / 4) * 2.5 : 0)) })),
      })),
    })
    if (i % 2 === 0)
      journal.measurements.push({
        date,
        kg: round(78.4 - i * 0.11 + Math.sin(i) * 0.35),
        arm: round(36 - i * 0.06),
        waist: round(84 + i * 0.06),
        chest: round(104 - i * 0.1),
      })
  }
  for (let i = 0; i < 8; i++) {
    journal.workouts.push({
      id: uid(),
      name: 'Morning run',
      date: shift(today, -(8 + i * 6)),
      minutes: 26 + i,
      note: '',
      cardio: { activity: 'Running', km: 5 },
      exercises: [],
    })
  }
  for (let i = 0; i < 14; i++) {
    const date = shift(today, -i)
    journal.water[date] = i === 0 ? 1500 : 2000 + 250 * (i % 4)
    journal.meals.push(
      {
        date,
        id: uid(),
        name: 'Banana protein oats',
        type: 'Breakfast',
        kcal: 482,
        protein: 35,
        carbs: 63,
        fat: 10,
      },
      {
        date,
        id: uid(),
        name: 'Grilled chicken rice bowl',
        type: 'Lunch',
        kcal: 684,
        protein: 54,
        carbs: 78,
        fat: 17,
      },
      {
        date,
        id: uid(),
        name: 'Greek yogurt & granola',
        type: 'Snack',
        kcal: 368,
        protein: 24,
        carbs: 41,
        fat: 13,
      },
    )
    if (i)
      journal.meals.push({
        date,
        id: uid(),
        name: 'Salmon with potatoes',
        type: 'Dinner',
        kcal: 692,
        protein: 41,
        carbs: 69,
        fat: 28,
      })
    if (i % 3 === 2)
      journal.meals.push({
        date,
        id: uid(),
        name: 'Peanut butter toast',
        type: 'Snack',
        kcal: 282,
        protein: 9,
        carbs: 30,
        fat: 14,
      })
  }
  journal.reminders = [
    {
      id: uid(),
      name: 'Pack gym bag',
      time: '07:30',
      enabled: true,
      days: [0, 2, 4, 5],
      completed: [],
    },
    {
      id: uid(),
      name: 'Log dinner',
      time: '19:30',
      enabled: true,
      days: [0, 1, 2, 3, 4, 5, 6],
      completed: [],
    },
  ]
  return journal
}
