import { useId, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronRight,
  Clock,
  Dumbbell,
  Plus,
  Ruler,
  Scale,
  Trash2,
  Trophy,
} from 'lucide-react'
import { byDate, fmt, pretty, round, shift, total, type Measurement } from './model'
import { history, records, type Point } from './analytics'
import { Empty, Modal, Save, dateProps, form, numberProps, useJournal } from './ui'
import { CardioStats } from './Tools'

function Chart({ points, unit, period = 'week' }: { points: Point[]; unit: string; period?: string }) {
  const [picked, setPicked] = useState<number>()
  const id = useId()
  const index = Math.min(points.length - 1, picked ?? points.length - 1)
  const value = points[index]?.y
  const difference = round(value - (points[index - 1]?.y ?? value))
  const change =
    index > 0 && points[index - 1].y ? round((difference / points[index - 1].y) * 100) : null
  if (!points.length) return <Empty>No entries in this range.</Empty>
  if (points.every((point) => point.y === 0))
    return (
      <div className="emptyChart">
        <ChartNoAxesCombined size={32} />
        <b>
          No {unit === 'min' ? 'training time' : unit === 'sessions' ? 'workouts' : 'load'} recorded in
          this period
        </b>
        <small>Log a session or change the date range to see a trend.</small>
      </div>
    )
  const values = points.map((p) => p.y)
  const max = Math.max(1, ...values),
    min = period === 'entry' ? Math.max(0, Math.min(...values) - 0.5) : 0
  const base = 10 ** Math.floor(Math.log10(Math.max(0.01, (max - min) / 4)))
  const step = Math.ceil((max - min) / 4 / base) * base
  const floor = Math.floor(min / step) * step
  const range = Math.max(4, Math.ceil((max - floor) / step)) * step
  const x = (i: number) => (points.length === 1 ? 50 : (i * 100) / (points.length - 1))
  const y = (n: number) => 100 - ((n - floor) / range) * 100
  const line = points
    .map(({ y: v }, i) => {
      if (!i) return 'M0 ' + y(v)
      const a = x(i - 1),
        b = x(i),
        last = y(points[i - 1].y)
      return (
        'C' +
        (a * 0.6 + b * 0.4) +
        ' ' +
        last +
        ' ' +
        (a * 0.4 + b * 0.6) +
        ' ' +
        y(v) +
        ' ' +
        b +
        ' ' +
        y(v)
      )
    })
    .join(' ')
  const ticks = Array.from({ length: 5 }, (_, i) => floor + (range / 4) * i)
  const tickLabel = (n: number) => (n >= 1000 ? fmt(n / 1000) + 'k' : fmt(n))
  return (
    <div onMouseLeave={() => setPicked(undefined)}>
      <div className="chartValue">
        <strong>
          {fmt(value)} <span>{unit}</span>
        </strong>
        {change !== null && (
          <span className={'trend ' + (change < 0 ? 'negative' : '')}>
            {change < 0 ? <ArrowDownRight size={15} /> : <ArrowUpRight size={15} />}
            {Math.abs(change)}%
          </span>
        )}
        <small>
          {picked !== undefined
            ? pretty(points[index].x)
            : change !== null
              ? 'vs last ' + period
              : period === 'week'
                ? 'Last 7 days'
                : 'Latest'}
        </small>
      </div>
      <div className="plot" role="group" aria-label="Interactive trend chart">
        {ticks.map((n) => (
          <div key={n} className="gridline" style={{ top: y(n) + '%' }}>
            <span>{tickLabel(n)}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#b5ec55" stopOpacity=".6" />
              <stop offset="100%" stopColor="#c6f47a" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {points.length > 1 && (
            <>
              <path d={line + ' V100 H0 Z'} fill={'url(#' + id + ')'} />
              <path
                d={line}
                fill="none"
                stroke="#262c24"
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
        {points.map((p, i) => (
          <button
            key={i}
            className={'chartDot ' + (i === index ? 'picked' : '')}
            style={{ left: x(i) + '%', width: Math.min(14, 100 / points.length) + '%' }}
            onMouseEnter={() => setPicked(i)}
            onClick={() => setPicked(i)}
            onFocus={() => setPicked(i)}
            onBlur={() => setPicked(undefined)}
            aria-label={pretty(p.x, true) + ', ' + fmt(p.y) + ' ' + unit}
          >
            <i style={{ top: y(p.y) + '%' }} />
            {(i === points.length - 1 ||
              (i % Math.ceil(points.length / 5) === 0 &&
                i <= points.length - 1 - Math.ceil(points.length / 6))) && <span>{pretty(p.x)}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TrainingChart({ details = false }: { details?: boolean }) {
  const { data, day, multiplier, unit } = useJournal()
  const [count, setCount] = useState(8)
  const [metric, setMetric] = useState('Volume')
  const lifts = [...new Set(data.workouts.flatMap((w) => w.exercises.map((e) => e.name)))].sort()
  const [lift, choose] = useState('')
  const activeLift = lifts.includes(lift) ? lift : lifts[0]
  const points = history(data.workouts, day, count, metric, multiplier, activeLift)
  const label = metric === 'Duration' ? 'min' : metric === 'Sessions' ? 'sessions' : unit
  return (
    <section className="card volume">
      <div className="between">
        <h2>{details ? 'Training trends' : 'Training volume'}</h2>
        <select
          aria-label="Time range"
          className="selectSmall"
          value={count}
          onChange={(e) => setCount(+e.target.value)}
        >
          {[4, 8, 12, 24].map((n) => (
            <option key={n} value={n}>
              {n} weeks
            </option>
          ))}
        </select>
      </div>
      {details && (
        <div className="row space">
          <select
            aria-label="Training metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            {['Volume', 'Sessions', 'Duration', 'Best load'].map((title) => (
              <option key={title}>{title}</option>
            ))}
          </select>
          {metric === 'Best load' && (
            <select aria-label="Exercise" value={activeLift} onChange={(e) => choose(e.target.value)}>
              {lifts.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
        </div>
      )}
      <Chart points={points} unit={label} />
      {details && (
        <small>
          Each point covers seven days ending on the date shown. Volume is load × reps across all sets.
        </small>
      )}
    </section>
  )
}

const measures = { kg: 'Body weight', waist: 'Waist', arm: 'Arm', chest: 'Chest' }
type Measure = keyof typeof measures
const measureKeys = Object.keys(measures) as Measure[]

export function Stats() {
  const { data, day, multiplier, unit, open, go } = useJournal()
  const recent = data.workouts.filter((w) => w.date <= day && w.date >= shift(day, -27))
  const duration = total(recent, (w) => w.minutes)
  const weight = byDate(data.measurements).find((m) => m.date <= day)
  const pieces = [
    {
      label: 'Body weight',
      value: weight ? fmt(weight.kg * multiplier) + ' ' + unit : 'Log weight',
      icon: Scale,
      action: () => open({ kind: 'check' }),
    },
    { label: 'Workouts · 28 days', value: recent.length, icon: Dumbbell, action: () => go('Workouts') },
    {
      label: 'Training time · 28 days',
      value: Math.floor(duration / 60) + 'h ' + (duration % 60) + 'm',
      icon: Clock,
      action: () => go('Progress'),
    },
  ]
  return (
    <div className="stats">
      {pieces.map(({ label, value, icon: Icon, action }) => (
        <button key={label} className="card" onClick={action}>
          <span className="tile">
            <Icon />
          </span>
          <div>
            <small>{label}</small>
            <b>{value}</b>
          </div>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  )
}

export function Progress() {
  const { data, day, multiplier, unit, open, go } = useJournal()
  const [key, setKey] = useState<Measure>('kg')
  const measured = byDate(data.measurements).filter((m) => m.date <= day)
  const points = measured
    .filter((m) => m[key] > 0)
    .slice(0, 12)
    .reverse()
    .map((m) => ({ x: m.date, y: key === 'kg' ? round(m.kg * multiplier) : m[key] }))
  const best = records(data.workouts.filter((w) => w.date <= day))
  return (
    <div className="stack">
      <Stats />
      <div className="columns">
        <div className="stack">
          <TrainingChart details />
          <section className="card">
            <div className="between">
              <h2>Measurements</h2>
              <select
                className="selectSmall"
                aria-label="Measurement"
                value={key}
                onChange={(e) => setKey(e.target.value as Measure)}
              >
                {measureKeys.map((k) => (
                  <option key={k} value={k}>
                    {measures[k]}
                  </option>
                ))}
              </select>
            </div>
            <Chart points={points} unit={key === 'kg' ? unit : 'cm'} period="entry" />
            {data.profile.target > 0 && key === 'kg' && (
              <small>
                Target weight · {fmt(data.profile.target * multiplier)} {unit}
              </small>
            )}
            <button className="outline full space" onClick={() => open({ kind: 'check' })}>
              <Plus />
              Log measurements
            </button>
            <div className="scrollList">
              {measured.map((m) => (
                <button
                  className="between listItem"
                  key={m.date}
                  onClick={() => open({ kind: 'check', measurement: m })}
                >
                  <span className="row">
                    <Ruler size={17} />
                    {pretty(m.date, true)}
                  </span>
                  <span className="row">
                    {fmt(m.kg * multiplier)} {unit}
                    <ChevronRight />
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
        <div className="stack">
          {data.profile.goal && (
            <section className="card">
              <div className="between">
                <h2>Training goal</h2>
                <button className="link" onClick={() => go('Profile')}>
                  Edit
                </button>
              </div>
              <p className="note">{data.profile.goal}</p>
            </section>
          )}
          <CardioStats />
          <section className="card">
            <h2 className="row">
              <Trophy size={21} color="#c8850e" />
              Personal records
            </h2>
            <p>Highest load per exercise. Ties go to the set with more reps.</p>
            <div className="scrollList tall">
              {best.map((r) => (
                <div className="listItem between" key={r.name}>
                  <div>
                    <b>{r.name}</b>
                    <small>{pretty(r.date, true)}</small>
                  </div>
                  <span className="nowrap">
                    {r.kg ? fmt(r.kg * multiplier) + ' ' + unit : 'BW'} × {r.reps}
                  </span>
                </div>
              ))}
              {!best.length && <Empty>Log your first workout to set a record.</Empty>}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export function CheckIn({ measurement }: { measurement?: Measurement }) {
  const { day, unit, multiplier, open, data, update } = useJournal()
  const [date, setDate] = useState(measurement?.date || day)
  const existing = data.measurements.find((m) => m.date === date)
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    const item = {
      date,
      kg: +value('kg') / multiplier,
      arm: +value('arm'),
      waist: +value('waist'),
      chest: +value('chest'),
    }
    update(
      { measurements: [item, ...data.measurements.filter((m) => m.date !== date)] },
      'Measurements saved',
    )
    open(null)
  }
  return (
    <Modal title="Log measurements">
      <form className="stack" onSubmit={save}>
        <label>
          Date
          <input {...dateProps} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="duo" key={date}>
          {measureKeys.map((k) => (
            <label key={k}>
              {measures[k]} ({k === 'kg' ? unit : 'cm'})
              <input
                {...numberProps}
                name={k}
                min={k === 'kg' ? 0.5 : 0}
                required={k === 'kg'}
                defaultValue={existing?.[k] ? round(existing[k] * (k === 'kg' ? multiplier : 1)) : ''}
                placeholder={k === 'kg' ? 'Required' : 'Optional'}
              />
            </label>
          ))}
        </div>
        <Save label={existing ? 'Update entry' : 'Save entry'} />
        {existing && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              open({
                kind: 'confirm',
                message: 'Remove measurements for ' + pretty(date, true) + '?',
                label: 'Delete entry',
                confirm: () =>
                  update(
                    { measurements: data.measurements.filter((m) => m.date !== date) },
                    'Entry removed',
                  ),
              })
            }
          >
            <Trash2 />
            Delete entry
          </button>
        )}
      </form>
    </Modal>
  )
}
