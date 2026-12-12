import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bell,
  Bike,
  Calculator,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  Clock3,
  Database,
  Droplets,
  Dumbbell,
  Ellipsis,
  Flame,
  LayoutGrid,
  Menu,
  Play,
  Plus,
  Ruler,
  SlidersHorizontal,
  Target,
  Utensils,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import './styles.css'
import {
  days,
  factor,
  freshWorkout,
  initial,
  iso,
  plural,
  pretty,
  shift,
  byDate,
  week,
  schema,
  type Journal,
  type Routine,
} from './model'
import {
  Context,
  DateNav,
  Modal,
  PanelLink,
  pages as routes,
  useClock,
  useJournal,
  type Page,
  type Panel,
} from './ui'
import {
  Choose,
  EditTraining,
  Finish,
  Session,
  WorkoutDetails,
  WorkoutList,
  Workouts,
} from './Training'
import { DailyFuel, Food, MealForm, Water } from './Food'
import { CheckIn, Progress, Stats, TrainingChart } from './Progress'
import { Planner, Profile, ReminderForm, Reminders, ReminderTicker, due } from './Personal'
import { loadState, saveState, hosted } from './vault'
import { Cardio, Plates } from './Tools'

const navigation: [Page, LucideIcon][] = [
  ['Overview', LayoutGrid],
  ['Workouts', Dumbbell],
  ['Nutrition', Utensils],
  ['Progress', ChartNoAxesCombined],
  ['Planner', CalendarDays],
  ['Reminders', Bell],
]
function Brand() {
  return (
    <div className="brand">
      <img src="./setwise.svg" width="36" height="32" alt="" />
      Setwise
    </div>
  )
}
function Sidebar({ mobile = false, close }: { mobile?: boolean; close?: () => void }) {
  const { data, go, page, today, active, setDay } = useJournal()
  const monday = week(today)
  const done = new Set(
    data.workouts.filter((w) => w.date >= monday && w.date <= today).map((w) => w.date),
  )
  const initials = data.profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
  return (
    <div className="sidebar">
      <div className="between">
        <Brand />
        {mobile && (
          <button className="icon" aria-label="Close menu" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <nav>
        {navigation.map(([p, Icon], index) => (
          <div key={p}>
            {index === 4 && <hr />}
            <button
              className="navLink"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => go(p)}
            >
              <Icon />
              {p}
            </button>
          </div>
        ))}
        {active && (
          <button
            className="navLink"
            aria-current={page === 'Session' ? 'page' : undefined}
            onClick={() => go('Session')}
          >
            <Play />
            In session
          </button>
        )}
      </nav>
      <div className="sideBottom">
        <button
          className="weekly"
          onClick={() => {
            setDay(today)
            go('Planner')
          }}
        >
          <div className="row">
            <Target size={17} /> Weekly goal
          </div>
          <div className="weekSummary">
            <b>{done.size}</b> / {data.profile.weekly} days
          </div>
          <div className="weekDots">
            {days.map((d, i) => (
              <div key={d} className={done.has(shift(monday, i)) ? 'trained' : ''}>
                <i />
                {d[0]}
              </div>
            ))}
          </div>
        </button>
        <button
          className="navLink user"
          aria-label="Profile"
          aria-current={page === 'Profile' ? 'page' : undefined}
          onClick={() => go('Profile')}
        >
          <span className="avatar">{initials}</span>
          <span className="identity">
            {data.profile.name}
            <small>{hosted ? 'Self-hosted' : 'Local demo'}</small>
          </span>
          <SlidersHorizontal size={17} />
        </button>
      </div>
    </div>
  )
}
function Drawer({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className="drawer"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      aria-label="Navigation"
    >
      <Sidebar mobile close={close} />
    </dialog>
  )
}
function Header({ menu }: { menu: () => void }) {
  const { today, page, data, go, open, setDay } = useJournal()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const title =
    page === 'Overview'
      ? greeting + ', ' + data.profile.name.split(' ')[0]
      : page === 'Session'
        ? 'Active workout'
        : page
  const pending = data.reminders.filter((r) => due(r, today)).length
  return (
    <>
      <div className="mobileTop">
        <button aria-label="Open menu" className="icon" onClick={menu}>
          <Menu />
        </button>
        <Brand />
        <button aria-label="Quick add" className="icon" onClick={() => open({ kind: 'quick' })}>
          <Plus />
        </button>
      </div>
      <header>
        <div>
          <h1>{title}</h1>
          {page !== 'Profile' && page !== 'Session' && <DateNav />}
        </div>
        <div className="row actions">
          <button
            className="icon alert"
            aria-label={pending + ' open reminders'}
            onClick={() => {
              setDay(today)
              go('Reminders')
            }}
          >
            <Bell />
            {pending > 0 && <i />}
          </button>
          <button className="primary" onClick={() => open({ kind: 'quick' })}>
            <Plus />
            Quick add
          </button>
        </div>
      </header>
    </>
  )
}

function Hero() {
  const { next, active, start, open, day, today, data, go } = useJournal()
  const logged = data.workouts.find(
    (w) => w.date === day && !w.cardio && (!data.plan[day] || w.name === next?.name),
  )
  const item = data.live ?? logged ?? next
  const label = active
    ? 'In progress'
    : logged
      ? 'Workout logged'
      : !data.plan[day]
        ? 'Suggested workout'
        : day === today
          ? 'Today’s workout'
          : pretty(day) + ' workout'
  return (
    <section className="hero">
      <div className="kicker">
        <Zap size={16} fill="currentColor" />
        {label}
      </div>
      <h2 title={item?.name}>{item?.name || 'Freestyle'}</h2>
      <div className="row meta">
        <Dumbbell />
        {plural(item?.exercises.length || 0, 'exercise')}
        {item && (
          <>
            <i />
            <Clock3 />
            {item.minutes} min
          </>
        )}
      </div>
      <div className="row heroActions">
        <button
          className="primary lime"
          onClick={() =>
            active ? go('Session') : logged ? open({ kind: 'workout', workout: logged }) : start(item)
          }
        >
          {active ? 'Resume workout' : logged ? 'View workout' : 'Start workout'}
          <ArrowRight />
        </button>
        {!active && (
          <button
            className="icon glass"
            aria-label="Change planned workout"
            onClick={() => open({ kind: 'schedule' })}
          >
            <Ellipsis />
          </button>
        )}
      </div>
    </section>
  )
}

function Overview() {
  const { day, data, go, open } = useJournal()
  return (
    <div className="stack">
      <div className="homeGrid">
        <Hero />
        <DailyFuel />
        <TrainingChart />
        {data.workouts.length ? (
          <section className="card recent">
            <div className="between">
              <h2>Recent workouts</h2>
              <PanelLink to="Workouts" />
            </div>
            <WorkoutList
              items={byDate(data.workouts)
                .filter((w) => w.date <= day)
                .slice(0, 3)}
            />
          </section>
        ) : (
          <section className="card recent">
            <h2>Get started</h2>
            <p>Set your own targets and adjust the example routines before training.</p>
            <button className="between listItem" onClick={() => go('Profile')}>
              <span className="row">
                <SlidersHorizontal />
                Set up your profile
              </span>
              <ChevronRight size={17} />
            </button>
            <button className="between listItem" onClick={() => go('Workouts')}>
              <span className="row">
                <Dumbbell />
                Explore routines
              </span>
              <ChevronRight size={17} />
            </button>
            <button className="between listItem" onClick={() => open({ kind: 'check' })}>
              <span className="row">
                <Ruler />
                Log measurements
              </span>
              <ChevronRight size={17} />
            </button>
          </section>
        )}
      </div>
      <Stats />
    </div>
  )
}
function QuickAdd() {
  const { open, active, go } = useJournal()
  const actions: [string, LucideIcon, () => void][] = [
    [
      active ? 'Resume workout' : 'Start workout',
      Dumbbell,
      () => (active ? go('Session') : open({ kind: 'choose' })),
    ],
    ['Log cardio', Bike, () => open({ kind: 'cardio' })],
    ['Log food', Utensils, () => open({ kind: 'meal' })],
    ['Log water', Droplets, () => open({ kind: 'water' })],
    ['Log measurements', Ruler, () => open({ kind: 'check' })],
    ['Schedule routine', CalendarDays, () => open({ kind: 'schedule' })],
    ['Add reminder', Bell, () => open({ kind: 'reminder' })],
    ['Plate calculator', Calculator, () => open({ kind: 'plates' })],
  ]
  return (
    <Modal title="Quick add">
      {actions.map(([title, Icon, action]) => (
        <button className="listItem between" key={title} onClick={action}>
          <span className="row">
            <span className="tile">
              <Icon />
            </span>
            {title}
          </span>
          <ChevronRight />
        </button>
      ))}
    </Modal>
  )
}

function Panels({ panel: p }: { panel: Panel }) {
  const { open } = useJournal()
  switch (p.kind) {
    case 'quick':
      return <QuickAdd />
    case 'schedule':
      return <Choose schedule />
    case 'choose':
      return <Choose />
    case 'routine':
      return <EditTraining routine={p.routine} />
    case 'edit':
      return <EditTraining workout={p.workout} />
    case 'workout':
      return <WorkoutDetails workout={p.workout} />
    case 'finish':
      return <Finish />
    case 'cardio':
      return <Cardio workout={p.workout} />
    case 'plates':
      return <Plates load={p.load} />
    case 'meal':
      return <MealForm meal={p.meal} type={p.type} />
    case 'water':
      return <Water modal />
    case 'reminder':
      return <ReminderForm reminder={p.reminder} />
    case 'check':
      return <CheckIn measurement={p.measurement} />
    case 'confirm':
      return (
        <Modal title={p.label}>
          <p>{p.message}</p>
          <div className="duo space">
            <button className="outline" onClick={() => open(null)}>
              Cancel
            </button>
            <button
              className="primary red"
              onClick={() => {
                open(null)
                p.confirm()
              }}
            >
              {p.label}
            </button>
          </div>
        </Modal>
      )
  }
}
function currentPage(live: boolean): Page {
  const route = routes.find((page) => page.toLowerCase() === window.location.hash.slice(1))
  return !route || (route === 'Session' && !live) ? 'Overview' : route
}
function App({ seed }: { seed: Journal }) {
  const [data, setData] = useState(seed)
  const [page, setPage] = useState<Page>(() => currentPage(!!seed.live))
  const [drawer, showDrawer] = useState(false)
  const [panel, open] = useState<Panel | null>(null)
  const [toast, setToast] = useState('')
  const [pinned, pin] = useState<string>()
  const today = iso(new Date(useClock(15000)))
  const day = pinned ?? today
  const setDay = (value: string) => pin(value === today ? undefined : value)
  const selected = data.routines.find((r) => r.id === data.plan[day])
  const next = selected ?? data.routines[0]
  const unit = data.profile.unit
  const timeout = useRef(0)
  useEffect(() => {
    const visit = () => {
      setPage(currentPage(!!data.live))
      showDrawer(false)
      open(null)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', visit)
    return () => window.removeEventListener('hashchange', visit)
  }, [!!data.live])
  useEffect(() => {
    document.title = page + ' · Setwise'
  }, [page])
  const notify = useCallback((text: string) => {
    window.clearTimeout(timeout.current)
    setToast(text)
    timeout.current = window.setTimeout(() => setToast(''), 3600)
  }, [])
  function update(changes: Partial<Journal>, message?: string) {
    const value = { ...data, ...changes }
    setData(value)
    saveState(value)
    if (message) notify(message)
  }
  function go(p: Page) {
    open(null)
    showDrawer(false)
    if (p !== page) window.history.pushState(null, '', '#' + p.toLowerCase())
    setPage(p)
    window.scrollTo({ top: 0 })
  }
  function start(r?: Routine) {
    if (data.live) notify('Finish your active workout first')
    else update({ live: freshWorkout(r) })
    go('Session')
  }
  const pages = { Overview, Workouts, Nutrition: Food, Progress, Planner, Reminders, Profile, Session }
  const Screen = pages[page]
  return (
    <Context.Provider
      value={{
        data,
        update,
        notify,
        day,
        today,
        setDay,
        page,
        go,
        open,
        start,
        unit,
        multiplier: factor(unit),
        next,
        active: !!data.live,
      }}
    >
      <ReminderTicker data={data} notify={notify} />
      <aside className="desktop">
        <Sidebar />
      </aside>
      {drawer && <Drawer close={() => showDrawer(false)} />}
      <main>
        <div className="shell">
          <Header menu={() => showDrawer(true)} />
          {data.live && page !== 'Session' && page !== 'Overview' && (
            <button className="resume" onClick={() => go('Session')}>
              <Flame />
              Resume {data.live.name}
              <ArrowRight />
            </button>
          )}
          <Screen key={page} />
        </div>
      </main>
      <nav className="mobileNav">
        {navigation.slice(0, 4).map(([p, Icon]) => (
          <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => go(p)}>
            <Icon />
            {p}
          </button>
        ))}
        <button onClick={() => showDrawer(true)}>
          <Ellipsis />
          More
        </button>
      </nav>
      {panel && <Panels key={panel.kind} panel={panel} />}
      <div role="status" className={'toast ' + (toast ? 'shown' : '')}>
        {toast}
      </div>
    </Context.Provider>
  )
}
async function boot() {
  const root = createRoot(document.getElementById('root')!)
  const saved = await loadState(initial(!hosted))
  const parsed = schema.safeParse(saved)
  if (parsed.success) root.render(<App seed={parsed.data} />)
  else
    root.render(
      <section className="card error">
        <Database />
        <h2>Unable to read this Setwise journal</h2>
        <p>Your data has been left unchanged. Check that you are using the version that saved it.</p>
      </section>,
    )
}
void boot()
