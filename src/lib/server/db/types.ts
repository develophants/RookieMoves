import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema.ts';

/**
 * Any Drizzle Postgres database with this schema: Neon in production and
 * previews, or an in-memory Postgres in tests and local development.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
