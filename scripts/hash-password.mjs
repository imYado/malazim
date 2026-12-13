// Make a password hash for VITE_ADMIN_PASSWORD_HASH (same format as src/accounts.js).
// Usage: node scripts/hash-password.mjs 'the password'
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const pw = process.argv[2];
if (!pw) { console.error("Usage: node scripts/hash-password.mjs 'the password'"); process.exit(1); }
const iter = 100000; const salt = randomBytes(16);
console.log(`pbkdf2:${iter}:${salt.toString('base64')}:${pbkdf2Sync(pw, salt, iter, 32, 'sha256').toString('base64')}`);
