import { useState } from 'react'
import { platesFor } from './analytics'
import { Bike, Dumbbell, Footprints, Gauge, Timer } from 'lucide-react'
import { byDate, fmt, plural, round, shift, total, uid, type Workout } from './model'
import { Modal, Save, clock, dateProps, form, numberProps, replaceById, useJournal } from './ui'

const activities = [
  'Running',
  'Walking',
  'Cycling',
  'Rowing',
  'Swimming',
  'Hiking',
  'Elliptical',
  'Stairs',
  'Other cardio',
]
const mile = 1.609344

export function cardioLabel(workout: Workout, unit: 'kg' | 'lb') {
  const km = workout.cardio?.km || 0
  return km ? (unit === 'lb' ? fmt(km / mile) + ' mi' : fmt(km) + ' km') : workout.minutes + ' min'
}

export function Cardio({ workout: w }: { workout?: Workout }) {
  const { day, unit, data, open, update, setDay } = useJournal()
  const miles = unit === 'lb'
  const [activity, setActivity] = useState(w?.cardio?.activity || activities[0])
  const [name, setName] = useState(w?.name || '')
  const [distance, setDistance] = useState(
    String(round((w?.cardio?.km || 0) / (miles ? mile : 1)) || ''),
  )
  const [minutes, setMinutes] = useState(String(w?.minutes || 30))
  const valid = +minutes > 0 && +distance > 0
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    const item: Workout = {
      id: w?.id ?? uid(),
      name: name.trim() || activity,
      date: value('date'),
      minutes: +minutes,
      note: value('note'),
      exercises: [],
      cardio: { activity, km: +distance * (miles ? mile : 1) },
    }
    update({ workouts: replaceById(data.workouts, item) }, w ? 'Cardio updated' : 'Cardio logged')
    setDay(item.date)
    open(null)
  }
  return (
    <Modal title={w ? 'Edit cardio' : 'Log cardio'}>
      <form className="stack" onSubmit={save}>
        <div className="duo">
          <label>
            Activity
            <select value={activity} onChange={(e) => setActivity(e.target.value)}>
              {activities.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input {...dateProps} name="date" defaultValue={w?.date || day} />
          </label>
        </div>
        <label>
          Title
          <input
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={activity}
          />
        </label>
        <div className="duo">
          <label>
            Duration (min)
            <input
              {...numberProps}
              min={1}
              step={1}
              name="minutes"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
          <label>
            Distance ({miles ? 'mi' : 'km'})
            <input
              {...numberProps}
              required={false}
              max={miles ? 62000 : 99999}
              name="distance"
              placeholder="Optional"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
            />
          </label>
        </div>
        {valid && (
          <div className="summary">
            <span className="row">
              <Timer size={17} />
              {clock(Math.round((+minutes * 60) / +distance))} / {miles ? 'mi' : 'km'}
            </span>
            <span className="row">
              <Gauge size={17} />
              {fmt((+distance * 60) / +minutes)} {miles ? 'mph' : 'km/h'}
            </span>
          </div>
        )}
        <label>
          Notes
          <textarea
            name="note"
            maxLength={2000}
            defaultValue={w?.note}
            placeholder="Intervals, route, effort…"
          />
        </label>
        <Save label={w ? 'Save changes' : 'Save cardio'} />
      </form>
    </Modal>
  )
}

export function CardioStats() {
  const { day, data, unit, open } = useJournal()
  const activities = byDate(data.workouts).filter(
    (w) => w.cardio && w.date <= day && w.date >= shift(day, -27),
  )
  const distance = total(activities, (w) => w.cardio!.km)
  const miles = unit === 'lb'
  return (
    <section className="card">
      <div className="between">
        <h2 className="row">
          <Bike />
          Cardio
        </h2>
        <button className="link" onClick={() => open({ kind: 'cardio' })}>
          Log cardio
        </button>
      </div>
      <p>Last 28 days · {plural(activities.length, 'session')}</p>
      <div className="summary space">
        <b className="row">
          <Footprints size={18} />
          {fmt(distance / (miles ? mile : 1))} {miles ? 'mi' : 'km'}
        </b>
        <b className="row">
          <Timer size={18} />
          {total(activities, (w) => w.minutes)} min
        </b>
      </div>
      {activities.slice(0, 3).map((w) => (
        <button
          key={w.id}
          className="between listItem"
          onClick={() => open({ kind: 'workout', workout: w })}
        >
          <b>{w.name}</b>
          <span>{cardioLabel(w, unit)}</span>
        </button>
      ))}
    </section>
  )
}

export function Plates({ load }: { load?: number }) {
  const { unit } = useJournal()
  const [target, setTarget] = useState(String(load ?? (unit === 'kg' ? 100 : 225)))
  const [bar, setBar] = useState(String(unit === 'kg' ? 20 : 45))
  const { groups, remaining } = platesFor(+target, +bar, unit)
  const colors = ['#dd614c', '#5081d4', '#e7b535', '#56a07c', '#c7c9c5', '#676c6b', '#8c82da']
  const valid = !!bar && !!target && +bar >= 0 && +target >= +bar && +target < 5000
  return (
    <Modal title="Plate calculator">
      <div className="stack">
        <div className="duo">
          <label>
            Total load ({unit})
            <input
              {...numberProps}
              max={4999}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
          <label>
            Bar weight ({unit})
            <input {...numberProps} value={bar} onChange={(e) => setBar(e.target.value)} />
          </label>
        </div>
        {!valid ? (
          <small>Enter a load at least as heavy as the bar and below 5,000 {unit}.</small>
        ) : (
          <>
            <div className="barGraphic" aria-hidden="true">
              <div className="collar" />
              {groups.flatMap(({ count, index }) =>
                Array.from({ length: Math.min(count, 12) }, (_, i) => (
                  <i
                    key={index + '-' + i}
                    style={{
                      height: 104 - index * 11,
                      width: 27 - index * 2,
                      background: colors[index],
                    }}
                  />
                )),
              )}
            </div>
            <div className="between">
              <h3>Per side</h3>
              <span className="row">
                <Dumbbell size={17} />
                {fmt(+target - remaining)} {unit} total
              </span>
            </div>
            <div>
              {groups.map(({ count, index, weight }) => (
                <div className="listItem between" key={weight}>
                  <div className="row">
                    <i className="chip" style={{ background: colors[index] }} />
                    <b>
                      {weight} {unit}
                    </b>
                  </div>
                  <b>× {count}</b>
                </div>
              ))}
              {!groups.length && <small>Bar only</small>}
            </div>
            {remaining > 0 && (
              <small>
                The available plate sizes leave this combination {fmt(remaining)} {unit} below target.
              </small>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
