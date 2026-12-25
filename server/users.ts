import { chmodSync, rmSync, writeFileSync } from 'node:fs'
import { DEFAULT_CURRENCIES } from '../shared/currency'
import { dirname, join } from 'node:path'
import { code, file, get, hashPass, run, setting, token, tx } from './db'
import { newBook, newProfile, uid } from '../shared/logic'

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export function createUser(email: string, name: string, pass: string, o: { lang?: string; tz?: string; role?: string } = {}) {
  const id = uid(), book = uid(), pr = { ...newProfile(o.lang, o.tz), book }, h = hashPass(pass)
  tx(() => {
    run('INSERT INTO users (id,email,name,pass,code,profile,role) VALUES (?,?,?,?,?,?,?)', id, email, name, h, code(), JSON.stringify(pr), o.role ?? '')
    run('INSERT INTO books (id,name,data) VALUES (?,?,?)', book, name, JSON.stringify(newBook(setting('currencies', DEFAULT_CURRENCIES).def)))
    run('INSERT INTO members (book,user) VALUES (?,?)', book, id)
  })
  return id
}

const note = file === ':memory:' ? '' : join(dirname(file), 'superadmin.txt')
/** Makes sure someone can open the dashboard. A generated password goes to a private file beside the database, never to the log. */
export function ensureSuper() {
  if (get("SELECT 1 FROM users WHERE role='super'")) return
  const wanted = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase(), old = wanted && get('SELECT id FROM users WHERE email=?', wanted)
  if (old) { run("UPDATE users SET role='super', blocked=0 WHERE id=?", old.id); console.log('Superadmin: the account in SUPERADMIN_EMAIL.'); return }
  const given = process.env.SUPERADMIN_PASSWORD
  if (given && given.length < 12) throw new Error('SUPERADMIN_PASSWORD needs at least 12 characters.')
  // Without SUPERADMIN_EMAIL, never promote an account that merely happens to use the default address.
  const email = wanted || (get('SELECT 1 FROM users WHERE email=?', 'admin@purl.local') ? `admin-${code(5).toLowerCase()}@purl.local` : 'admin@purl.local'), pass = given || token().slice(0, 20)
  createUser(email, 'Superadmin', pass, { role: 'super' })
  if (given || !note) return console.log(`Superadmin created: ${email}`)
  writeFileSync(note, `Email: ${email}\nPassword: ${pass}\n\nChange the password in Settings. This file then deletes itself.\n`, { mode: 0o600 }); chmodSync(note, 0o600)
  console.log(`Superadmin created. Its login is in ${note}`)
}
/** Once a superadmin has their own password, the generated one is no longer needed. */
export const forgetNote = () => { if (note) rmSync(note, { force: true }) }
