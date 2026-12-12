import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, X, CalendarDays, Check } from 'lucide-react'
import {
  iso,
  pretty,
  shift,
  type Journal,
  type Workout,
  type Meal,
  type Routine,
  type Reminder,
  type Measurement,
} from './model'

export const pages = [
  'Overview',
  'Workouts',
  'Nutrition',
  'Progress',
  'Planner',
  'Reminders',
  'Profile',
  'Session',
] as const
export type Page = (typeof pages)[number]
export type Panel =
  | { kind: 'meal'; meal?: Meal; type?: Meal['type'] }
  | { kind: 'check'; measurement?: Measurement }
  | { kind: 'routine'; routine?: Routine }
  | { kind: 'workout'; workout: Workout }
  | { kind: 'edit'; workout: Workout }
  | { kind: 'reminder'; reminder?: Reminder }
  | { kind: 'cardio'; workout?: Workout }
  | { kind: 'plates'; load?: number }
  | { kind: 'choose' | 'water' | 'quick' | 'schedule' | 'finish' }
  | { kind: 'confirm'; message: string; label: string; confirm: () => void }
export type Store = {
  data: Journal
  update: (changes: Partial<Journal>, message?: string) => void
  notify: (text: string) => void
  day: string
  today: string
  setDay: (day: string) => void
  page: Page
  go: (page: Page) => void
  open: (panel: Panel | null) => void
  start: (routine?: Routine) => void
  unit: 'kg' | 'lb'
  multiplier: number
  next?: Routine
  active: boolean
}
export const Context = createContext<Store | null>(null)
export const useJournal = () => useContext(Context)!

export function Modal({
  title,
  children,
  wide = false,
  close,
}: {
  title: string
  children: ReactNode
  wide?: boolean
  close?: () => void
}) {
  const { open } = useJournal()
  const ref = useRef<HTMLDialogElement>(null)
  const hide = close ?? (() => open(null))
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={hide}
      onClick={(e) => {
        if (e.target === e.currentTarget) hide()
      }}
      aria-labelledby="modalTitle"
    >
      <div className="dialogBody">
        <div className="between modalTop">
          <h2 id="modalTitle">{title}</h2>
          <button type="button" className="icon pale" aria-label="Close dialog" onClick={hide}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function DateNav() {
  const { day, setDay, today } = useJournal()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="dateNav row">
      <button className="icon" aria-label="Previous day" onClick={() => setDay(shift(day, -1))}>
        <ChevronLeft />
      </button>
      <div className="dateWrap">
        <button className="dateBtn" onClick={() => ref.current?.showPicker?.()}>
          <CalendarDays size={16} /> {day === today ? 'Today, ' + pretty(day) : pretty(day, true)}
        </button>
        <input
          {...dateProps}
          ref={ref}
          value={day}
          aria-label="Choose date"
          onChange={(e) => {
            if (e.target.validity.valid) setDay(e.target.value)
          }}
        />
      </div>
      <button className="icon" aria-label="Next day" onClick={() => setDay(shift(day, 1))}>
        <ChevronRight />
      </button>
      {day !== today && (
        <button className="subtle todayBtn" onClick={() => setDay(iso())}>
          Today
        </button>
      )}
    </div>
  )
}

export function PanelLink({ to, label = 'View all' }: { to: Page; label?: string }) {
  const { go } = useJournal()
  return (
    <button className="link" onClick={() => go(to)}>
      {label}
      <ArrowRight size={16} />
    </button>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function ProgressLine({
  value,
  limit,
  color = 'var(--brand)',
}: {
  value: number
  limit: number
  color?: string
}) {
  const percent = limit ? Math.min(value / limit, 1) * 100 : 0
  return (
    <div className="track">
      <div style={{ width: percent + '%', background: color }} />
    </div>
  )
}

export function Save({ label = 'Save changes' }: { label?: string }) {
  return (
    <button type="submit" className="primary full">
      <Check />
      {label}
    </button>
  )
}

export function useClock(period = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), period)
    return () => clearInterval(timer)
  }, [period])
  return now
}
export const clock = (seconds: number) => {
  const n = Math.max(Math.floor(seconds), 0)
  return [Math.floor(n / 60), n % 60].map((i) => String(i).padStart(2, '0')).join(':')
}
export const form = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  const fields = new FormData(e.currentTarget)
  return (key: string) => String(fields.get(key) ?? '').trim()
}
export const replaceById = <T extends { id: string }>(list: T[], item: T) => [
  item,
  ...list.filter((i) => i.id !== item.id),
]
export const numberProps = { type: 'number', step: '0.1', min: 0, max: 99999, required: true }
export const dateProps = { type: 'date', min: '1900-01-01', max: '9999-12-31', required: true }
