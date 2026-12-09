import pg from 'pg';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let initialized;
async function initialize() {
  if (!initialized) initialized = (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(18273645)');
      await client.query(`
        CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, phone TEXT DEFAULT '', title TEXT DEFAULT '', education TEXT DEFAULT '', experience TEXT DEFAULT '', skills TEXT DEFAULT '', about TEXT DEFAULT '', resume_name TEXT DEFAULT '', resume_data TEXT DEFAULT '', profile_extra TEXT DEFAULT '{}');
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id));
        CREATE TABLE IF NOT EXISTS applications(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), job_id INTEGER NOT NULL, status TEXT DEFAULT 'در انتظار بررسی', created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP, job_title TEXT DEFAULT '', UNIQUE(user_id, job_id));
        CREATE TABLE IF NOT EXISTS sharepoint_jobs(id INTEGER PRIMARY KEY, data TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS sharepoint_sync(key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS holland_assessments(user_id INTEGER PRIMARY KEY REFERENCES users(id), answers TEXT NOT NULL, result TEXT NOT NULL, completed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
        ALTER TABLE applications ADD COLUMN IF NOT EXISTS job_level TEXT DEFAULT '';
        CREATE TABLE IF NOT EXISTS application_assessments(application_id INTEGER NOT NULL REFERENCES applications(id), assessment_type TEXT NOT NULL, answers TEXT NOT NULL, result TEXT NOT NULL, completed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, sync_status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, next_attempt BIGINT NOT NULL DEFAULT 0, locked_until BIGINT NOT NULL DEFAULT 0, PRIMARY KEY(application_id, assessment_type));
        ALTER TABLE application_assessments ADD COLUMN IF NOT EXISTS sharepoint_exam_id INTEGER;
        CREATE TABLE IF NOT EXISTS sharepoint_profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id), profile_id INTEGER NOT NULL UNIQUE);
        CREATE TABLE IF NOT EXISTS sharepoint_profile_creation(user_id INTEGER PRIMARY KEY REFERENCES users(id));
        CREATE TABLE IF NOT EXISTS sharepoint_outbox(application_id INTEGER PRIMARY KEY REFERENCES applications(id), user_id INTEGER NOT NULL REFERENCES users(id), payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, next_attempt BIGINT NOT NULL DEFAULT 0, locked_until BIGINT NOT NULL DEFAULT 0, last_error TEXT NOT NULL DEFAULT '');
      `);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  })().catch(error => { initialized = undefined; throw error; });
  return initialized;
}

function adapter(client) {
  return {
    prepare(sql) {
      let index = 0;
      const query = sql.replace(/\?/g, () => '$' + ++index);
      const execute = async args => { await initialize(); return (client || pool).query(query, args); };
      return {
        async get(...args) { return (await execute(args)).rows[0]; },
        async all(...args) { return (await execute(args)).rows; },
        async run(...args) { const result = await execute(args); return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id }; },
      };
    },
    async transaction(callback) {
      await initialize();
      const connection = await pool.connect();
      try {
        await connection.query('BEGIN');
        const result = await callback(adapter(connection), connection);
        await connection.query('COMMIT');
        return result;
      } catch (error) { await connection.query('ROLLBACK'); throw error; }
      finally { connection.release(); }
    },
  };
}

export const db = adapter();
export function hash(password, salt = randomBytes(16).toString('hex')) { return salt + ':' + scryptSync(password, salt, 64).toString('hex'); }
export function verify(password, stored) { const [salt, key] = stored.split(':'); const actual = scryptSync(password, salt, 64); return timingSafeEqual(actual, Buffer.from(key, 'hex')); }
export async function currentUser() { const token = (await cookies()).get('session')?.value; if (!token) return null; return await db.prepare('SELECT users.* FROM users JOIN sessions ON sessions.user_id=users.id WHERE sessions.token=?').get(token) || null; }
export const cookiePath = process.env.NEXT_PUBLIC_BASE_PATH || '/';
export const secureCookies = () => process.env.SECURE_COOKIES === 'false' ? false : process.env.SECURE_COOKIES === 'true' || process.env.NODE_ENV === 'production';
export async function startSession(id) { const token = randomBytes(32).toString('hex'); await db.prepare('INSERT INTO sessions VALUES (?,?)').run(token, id); (await cookies()).set('session', token, { httpOnly: true, sameSite: 'lax', secure: secureCookies(), path: cookiePath, maxAge: 60*60*24*7 }); }
export function safeUser(user) { if (!user) return null; const { password, resume_data, ...safe } = user; return safe; }
