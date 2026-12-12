import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  FileUp,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  asDate,
  byDate,
  dayOf,
  days,
  factor,
  initial,
  iso,
  macros,
  plural,
  pretty,
  round,
  schema,
  shift,
  uid,
  week,
  type Journal,
  type Reminder,
} from './model'
import { Empty, Modal, Save, form, numberProps, replaceById, useJournal } from './ui'
import { hosted } from './vault'
import { WorkoutList } from './Training'
import { calendar } from './calendar'

function downloadFile(filename: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function Planner() {
  const { data, day, setDay, today, open, start } = useJournal()
  const logged = byDate(data.workouts).filter((w) => w.date === day)
  const monday = week(day)
  const plan = data.routines.find((r) => r.id === data.plan[day])
  return (
    <div className="columns">
      <section className="card">
        <div className="between">
          <h2>
            {pretty(monday)} – {pretty(shift(monday, 6))}
          </h2>
          <div className="row">
            <button
              className="icon pale"
              aria-label="Previous week"
              onClick={() => setDay(shift(day, -7))}
            >
              <ChevronLeft />
            </button>
            <button className="icon pale" aria-label="Next week" onClick={() => setDay(shift(day, 7))}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="stack calendar">
          {days.map((weekday, i) => {
            const date = shift(monday, i)
            const planned = data.routines.find((r) => r.id === data.plan[date])
            const workouts = data.workouts.filter((w) => w.date === date)
            return (
              <button
                key={date}
                className={'planDay ' + (day === date ? 'selected' : '')}
                onClick={() => setDay(date)}
              >
                <div className="planDate">
                  <small>{weekday}</small>
                  <b>{asDate(date).getDate()}</b>
                </div>
                <div className="grow">
                  <b>{planned?.name || workouts[0]?.name || 'No workout planned'}</b>
                  <small>
                    {workouts.length
                      ? workouts.map((w) => w.name).join(', ') + ' logged'
                      : planned
                        ? planned.minutes + ' min · ' + plural(planned.exercises.length, 'exercise')
                        : date === today
                          ? 'Today'
                          : 'Open day'}
                  </small>
                </div>
                {workouts.length ? <CircleCheck color="#659e1d" /> : <ChevronRight />}
              </button>
            )
          })}
        </div>
      </section>
      <div className="stack">
        <section className="card stack">
          <h2 className="row">
            <CalendarCheck size={21} />
            {pretty(day, true)}
          </h2>
          {plan && (
            <>
              <h3>{plan.name}</h3>
              <small>{plan.exercises.map((e) => e.name).join(' · ')}</small>
              <button className="primary full" onClick={() => start(plan)}>
                <Play />
                Start workout now
              </button>
            </>
          )}
          <button className="outline full" onClick={() => open({ kind: 'schedule' })}>
            {plan ? <Pencil /> : <Plus />}
            {plan ? 'Change plan' : 'Schedule routine'}
          </button>
        </section>
        <section className="card">
          <h2>Completed</h2>
          <WorkoutList items={logged} />
        </section>
        <section className="card">
          <h2>Reminders</h2>
          <DailyReminders />
        </section>
      </div>
    </div>
  )
}

export const due = (r: Reminder, day: string) =>
  r.enabled && r.days.includes(dayOf(day)) && !r.completed.includes(day)
function DailyReminders() {
  const { data, day, update } = useJournal()
  const items = data.reminders
    .filter((r) => r.days.includes(dayOf(day)) && r.enabled)
    .sort((a, b) => a.time.localeCompare(b.time))
  return (
    <>
      {items.map((r) => (
        <button
          className="between listItem"
          key={r.id}
          aria-pressed={!due(r, day)}
          onClick={() => {
            const completed = due(r, day) ? [day, ...r.completed] : r.completed.filter((d) => d !== day)
            update({ reminders: replaceById(data.reminders, { ...r, completed }) })
          }}
        >
          <div>
            <b>{r.name}</b>
            <small>{r.time}</small>
          </div>
          <span className={'icon doneBtn ' + (due(r, day) ? '' : 'checked')}>
            <Check />
          </span>
        </button>
      ))}
      {!items.length && <Empty>No reminders for this day.</Empty>}
    </>
  )
}
const canNotify = () => typeof Notification !== 'undefined' && window.isSecureContext
const preference = 'setwise:browserAlerts'
export function ReminderTicker({ data, notify }: { data: Journal; notify: (message: string) => void }) {
  const shown = useRef(new Set<string>())
  useEffect(() => {
    function tick() {
      const now = new Date(),
        date = iso(now),
        time = now.toTimeString().slice(0, 5)
      data.reminders.forEach((r) => {
        const key = date + r.id + time
        if (!due(r, date) || r.time !== time || shown.current.has(key)) return
        shown.current.add(key)
        notify('Reminder · ' + r.name)
        try {
          if (
            canNotify() &&
            Notification.permission === 'granted' &&
            localStorage.getItem(preference) === 'yes'
          )
            new Notification('Setwise', { body: r.name, tag: key })
        } catch {
          /* Some mobile browsers only support service worker notifications. */
        }
      })
    }
    tick()
    const timer = setInterval(tick, 15000)
    return () => clearInterval(timer)
  }, [data.reminders, notify])
  return null
}

export function Reminders() {
  const { data, open, update, day, notify } = useJournal()
  const [enabled, setEnabled] = useState(() => {
    try {
      return (
        canNotify() &&
        Notification.permission === 'granted' &&
        localStorage.getItem(preference) === 'yes'
      )
    } catch {
      return false
    }
  })
  async function toggle() {
    try {
      if (!enabled && (await Notification.requestPermission()) !== 'granted')
        return notify('Allow notifications in your browser settings first')
      localStorage.setItem(preference, enabled ? 'no' : 'yes')
      setEnabled(!enabled)
    } catch {
      notify('Browser notifications unavailable here')
    }
  }
  return (
    <div className="columns">
      <section className="card">
        <div className="between">
          <h2>Weekly schedule</h2>
          <button className="primary" onClick={() => open({ kind: 'reminder' })}>
            <Plus />
            Add reminder
          </button>
        </div>
        {data.reminders.map((r) => (
          <div className="between listItem" key={r.id}>
            <button className="grow" onClick={() => open({ kind: 'reminder', reminder: r })}>
              <div>
                <b>{r.name}</b>
                <small>
                  {r.time} · {r.days.length === 7 ? 'Every day' : r.days.map((d) => days[d]).join(', ')}
                </small>
              </div>
            </button>
            <div className="row">
              <button
                className="icon"
                aria-label={'Edit ' + r.name}
                onClick={() => open({ kind: 'reminder', reminder: r })}
              >
                <Pencil />
              </button>
              <button
                role="switch"
                aria-label={r.name}
                aria-checked={r.enabled}
                className="switch"
                onClick={() =>
                  update({
                    reminders: data.reminders.map((item) =>
                      r.id === item.id ? { ...r, enabled: !r.enabled } : item,
                    ),
                  })
                }
              >
                <i />
              </button>
            </div>
          </div>
        ))}
        {!data.reminders.length && (
          <Empty>Add a reminder for meal prep, a workout or a weigh-in.</Empty>
        )}
      </section>
      <div className="stack">
        <section className="card">
          <h2>{pretty(day, true)}</h2>
          <DailyReminders />
        </section>
        <section className="card">
          <h2 className="row">
            <Bell />
            Alerts
          </h2>
          <p>
            Keep Setwise open for in-app alerts at the scheduled local time. Background tabs can delay
            alerts.
          </p>
          {canNotify() ? (
            <button className="outline full space" onClick={toggle}>
              {enabled ? 'Disable' : 'Enable'} browser notifications
            </button>
          ) : (
            <small>Browser notifications require a supported browser and HTTPS or localhost.</small>
          )}
          {data.reminders.some((r) => r.enabled) && (
            <>
              <p>
                For alerts when Setwise is closed, import a copy of your enabled reminders into your
                calendar. Future edits stay in Setwise.
              </p>
              <button
                className="outline full space"
                onClick={() =>
                  downloadFile(
                    'setwise.ics',
                    new Blob([calendar(data.reminders)], { type: 'text/calendar' }),
                  )
                }
              >
                <Download />
                Export calendar
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export function ReminderForm({ reminder: r }: { reminder?: Reminder }) {
  const { data, open, update } = useJournal()
  const [selected, setSelected] = useState(r?.days || [0, 1, 2, 3, 4, 5, 6])
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    update(
      {
        reminders: replaceById(data.reminders, {
          id: r?.id || uid(),
          name: value('name'),
          time: value('time'),
          days: [...selected].sort(),
          enabled: r?.enabled ?? true,
          completed: r?.completed || [],
        }),
      },
      'Reminder saved',
    )
    open(null)
  }
  return (
    <Modal title={r ? 'Edit reminder' : 'Add reminder'}>
      <form className="stack" onSubmit={save}>
        <label>
          What to remember
          <input
            name="name"
            required
            maxLength={80}
            pattern=".*\S.*"
            placeholder="e.g. Prep lunch"
            defaultValue={r?.name}
          />
        </label>
        <label>
          Local time
          <input name="time" type="time" required defaultValue={r?.time || '08:00'} />
        </label>
        <div>
          <b>Repeat on</b>
          <div className="weekdays">
            {days.map((d, i) => (
              <button
                type="button"
                key={d}
                aria-pressed={selected.includes(i)}
                onClick={() =>
                  setSelected(selected.includes(i) ? selected.filter((v) => v !== i) : [...selected, i])
                }
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <button className="primary full" disabled={!selected.length}>
          Save reminder
        </button>
        {r && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              open({
                kind: 'confirm',
                message: 'Remove this reminder?',
                label: 'Delete reminder',
                confirm: () =>
                  update(
                    { reminders: data.reminders.filter((item) => item.id !== r.id) },
                    'Reminder removed',
                  ),
              })
            }
          >
            <Trash2 />
            Delete reminder
          </button>
        )}
      </form>
    </Modal>
  )
}

function Backups() {
  const { data, update, open, notify, go, setDay } = useJournal()
  const input = useRef<HTMLInputElement>(null)
  function download() {
    downloadFile(
      'setwise-' + iso() + '.json',
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
  }
  function replace(next: Journal, label: string) {
    open({
      kind: 'confirm',
      label,
      message:
        'This replaces your entire journal, including any active workout. Export a backup first if you want to keep it.',
      confirm: () => {
        update(next, 'Journal replaced')
        setDay(iso())
        go('Overview')
      },
    })
  }
  async function restore(file?: File) {
    if (!file) return
    try {
      const data = schema.parse(JSON.parse(await file.text()))
      replace(data, 'Restore backup')
    } catch {
      notify('Choose a valid Setwise JSON backup')
    }
  }
  return (
    <section className="card stack">
      <h2>Your data</h2>
      <small>
        {hosted
          ? 'This journal is stored in the SQLite database on your server.'
          : 'This demo saves your changes in this browser. Export a copy before clearing site data.'}{' '}
        Backups contain your personal data in plain text.
      </small>
      <button className="primary full" onClick={download}>
        <Download />
        Export JSON backup
      </button>
      <input
        type="file"
        ref={input}
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          void restore(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <button className="outline full" onClick={() => input.current?.click()}>
        <FileUp />
        Import JSON backup
      </button>
      <button className="outline full" onClick={() => replace(initial(true), 'Load sample data')}>
        Load sample data
      </button>
      <button className="danger" onClick={() => replace(initial(false), 'Start fresh')}>
        <Trash2 />
        Start fresh
      </button>
    </section>
  )
}

export function Profile() {
  const { data, unit, update } = useJournal()
  const { profile: p } = data
  const [shownUnit, setUnit] = useState(unit)
  const [goal, setGoal] = useState(p.target)
  function save(e: React.FormEvent<HTMLFormElement>) {
    const val = form(e)
    update(
      {
        profile: {
          name: val('name'),
          unit: shownUnit,
          goal: val('goal'),
          target: goal,
          weekly: +val('weekly'),
          rest: +val('rest'),
          kcal: +val('kcal'),
          protein: +val('protein'),
          carbs: +val('carbs'),
          fat: +val('fat'),
          water: +val('water'),
        },
      },
      'Profile updated',
    )
  }
  return (
    <div className="columns">
      <form className="card stack" onSubmit={save}>
        <h2>Personal details</h2>
        <label>
          Display name
          <input name="name" maxLength={80} pattern=".*\S.*" required defaultValue={p.name} />
        </label>
        <label>
          Training goal
          <input name="goal" maxLength={100} defaultValue={p.goal} />
        </label>
        <div className="duo">
          <label>
            Weight unit
            <select value={shownUnit} onChange={(e) => setUnit(e.target.value as 'kg' | 'lb')}>
              <option>kg</option>
              <option>lb</option>
            </select>
          </label>
          <label>
            Target weight ({shownUnit})
            <input
              {...numberProps}
              required={false}
              value={goal ? round(goal * factor(shownUnit)) : ''}
              onChange={(e) => setGoal(+e.target.value / factor(shownUnit))}
              placeholder="Optional"
            />
          </label>
          <label>
            Training days per week
            <input {...numberProps} step={1} name="weekly" min={1} max={7} defaultValue={p.weekly} />
          </label>
          <label>
            Rest between sets (sec)
            <input {...numberProps} step={1} name="rest" defaultValue={p.rest} />
          </label>
        </div>
        <h2>Daily targets</h2>
        <small>These example values are editable. Set targets that fit your own plan.</small>
        <div className="duo">
          <label>
            Energy (kcal)
            <input {...numberProps} min={1} name="kcal" defaultValue={p.kcal} />
          </label>
          <label>
            Water (ml)
            <input {...numberProps} min={1} step={1} name="water" defaultValue={p.water} />
          </label>
        </div>
        <div className="trio">
          {macros.map((m) => (
            <label key={m}>
              {m[0].toUpperCase() + m.slice(1)} (g)
              <input {...numberProps} min={1} name={m} defaultValue={p[m]} />
            </label>
          ))}
        </div>
        <Save />
      </form>
      <Backups />
    </div>
  )
}
