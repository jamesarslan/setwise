import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bike,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Copy,
  Dumbbell,
  Footprints,
  History,
  ListPlus,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import {
  byDate,
  completed,
  elapsed,
  fmt,
  library,
  plural,
  pretty,
  round,
  total,
  uid,
  volume,
  type Exercise,
  type Routine,
  type Workout,
} from './model'
import {
  Empty,
  Modal,
  Save,
  clock,
  dateProps,
  form,
  numberProps,
  replaceById,
  useClock,
  useJournal,
} from './ui'
import { cardioLabel } from './Tools'
import { records } from './analytics'

export function WorkoutList({ items }: { items: Workout[] }) {
  const { open, unit, multiplier } = useJournal()
  if (!items.length) return <Empty>No workouts logged yet.</Empty>
  return (
    <div className="workoutList">
      {items.map((w) => (
        <button
          key={w.id}
          className="between listItem"
          onClick={() => open({ kind: 'workout', workout: w })}
        >
          <span className="tile">
            {w.cardio ? w.cardio.activity === 'Cycling' ? <Bike /> : <Footprints /> : <Dumbbell />}
          </span>
          <div>
            <b>{w.name}</b>
            <small>
              {pretty(w.date)} · {w.minutes} min
            </small>
          </div>
          <span className="row nowrap">
            <span>
              {w.cardio ? (
                cardioLabel(w, unit)
              ) : (
                <>
                  {fmt(Math.round(volume(w) * multiplier))} <small>{unit}</small>
                </>
              )}
            </span>
            <ChevronRight size={17} />
          </span>
        </button>
      ))}
    </div>
  )
}

function RoutineInfo({ r }: { r: Routine }) {
  return (
    <div>
      <b>{r.name}</b>
      <small>
        {plural(r.exercises.length, 'exercise')} · {r.minutes} min
      </small>
    </div>
  )
}

export function Choose({ schedule = false }: { schedule?: boolean }) {
  const { data, start, open, day, update } = useJournal()
  function assign(id?: string) {
    const plan = { ...data.plan }
    if (id) plan[day] = id
    else delete plan[day]
    update({ plan }, id ? 'Workout scheduled' : 'Schedule cleared')
    open(null)
  }
  return (
    <Modal title={schedule ? 'Plan for ' + pretty(day) : 'Start workout'}>
      {!schedule && (
        <button className="primary full" onClick={() => start()}>
          <Plus />
          Start empty workout
        </button>
      )}
      {data.routines.map((r) => (
        <button
          className="between listItem"
          key={r.id}
          onClick={() => (schedule ? assign(r.id) : start(r))}
        >
          <RoutineInfo r={r} />
          {schedule ? data.plan[day] === r.id ? <Check /> : <Plus /> : <Play />}
        </button>
      ))}
      {schedule && data.plan[day] && (
        <button className="outline full space" onClick={() => assign()}>
          Clear schedule
        </button>
      )}
      <button className="outline full space" onClick={() => open({ kind: 'routine' })}>
        <ListPlus />
        Create routine
      </button>
    </Modal>
  )
}

