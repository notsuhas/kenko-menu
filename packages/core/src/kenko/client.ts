import {z} from 'zod'
import {nutritionFields} from './nutrition.ts'
import {isPaused} from './regular.ts'

const database = 'https://firestore.googleapis.com/v1/projects/kenko-backend-13mo0r/databases/(default)/documents'
const value = z.union([
  z.object({stringValue: z.string()}).transform(v => v.stringValue),
  z.object({integerValue: z.string().regex(/^-?\d+$/)}).transform(v => Number(v.integerValue)),
])
const fields = z.record(z.string(), value)
const account = z.object({idToken: z.string().min(1), localId: z.string().min(1)})
const stringField = z.object({stringValue: z.string()}).transform(v => v.stringValue)
const menuRow = nutritionFields.extend({
  day: stringField, mealType: stringField, dishName: stringField.pipe(z.string().trim().min(1)), image: stringField.optional(),
})

export type IMenuRow = z.infer<typeof menuRow>
export type IPreferences = z.infer<typeof fields>

async function request(url: string, options: RequestInit, action: string) {
  const response = await fetch(url, {...options, signal: AbortSignal.timeout(25_000), redirect: 'manual'})
  if (!response.ok) throw new Error(action + ' failed (HTTP ' + response.status + ')')

  return response.json()
}

export interface IKenkoConfig {
  KENKO_EMAIL?: string
  KENKO_PASSWORD?: string
  FIREBASE_API_KEY?: string
}

export async function loadPlan(week: number, preferenceKeys: string[], config: IKenkoConfig) {
  const {KENKO_EMAIL: email, KENKO_PASSWORD: password, FIREBASE_API_KEY: key} = config
  if (!email || !password || !key) throw new Error('Missing Kenko sign-in configuration')
  const url = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(key)
  const auth = account.parse(await request(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email, password, returnSecureToken: true}),
  }, 'Kenko sign-in'))

  const headers = {Authorization: 'Bearer ' + auth.idToken, 'Content-Type': 'application/json'}
  const mask = new URLSearchParams(preferenceKeys.map(k => ['mask.fieldPaths', k]))
  const person = await request(database + '/users/' + encodeURIComponent(auth.localId) + '?' + mask, {headers}, 'Meal preferences')
  const {status} = z.object({fields: z.object({status: value})}).parse(person).fields
  if (isPaused(status)) return {prefs: {status}, rows: []}
  const prefs = z.object({fields}).parse(person).fields

  const result = await request(database + ':runQuery', {
    method: 'POST', headers,
    body: JSON.stringify({structuredQuery: {
      from: [{collectionId: 'menu'}],
      select: {fields: Object.keys(menuRow.shape).map(fieldPath => ({fieldPath}))},
      where: {fieldFilter: {field: {fieldPath: 'weekNumber'}, op: 'EQUAL', value: {integerValue: String(week)}}},
    }}),
  }, 'Regular menu')
  const rows = z.array(z.object({document: z.object({fields: menuRow}).optional()})).parse(result)
  return {
    prefs,
    rows: rows.flatMap(row => row.document ? [row.document.fields] : []),
  }
}
