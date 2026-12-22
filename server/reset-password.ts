import { get, hashPass, run } from './db'
// npm run reset-password -- someone@example.com newpassword
const [email, pass] = process.argv.slice(2), u = email && get('SELECT id FROM users WHERE email=?', email.toLowerCase())
if (!u || !pass || pass.length < 8) { console.error(u ? 'Give a new password of at least 8 characters.' : 'No account with that email.'); process.exit(1) }
run('UPDATE users SET pass=? WHERE id=?', hashPass(pass), u.id); run('DELETE FROM sessions WHERE user=?', u.id)
console.log('Password changed. Every device is logged out.')
