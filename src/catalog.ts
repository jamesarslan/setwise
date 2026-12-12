import { round } from './model'

// USDA values per 100 g, in the same order used by foods.json.
export type FoodRow = [name: string, kcal: number, protein: number, carbs: number, fat: number]
let foods: Promise<FoodRow[]> | undefined
export function loadFoods() {
  if (!foods)
    foods = fetch('./foods.json')
      .then(async (response) => {
        if (!response.ok) throw new Error('Catalog unavailable')
        const rows: unknown = await response.json()
        if (
          !Array.isArray(rows) ||
          !rows.every(
            (r) =>
              Array.isArray(r) &&
              r.length === 5 &&
              typeof r[0] === 'string' &&
              r.slice(1).every((n) => Number.isFinite(n) && n >= 0),
          )
        )
          throw new Error('Invalid food catalog')
        return rows as FoodRow[]
      })
      .catch((error) => {
        foods = undefined
        throw error
      })
  return foods
}

const normalize = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim()
export function indexCatalog(rows: FoodRow[]) {
  return rows.map((row) => ({ row, key: normalize(row[0]) }))
}
export function lookup(index: ReturnType<typeof indexCatalog>, query: string) {
  const words = normalize(query).split(' ')
  if (!words[0]) return []
  const hits = index.filter(({ key }) => words.every((word) => key.includes(word)))
  // Prefer words at the beginning of a name, then shorter descriptions.
  hits.sort((a, b) => a.key.indexOf(words[0]) - b.key.indexOf(words[0]) || a.key.length - b.key.length)
  return hits.slice(0, 40).map((hit) => hit.row)
}
export function portion([title, kcal, protein, carbs, fat]: FoodRow, grams: number) {
  const suffix = ' (' + grams + ' g)'
  const name =
    title.length + suffix.length <= 80
      ? title + suffix
      : title.slice(0, 79 - suffix.length).trimEnd() + '…' + suffix
  const scale = (value: number) => round((value * grams) / 100)
  return { name, kcal: scale(kcal), protein: scale(protein), carbs: scale(carbs), fat: scale(fat) }
}
