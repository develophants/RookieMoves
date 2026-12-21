/**
 * The database. It is opened on first use, so pages that never touch it work
 * without one.
 *
 * DATABASE_URL is Neon's pooled connection string, which Vercel's Neon
 * integration sets: production uses the main branch and each preview gets a
 * branch of its own. Without it, local development uses an in-memory database
 * that is empty each time the dev server starts. Anywhere else, a missing
 * DATABASE_URL is an error.
 */
import { dev } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';
import type { Database } from './types.ts';

let opening: Promise<Database> | undefined;

function connect(url: string): Database {
	const pool = new pg.Pool({
		connectionString: url,
		// A function instance serves few requests at once.
		max: 5,
		idleTimeoutMillis: 10_000,
		// Fail a request rather than hang it while the database wakes up.
		connectionTimeoutMillis: 10_000
	});
	// An idle connection dropped by the pooler is reported here. Without a
	// listener Node would treat it as uncaught and stop the instance.
	pool.on('error', (error) => console.error('Idle database connection failed:', error.message));
	return drizzle(pool, { schema, casing: 'snake_case' });
}

async function open(): Promise<Database> {
	if (DATABASE_URL) return connect(DATABASE_URL);
	if (dev) {
		const { createMemoryDatabase } = await import('./memory.ts');
		return (await createMemoryDatabase()).db;
	}
	throw new Error('DATABASE_URL is not set.');
}

export function db(): Promise<Database> {
	opening ??= open().catch((error: unknown) => {
		opening = undefined;
		throw error;
	});
	return opening;
}

export type { Database };
