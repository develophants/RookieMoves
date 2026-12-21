/**
 * An in-memory Postgres with the real migrations applied. Tests use it, and so
 * does local development when DATABASE_URL is not set. It needs no network and
 * no credentials, and it is gone when the process ends.
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema.ts';
import type { Database } from './types.ts';

export async function createMemoryDatabase(): Promise<{
	db: Database;
	close: () => Promise<void>;
}> {
	const client = new PGlite();
	const db = drizzle(client, { schema, casing: 'snake_case' });
	await migrate(db, { migrationsFolder: './drizzle' });
	return { db, close: () => client.close() };
}
