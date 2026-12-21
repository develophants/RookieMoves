// Applies pending database migrations. Runs before every build (see package.json).
//
// On Vercel each environment has its own database: production, and one Neon
// branch per preview. Migrating at build time keeps each in step with the code
// being deployed. Where no database is set (CI, or a local build) there is
// nothing to migrate, except in production, where that is an error.
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

// Migrations want a direct connection, not the pooler.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const environment = process.env.VERCEL_ENV ?? 'local';

if (!url) {
	if (environment === 'production') {
		console.error('migrate: no DATABASE_URL in production. Refusing to build without a database.');
		process.exit(1);
	}
	console.log(`migrate: no database set (${environment}), so nothing to migrate.`);
	process.exit(0);
}

const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 20_000 });
try {
	await client.connect();
	await migrate(drizzle(client), { migrationsFolder: './drizzle' });
	console.log(`migrate: the database is up to date (${environment}).`);
} catch (error) {
	console.error(
		`migrate: failed (${environment}):`,
		error instanceof Error ? error.message : error
	);
	process.exitCode = 1;
} finally {
	await client.end().catch(() => {});
}
