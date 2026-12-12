import { useEffect, useState } from 'react'
import { indexCatalog, loadFoods, lookup, portion, type FoodRow } from './catalog'
import {
  Check,
  ChevronRight,
  CirclePlus,
  Coffee,
  Cookie,
  Droplets,
  Flame,
  History,
  Minus,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
} from 'lucide-react'
import {
  byDate,
  fmt,
  macros,
  mealNames,
  nutrition,
  pretty,
  round,
  shift,
  uid,
  type Meal,
} from './model'
import {
  Empty,
  Modal,
  ProgressLine,
  Save,
  dateProps,
  form,
  numberProps,
  replaceById,
  useJournal,
} from './ui'

const colors = { protein: '#7167ed', carbs: '#f39e45', fat: '#30afc1' }
const icons = { Breakfast: Coffee, Lunch: Sun, Dinner: Moon, Snack: Cookie }

export function DailyFuel({ detail = false }: { detail?: boolean }) {
  const { data, day, open, go } = useJournal()
  const profile = data.profile
  const intake = nutrition(data.meals.filter((m) => m.date === day))
  const left = round(profile.kcal - intake.kcal)
  const progress = profile.kcal ? Math.min(intake.kcal / profile.kcal, 1) * 100 : 0
  return (
    <section className="card fuel">
      <div className="between">
        <h2>{detail ? 'Daily intake' : 'Nutrition'}</h2>
        <button className="icon pale" aria-label="Log a meal" onClick={() => open({ kind: 'meal' })}>
          <Plus />
        </button>
      </div>
      <button
        className="fuelVisual"
        onClick={() => (detail ? go('Profile') : go('Nutrition'))}
        aria-label={detail ? 'Edit targets' : 'Open nutrition diary'}
      >
        <div className="ring">
          <svg viewBox="0 0 124 124" aria-hidden="true">
            <circle cx="62" cy="62" r="55" pathLength="100" />
            {progress > 0 && (
              <circle
                cx="62"
                cy="62"
                r="55"
                strokeDasharray={progress + ' 100'}
                strokeLinecap="round"
                pathLength="100"
                transform="rotate(-90 62 62)"
                style={{ stroke: left < 0 ? '#f39e45' : 'var(--brand)' }}
              />
            )}
          </svg>
          <div>
            <Flame size={22} strokeWidth={2.2} />
            <strong>{fmt(intake.kcal)}</strong>
            <small>kcal eaten</small>
          </div>
        </div>
        <div className="fuelNums">
          <div>
            <small>Daily goal</small>
            <span>
              <b>{fmt(profile.kcal)}</b> kcal
            </span>
          </div>
          <div>
            <small>{left >= 0 ? 'Remaining' : 'Over goal'}</small>
            <span>
              <b>{fmt(Math.abs(left))}</b> kcal
            </span>
          </div>
        </div>
      </button>
      <div className="macros">
        {macros.map((m) => (
          <div key={m}>
            <div className="between">
              <span className="cap">{m}</span>
            </div>
            <ProgressLine value={intake[m]} limit={profile[m]} color={colors[m]} />
            <small>
              <b>{fmt(intake[m])}</b> / {fmt(profile[m])} g
            </small>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Water({ modal = false }: { modal?: boolean }) {
  const { data, day, update, open } = useJournal()
  const value = data.water[day] || 0,
    goal = data.profile.water
  function save(v: number, close = false) {
    update(
      { water: { ...data.water, [day]: Math.min(99999, Math.max(0, v)) } },
      close ? 'Water total saved' : undefined,
    )
    if (close) open(null)
  }
  const contents = (
    <>
      <div className="between">
        <h2 className="row">
          <Droplets color="#2486d5" />
          {modal ? pretty(day, true) : 'Hydration'}
        </h2>
        {!modal && (
          <button className="link" onClick={() => open({ kind: 'water' })}>
            Edit
          </button>
        )}
      </div>
      <div className="waterAmount">
        <strong>{fmt(value)}</strong> / {fmt(goal)} ml
      </div>
      <ProgressLine value={value} limit={goal} color="#429ce6" />
      <div className="row hydrate">
        <button
          className="outline"
          aria-label="Remove 250 milliliters"
          disabled={!value}
          onClick={() => save(value - 250)}
        >
          <Minus size={16} />
          250 ml
        </button>
        <button className="outline" onClick={() => save(value + 250)}>
          <Plus size={16} />
          250 ml
        </button>
        <button className="outline" onClick={() => save(value + 500)}>
          <Plus size={16} />
          500 ml
        </button>
      </div>
    </>
  )
  if (!modal) return <section className="card">{contents}</section>
  return (
    <Modal title="Log water">
      {contents}
      <form className="stack space" onSubmit={(e) => save(+form(e)('ml'), true)}>
        <label>
          Set daily total (ml)
          <input {...numberProps} key={value} step={1} name="ml" defaultValue={value} />
        </label>
        <Save label="Save total" />
      </form>
    </Modal>
  )
}

export function Food() {
  const { day, data, open, update, setDay } = useJournal()
  const previous = data.meals.filter((m) => m.date === shift(day, -1))
  const tracked = Array.from({ length: 7 }, (_, i) => {
    const date = shift(day, -i)
    const items = data.meals.filter((m) => m.date === date)
    return { date, items, totals: nutrition(items) }
  })
  const entries = tracked.filter((d) => d.items.length)
  const totals = nutrition(entries.flatMap((d) => d.items))
  const average = Math.round(totals.kcal / Math.max(1, entries.length))
  return (
    <div className="columns reversed">
      <div className="stack">
        <DailyFuel detail />
        <Water />
        {entries.length > 0 && (
          <section className="card intakeTrends">
            <h2>Last 7 days</h2>
            <p>
              Average of {fmt(average)} kcal across {entries.length} logged{' '}
              {entries.length === 1 ? 'day' : 'days'}.
            </p>
            <div className="intakeBars">
              {[...tracked].reverse().map(({ date, totals }) => (
                <button
                  key={date}
                  title={pretty(date) + ' · ' + fmt(totals.kcal) + ' kcal'}
                  onClick={() => setDay(date)}
                >
                  <i
                    style={{
                      height:
                        Math.max(
                          4,
                          (68 * totals.kcal) / Math.max(1, ...tracked.map((t) => t.totals.kcal)),
                        ) + 'px',
                    }}
                  />
                  <small>{Number(date.slice(-2))}</small>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <section className="card diary">
        <div className="between">
          <h2>Food diary</h2>
          <button className="primary" onClick={() => open({ kind: 'meal' })}>
            <Plus />
            Log food
          </button>
        </div>
        {mealNames.map((type) => {
          const meals = data.meals.filter((m) => m.date === day && m.type === type)
          const Icon = icons[type]
          return (
            <div className="mealGroup" key={type}>
              <div className="between">
                <h3 className="row">
                  <Icon size={18} />
                  {type}
                </h3>
                <div className="row">
                  <small>{fmt(nutrition(meals).kcal)} kcal</small>
                  <button
                    className="icon pale"
                    aria-label={'Add ' + type}
                    onClick={() => open({ kind: 'meal', type })}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
              {meals.length ? (
                meals.map((meal) => (
                  <button
                    key={meal.id}
                    className="between listItem"
                    onClick={() => open({ kind: 'meal', meal })}
                  >
                    <div>
                      <b>{meal.name}</b>
                      <small>
                        {fmt(meal.protein)}g protein · {fmt(meal.carbs)}g carbs · {fmt(meal.fat)}g fat
                      </small>
                    </div>
                    <span className="row">
                      {fmt(meal.kcal)} kcal <ChevronRight />
                    </span>
                  </button>
                ))
              ) : (
                <small>No entries yet</small>
              )}
            </div>
          )
        })}
        {!!previous.length && !tracked[0].items.length && (
          <button
            className="outline full"
            onClick={() => {
              update(
                { meals: [...previous.map((m) => ({ ...m, id: uid(), date: day })), ...data.meals] },
                'Meals copied',
              )
            }}
          >
            <History />
            Copy yesterday’s meals
          </button>
        )}
      </section>
    </div>
  )
}

function FoodPicker({
  item,
  pick,
  grams,
  setGrams,
}: {
  item?: FoodRow
  pick: (item?: FoodRow) => void
  grams: string
  setGrams: (value: string) => void
}) {
  const [query, search] = useState('')
  const [index, setIndex] = useState<ReturnType<typeof indexCatalog>>()
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let mounted = true
    setError(false)
    loadFoods()
      .then((rows) => {
        if (mounted) setIndex(indexCatalog(rows))
      })
      .catch(() => {
        if (mounted) setError(true)
      })
    return () => {
      mounted = false
    }
  }, [attempt])
  const matches = index ? lookup(index, query) : []
  const totals = item ? portion(item, +grams) : undefined
  if (error)
    return (
      <div className="stack">
        <small>Couldn’t load the food catalog. Retry or use manual entry.</small>
        <button type="button" className="outline" onClick={() => retry(attempt + 1)}>
          Retry
        </button>
      </div>
    )
  if (item && totals)
    return (
      <>
        <div className="between">
          <b>{item[0]}</b>
          <button type="button" className="link" onClick={() => pick()}>
            Change
          </button>
        </div>
        <label>
          Portion (g)
          <input
            {...numberProps}
            min=".1"
            max={9999}
            value={grams}
            onChange={(e) => setGrams(e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        </label>
        <div className="summary">
          <b>{fmt(totals.kcal)} kcal</b>
          <small>
            {fmt(totals.protein)}g protein · {fmt(totals.carbs)}g carbs · {fmt(totals.fat)}g fat
          </small>
        </div>
      </>
    )
  return (
    <>
      <label className="search">
        <Search />
        <input
          autoFocus
          aria-label="Search USDA foods"
          placeholder="Search foods, e.g. banana"
          value={query}
          onChange={(e) => search(e.target.value)}
          maxLength={100}
        />
      </label>
      <small>
        {index
          ? 'USDA · ' + fmt(index.length) + ' foods · Calories per 100 g'
          : 'Loading local catalog…'}
      </small>
      {query.trim() ? (
        <div className="foodMatches">
          {matches.map((row, i) => (
            <button
              type="button"
              className="between listItem"
              key={i}
              onClick={() => {
                pick(row)
                setGrams('100')
              }}
            >
              <div>
                <b>{row[0]}</b>
                <small>{fmt(row[1])} kcal</small>
              </div>
              <ChevronRight />
            </button>
          ))}
          {!!index && !matches.length && <Empty>No matching foods. Try a shorter search.</Empty>}
        </div>
      ) : (
        <div className="suggestions">
          {['Egg', 'Apple', 'Oats', 'Chicken breast', 'Rice', 'Yogurt'].map((term) => (
            <button type="button" className="outline" key={term} onClick={() => search(term)}>
              {term}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export function MealForm({ meal, type }: { meal?: Meal; type?: Meal['type'] }) {
  const { day, data, update, open, setDay } = useJournal()
  const [picked, setPicked] = useState(meal)
  const [query, search] = useState('')
  const [tab, setTab] = useState('Manual')
  const [item, pick] = useState<FoodRow>()
  const [grams, setGrams] = useState('100')
  const [servings, setCount] = useState('1')
  const count = Number(servings)
  const names = new Set<string>()
  const previous = byDate(data.meals).filter((m) => {
    if (names.has(m.name) || !m.name.toLowerCase().includes(query.toLowerCase())) return false
    names.add(m.name)
    return true
  })
  function save(e: React.FormEvent<HTMLFormElement>) {
    const value = form(e)
    if (tab === 'Recent' || (tab === 'Search' && !item)) return
    const amount = (k: string) => round(+value(k) * count)
    const totals =
      tab === 'Search' && item
        ? portion(item, +grams)
        : {
            name: value('name'),
            kcal: amount('kcal'),
            protein: amount('protein'),
            carbs: amount('carbs'),
            fat: amount('fat'),
          }
    const entry: Meal = {
      id: meal?.id || uid(),
      ...totals,
      type: value('type') as Meal['type'],
      date: value('date'),
    }
    if (!entry.name || Math.max(...[entry.kcal, entry.protein, entry.carbs, entry.fat]) > 99999) return
    update({ meals: replaceById(data.meals, entry) }, meal ? 'Entry updated' : 'Food logged')
    setDay(entry.date)
    open(null)
  }
  return (
    <Modal title={meal ? 'Edit food' : 'Log food'}>
      <form className="stack" onSubmit={save}>
        <div className="duo">
          <label>
            Meal
            <select name="type" defaultValue={meal?.type || type}>
              {mealNames.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input {...dateProps} name="date" defaultValue={meal?.date || day} />
          </label>
        </div>
        <div className="segmented">
          {['Manual', 'Search', 'Recent'].map((name) => (
            <button type="button" key={name} onClick={() => setTab(name)} aria-pressed={tab === name}>
              {name}
            </button>
          ))}
        </div>
        {tab === 'Search' && <FoodPicker item={item} pick={pick} grams={grams} setGrams={setGrams} />}
        {tab === 'Recent' && (
          <>
            <label className="search">
              <Search />
              <input
                autoFocus
                placeholder="Search past entries"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div className="foodMatches">
              {previous.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  className="between listItem"
                  onClick={() => {
                    setPicked(m)
                    setCount('1')
                    setTab('Manual')
                  }}
                >
                  <div>
                    <b>{m.name}</b>
                    <small>{fmt(m.kcal)} kcal</small>
                  </div>
                  <CirclePlus />
                </button>
              ))}
              {!previous.length && <Empty>No matching entries</Empty>}
            </div>
          </>
        )}
        <fieldset
          key={picked?.id}
          className="stack manualEntry"
          hidden={tab !== 'Manual'}
          disabled={tab !== 'Manual'}
        >
          <label>
            Food or dish
            <input
              name="name"
              required
              pattern=".*\S.*"
              maxLength={80}
              placeholder="e.g. Spinach omelette"
              defaultValue={picked?.name}
            />
          </label>
          <div className="duo">
            <label>
              Servings
              <input
                {...numberProps}
                min=".1"
                max={100}
                value={servings}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <label>
              kcal per serving
              <input
                {...numberProps}
                max={Math.floor(99999 / Math.max(count, 1))}
                name="kcal"
                defaultValue={picked?.kcal}
              />
            </label>
          </div>
          <div className="trio">
            {macros.map((m) => (
              <label key={m}>
                {m[0].toUpperCase() + m.slice(1)} (g)
                <input
                  {...numberProps}
                  max={Math.floor(99999 / Math.max(count, 1))}
                  name={m}
                  defaultValue={picked?.[m] || 0}
                />
              </label>
            ))}
          </div>
          <small>
            Enter macros per serving. The diary saves the combined totals as a single entry.
          </small>
        </fieldset>
        {(tab === 'Manual' || (tab === 'Search' && item)) && (
          <button className="primary full">
            <Check />
            {meal ? 'Save changes' : 'Log food'}
          </button>
        )}
        {meal && (
          <button
            className="danger"
            type="button"
            onClick={() =>
              open({
                kind: 'confirm',
                message: 'Remove ' + meal.name + ' from the diary?',
                label: 'Delete entry',
                confirm: () =>
                  update({ meals: data.meals.filter((m) => m.id !== meal.id) }, 'Food deleted'),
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