export function Workouts() {
  const { data, day, open, start, active, go } = useJournal()
  const [query, search] = useState('')
  const filtered = byDate(data.workouts).filter(
    (w) =>
      w.date <= day &&
      [w.name, w.note, w.date, w.cardio?.activity, ...w.exercises.map((e) => e.name)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return (
    <div className="columns reversed">
      <div className="stack">
        <button
          className="primary full"
          onClick={() => (active ? go('Session') : open({ kind: 'choose' }))}
        >
          <Play />
          {active ? 'Resume workout' : 'Start workout'}
        </button>
        <div className="duo">
          <button className="outline" onClick={() => open({ kind: 'cardio' })}>
            <Bike />
            Log cardio
          </button>
          <button className="outline" onClick={() => open({ kind: 'plates' })}>
            <Calculator />
            Plates
          </button>
        </div>
        <section className="card">
          <div className="between">
            <h2>Routines</h2>
            <button
              className="icon pale"
              aria-label="Create routine"
              onClick={() => open({ kind: 'routine' })}
            >
              <Plus />
            </button>
          </div>
          {data.routines.map((r) => (
            <div key={r.id} className="between listItem">
              <button className="grow" onClick={() => open({ kind: 'routine', routine: r })}>
                <RoutineInfo r={r} />
              </button>
              <div className="row compact">
                <button
                  className="icon"
                  aria-label={'Edit ' + r.name}
                  onClick={() => open({ kind: 'routine', routine: r })}
                >
                  <Pencil />
                </button>
                <button className="icon pale" aria-label={'Start ' + r.name} onClick={() => start(r)}>
                  <Play />
                </button>
              </div>
            </div>
          ))}
          {!data.routines.length && <Empty>Create your first routine with the + button.</Empty>}
        </section>
      </div>
      <section className="card">
        <div className="between">
          <h2>Workout history</h2>
          <span className="badge">{plural(filtered.length, 'session')}</span>
        </div>
        <label className="search space">
          <Search />
          <input
            placeholder="Find a workout or exercise"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <WorkoutList items={filtered} />
      </section>
    </div>
  )
}

function ExerciseChooser({ add, close }: { add: (exercise: Exercise) => void; close: () => void }) {
  const [query, search] = useState('')
  const [group, select] = useState('')
  const { data } = useJournal()
  const menu = Object.entries(library)
  const prior = byDate(data.workouts).flatMap((w) => w.exercises)
  const all = Object.values(library).flat()
  const custom = [
    ...new Set(
      [...data.routines.flatMap((r) => r.exercises), ...prior]
        .map((e) => e.name)
        .filter((name) => !all.includes(name)),
    ),
  ]
  if (custom.length) menu.unshift(['Custom', custom])
  const text = query.trim()
  const matches = menu
    .filter(([k]) => !group || k === group)
    .flatMap(([k, arr]) => arr.map((n) => [n, k]))
    .filter(([n]) => n.toLowerCase().includes(text.toLowerCase()))
  function choose(name: string) {
    const prev = prior.find((e) => e.name === name)
    add({
      name,
      sets: prev ? prev.sets.map((s) => ({ ...s, done: false })) : [{ kg: 0, reps: 10, done: false }],
    })
  }
  return (
    <div className="picker stack">
      <div className="between">
        <h3>Add exercise</h3>
        <button type="button" className="icon" aria-label="Close exercise list" onClick={close}>
          <X />
        </button>
      </div>
      <div className="row">
        <label className="search">
          <Search />
          <input
            autoFocus
            maxLength={80}
            aria-label="Exercise name"
            placeholder="Search or type a new lift"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (text) choose(matches[0]?.[0] ?? text)
              }
            }}
          />
        </label>
        <select aria-label="Muscle group" value={group} onChange={(e) => select(e.target.value)}>
          <option value="">All groups</option>
          {menu.map(([k]) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <div className="exerciseResults">
        {text && !matches.some(([n]) => n.toLowerCase() === text.toLowerCase()) && (
          <button className="between listItem" type="button" onClick={() => choose(text)}>
            Create “{text}” <Plus />
          </button>
        )}
        {matches.map(([name, group]) => (
          <button type="button" key={name} onClick={() => choose(name)} className="listItem between">
            <b>{name}</b>
            <span className="row">
              <small>{group}</small>
              <Plus />
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SetField({
  value,
  onChange,
  label,
  kg = false,
}: {
  value: number
  onChange: (n: number) => void
  label: string
  kg?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      {...numberProps}
      aria-label={label}
      inputMode={kg ? 'decimal' : 'numeric'}
      min={kg ? 0 : 1}
      step={kg ? '0.1' : '1'}
      value={draft ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value)
        if (e.target.validity.valid) onChange(e.target.valueAsNumber)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

function Sets({
  items,
  onChange,
  tracking = false,
}: {
  items: Exercise[]
  onChange: (items: Exercise[], done?: boolean) => void
  tracking?: boolean
}) {
  const [picking, setPicking] = useState(false)
  const { data, unit, multiplier, open } = useJournal()
  const last = useRef<HTMLDivElement>(null)
  function change(index: number, ex: Exercise, done = false) {
    onChange(
      items.map((item, i) => (i === index ? ex : item)),
      done,
    )
  }
  function move(i: number, by: number) {
    const next = [...items]
    next.splice(i + by, 0, ...next.splice(i, 1))
    onChange(next)
  }
  function scroll() {
    requestAnimationFrame(() => last.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }
  const history = byDate(data.workouts)
  return (
    <>
      {items.map((ex, i) => {
        const prev = tracking
          ? history
              .find((w) => w.exercises.some((e) => e.name === ex.name))
              ?.exercises.find((e) => e.name === ex.name)
          : null
        const replace = (j: number, s: Exercise['sets'][number], done = false) =>
          change(i, { ...ex, sets: ex.sets.map((set, index) => (index === j ? s : set)) }, done)
        return (
          <div className="exercise" key={i + ex.name}>
            <div className="between">
              <h3>{ex.name}</h3>
              <div className="row compact">
                {tracking && (
                  <button
                    type="button"
                    className="icon"
                    aria-label={'Plate calculator for ' + ex.name}
                    onClick={() => open({ kind: 'plates', load: round(ex.sets[0].kg * multiplier) })}
                  >
                    <Calculator />
                  </button>
                )}
                {i > 0 && (
                  <button
                    type="button"
                    aria-label={'Move ' + ex.name + ' up'}
                    className="icon"
                    onClick={() => move(i, -1)}
                  >
                    <ChevronUp />
                  </button>
                )}
                {i < items.length - 1 && (
                  <button
                    type="button"
                    aria-label={'Move ' + ex.name + ' down'}
                    className="icon"
                    onClick={() => move(i, 1)}
                  >
                    <ChevronDown />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={'Remove ' + ex.name}
                  className="icon"
                  onClick={() => onChange(items.filter((_, idx) => idx !== i))}
                >
                  <X />
                </button>
              </div>
            </div>
            {prev && (
              <small className="previous">
                <History size={14} />
                Last time ·{' '}
                {prev.sets.every((s) => s.kg === prev.sets[0].kg && s.reps === prev.sets[0].reps)
                  ? prev.sets.length +
                    ' sets of ' +
                    prev.sets[0].reps +
                    ' × ' +
                    fmt(prev.sets[0].kg * multiplier) +
                    ' ' +
                    unit
                  : prev.sets
                      .map((s) => fmt(s.kg * multiplier) + ' ' + unit + ' × ' + s.reps)
                      .join(', ')}
              </small>
            )}
            <div className={'sets ' + (tracking ? 'liveSets' : '')}>
              <small>Set</small>
              <small>Load ({unit})</small>
              <small>Reps</small>
              {tracking && <small>Done</small>}
              <span />
              {ex.sets.map((s, j) => (
                <div key={j} className={'setRow ' + (tracking && s.done ? 'done' : '')}>
                  <span>{j + 1}</span>
                  <SetField
                    kg
                    label={ex.name + ' set ' + (j + 1) + ' load'}
                    value={round(s.kg * multiplier)}
                    onChange={(v) => replace(j, { ...s, kg: v / multiplier })}
                  />
                  <SetField
                    label={ex.name + ' set ' + (j + 1) + ' repetitions'}
                    value={s.reps}
                    onChange={(v) => replace(j, { ...s, reps: v })}
                  />
                  {tracking && (
                    <button
                      className="icon doneBtn"
                      aria-pressed={s.done}
                      aria-label={ex.name + ' set ' + (j + 1) + ' complete'}
                      type="button"
                      onClick={() => replace(j, { ...s, done: !s.done }, !s.done)}
                    >
                      <Check />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={'Remove ' + ex.name + ' set ' + (j + 1)}
                    className="icon"
                    disabled={ex.sets.length === 1}
                    onClick={() => change(i, { ...ex, sets: ex.sets.filter((_, idx) => idx !== j) })}
                  >
                    <Minus />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="outline full"
              disabled={ex.sets.length >= 100}
              onClick={() =>
                change(i, {
                  ...ex,
                  sets: [...ex.sets, { ...(ex.sets.at(-1) ?? { kg: 0, reps: 10 }), done: false }],
                })
              }
            >
              <Plus />
              Add set
            </button>
          </div>
        )
      })}
      <div ref={last}>
        {picking ? (
          <ExerciseChooser
            close={() => setPicking(false)}
            add={(exercise) => {
              onChange([...items, exercise])
              setPicking(false)
              scroll()
            }}
          />
        ) : (
          <button
            type="button"
            disabled={items.length >= 100}
            className="outline full"
            onClick={() => {
              setPicking(true)
              scroll()
            }}
          >
            <ListPlus />
            Add exercise
          </button>
        )}
      </div>
    </>
  )
}

export function EditTraining({ workout, routine }: { workout?: Workout; routine?: Routine }) {
  const { data, update, open, notify } = useJournal()
  const original = workout ?? routine
  const [items, setItems] = useState(original?.exercises || [])
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    if (!items.length) return notify('Add at least one exercise first')
    const entry: Routine = {
      id: original?.id || uid(),
      name: value('name'),
      minutes: +value('minutes'),
      exercises: items,
    }
    if (workout)
      update(
        {
          workouts: replaceById(data.workouts, { ...entry, date: value('date'), note: value('note') }),
        },
        'Workout updated',
      )
    else update({ routines: replaceById(data.routines, entry) }, 'Routine saved')
    open(null)
  }
  return (
    <Modal wide title={workout ? 'Edit workout' : routine ? 'Edit routine' : 'New routine'}>
      <form className="stack" onSubmit={save}>
        <label>
          Name
          <input
            name="name"
            required
            maxLength={80}
            pattern=".*\S.*"
            placeholder="e.g. Upper body"
            defaultValue={original?.name}
          />
        </label>
        <div className={workout ? 'duo' : ''}>
          {workout && (
            <label>
              Date
              <input {...dateProps} name="date" defaultValue={workout.date} />
            </label>
          )}
          <label>
            Duration (minutes)
            <input
              {...numberProps}
              min={1}
              step={1}
              name="minutes"
              defaultValue={original?.minutes || 45}
            />
          </label>
        </div>
        <Sets items={items} onChange={setItems} />
        {workout && (
          <label>
            Notes
            <textarea name="note" maxLength={2000} defaultValue={workout.note} />
          </label>
        )}
        <button className="primary full" disabled={!items.length}>
          <Check />
          {workout ? 'Save workout' : 'Save routine'}
        </button>
        {routine && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              open({
                kind: 'confirm',
                message: 'Delete this routine and clear its planned dates? Logged sessions will stay.',
                label: 'Delete routine',
                confirm: () =>
                  update(
                    {
                      routines: data.routines.filter((r) => r.id !== routine.id),
                      plan: Object.fromEntries(
                        Object.entries(data.plan).filter(([, id]) => id !== routine.id),
                      ),
                    },
                    'Routine deleted',
                  ),
              })
            }
          >
            <Trash2 />
            Delete routine
          </button>
        )}
      </form>
    </Modal>
  )
}

export function WorkoutDetails({ workout: w }: { workout: Workout }) {
  const { unit, multiplier, start, update, data, open } = useJournal()
  return (
    <Modal title={w.name}>
      <div className="summary">
        <b>{pretty(w.date, true)}</b>
        <span>
          {w.minutes} min ·{' '}
          {w.cardio ? (
            w.cardio.activity
          ) : (
            <>
              {fmt(volume(w) * multiplier)} {unit}
            </>
          )}
        </span>
      </div>
      {w.cardio && w.cardio.km > 0 && (
        <div className="listItem between">
          <b>Distance</b>
          {cardioLabel(w, unit)}
        </div>
      )}
      {w.exercises.map((e, i) => (
        <div className="listItem" key={i}>
          <b>{e.name}</b>
          <small>
            {e.sets.map((s) => fmt(s.kg * multiplier) + ' ' + unit + ' × ' + s.reps).join(' · ')}
          </small>
        </div>
      ))}
      {w.note && <p className="note">{w.note}</p>}
      <div className="stack space">
        {w.cardio ? (
          <button className="primary full" onClick={() => open({ kind: 'cardio', workout: w })}>
            <Pencil />
            Edit cardio
          </button>
        ) : (
          <>
            <button className="primary full" onClick={() => start(w)}>
              <Play />
              Repeat workout
            </button>
            <div className="duo">
              <button className="outline" onClick={() => open({ kind: 'edit', workout: w })}>
                <Pencil />
                Edit
              </button>
              <button
                className="outline"
                onClick={() => {
                  update(
                    {
                      routines: [
                        { name: w.name, minutes: w.minutes, exercises: w.exercises, id: uid() },
                        ...data.routines,
                      ],
                    },
                    'Routine created',
                  )
                  open(null)
                }}
              >
                <Copy />
                Save routine
              </button>
            </div>
          </>
        )}
        <button
          className="danger"
          onClick={() =>
            open({
              kind: 'confirm',
              message: 'Permanently remove this workout from history?',
              label: 'Delete workout',
              confirm: () =>
                update({ workouts: data.workouts.filter((e) => w.id !== e.id) }, 'Workout deleted'),
            })
          }
        >
          <Trash2 />
          Delete workout
        </button>
      </div>
    </Modal>
  )
}

export function Session() {
  const { data, open, update, unit, multiplier, go, notify } = useJournal()
  const live = data.live!
  useClock()
  const rest = Math.ceil((live.restUntil - Date.now()) / 1000)
  const side = useRef<HTMLElement>(null)
  const [sticky, setSticky] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSticky(!entry.isIntersecting))
    observer.observe(side.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (rest === 0 && live.restUntil) notify('Rest complete')
  }, [rest, live.restUntil, notify])
  const done = completed(live)
  const count = total(done.exercises, (e) => e.sets.length)
  function save(changes: Partial<typeof live>) {
    update({ live: { ...live, ...changes } })
  }
  return (
    <div className="columns reversed workoutPage">
      {sticky && (
        <div className="floatingRest between">
          <button onClick={() => side.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
            <Timer />
            {rest > 0 ? 'Rest · ' + clock(rest) : clock(elapsed(live) / 1000)}
          </button>
          {rest > 0 && (
            <button className="link" onClick={() => save({ restUntil: 0 })}>
              Skip rest
            </button>
          )}
          <button className="primary lime" disabled={!count} onClick={() => open({ kind: 'finish' })}>
            Finish
          </button>
        </div>
      )}
      <section className="card liveCard stack" ref={side}>
        <div className="between">
          <div className="row">
            <Clock3 />
            <strong>{clock(elapsed(live) / 1000)}</strong>
          </div>
          <button
            className="icon pale"
            aria-label={live.started ? 'Pause' : 'Resume'}
            onClick={() => save({ started: live.started ? null : Date.now(), elapsed: elapsed(live) })}
          >
            {live.started ? <Pause /> : <Play />}
          </button>
        </div>
        <div className="between">
          <span>
            {count} {count === 1 ? 'set' : 'sets'} done
          </span>
          <b>
            {fmt(volume(done) * multiplier)} {unit}
          </b>
        </div>
        {rest > 0 && (
          <div className="between rest">
            <span className="row">
              <Timer />
              Rest · {clock(rest)}
            </span>
            <div className="row compact">
              <button className="link" onClick={() => save({ restUntil: live.restUntil + 15000 })}>
                +15s
              </button>
              <button className="icon" aria-label="Skip rest" onClick={() => save({ restUntil: 0 })}>
                <SkipForward />
              </button>
            </div>
          </div>
        )}
        <button className="primary full" disabled={!count} onClick={() => open({ kind: 'finish' })}>
          Finish workout
          <ArrowRight />
        </button>
        <button
          className="danger"
          onClick={() =>
            open({
              kind: 'confirm',
              message: 'Discard this session and its unsaved sets?',
              label: 'Discard workout',
              confirm: () => {
                update({ live: null }, 'Workout discarded')
                go('Workouts')
              },
            })
          }
        >
          Discard workout
        </button>
      </section>
      <section className="card stack">
        <label>
          Workout name
          <input
            maxLength={80}
            value={live.name}
            onChange={(e) => save({ name: e.target.value })}
            onBlur={() => save({ name: live.name.trim() || 'Freestyle' })}
          />
        </label>
        <small>Check each set as you finish it. Enter 0 for bodyweight exercises.</small>
        <Sets
          items={live.exercises}
          tracking
          onChange={(exercises, done) =>
            save({ exercises, ...(done ? { restUntil: Date.now() + data.profile.rest * 1000 } : {}) })
          }
        />
        <label>
          Notes
          <textarea
            value={live.note}
            maxLength={2000}
            onChange={(e) => save({ note: e.target.value })}
            placeholder="How did it feel?"
          />
        </label>
        <button className="primary full" disabled={!count} onClick={() => open({ kind: 'finish' })}>
          Review completed sets
          <ArrowRight />
        </button>
      </section>
    </div>
  )
}

export function Finish() {
  const { data, unit, multiplier, update, go, setDay } = useJournal()
  const w = completed(data.live!)
  const count = total(w.exercises, (e) => e.sets.length)
  const previous = new Map(records(data.workouts).map((r) => [r.name, r]))
  const improvements = records([w]).filter((r) => {
    const best = previous.get(r.name)
    return best && (best.kg < r.kg || (best.kg === r.kg && best.reps < r.reps))
  })
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    const result = {
      ...w,
      name: value('name'),
      minutes: +value('minutes'),
      date: value('date'),
      note: value('note'),
    }
    const routine = { id: uid(), name: result.name, minutes: result.minutes, exercises: w.exercises }
    update(
      {
        live: null,
        workouts: [result, ...data.workouts],
        routines: value('routine') ? [routine, ...data.routines] : data.routines,
      },
      'Workout logged',
    )
    setDay(result.date)
    go('Progress')
  }
  return (
    <Modal title="Finish workout">
      <form className="stack" onSubmit={save}>
        <div className="summary">
          <b>
            {count} completed {count === 1 ? 'set' : 'sets'}
          </b>
          <span>
            {fmt(volume(w) * multiplier)} {unit}
          </span>
        </div>
        {improvements.map((r) => (
          <div key={r.name} className="row">
            <Trophy size={18} color="#c8850e" />
            New best · {r.name} · {fmt(r.kg * multiplier)} {unit} × {r.reps}
          </div>
        ))}
        <small>Only checked sets will be saved.</small>
        <label>
          Workout name
          <input name="name" required pattern=".*\S.*" maxLength={80} defaultValue={w.name} />
        </label>
        <div className="duo">
          <label>
            Date
            <input name="date" {...dateProps} defaultValue={w.date} />
          </label>
          <label>
            Minutes
            <input {...numberProps} min={1} step={1} name="minutes" defaultValue={w.minutes} />
          </label>
        </div>
        <label>
          Notes
          <textarea name="note" maxLength={2000} defaultValue={w.note} />
        </label>
        <label className="row">
          <input type="checkbox" name="routine" />
          Also save as a new routine
        </label>
        <Save label="Save workout" />
      </form>
    </Modal>
  )
}
