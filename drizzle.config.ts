import { defineConfig } from 'drizzle-kit';

// `npm run db:generate` writes a migration from the schema and needs no
// database. Migrations are applied by scripts/migrate.mjs at build time.
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	casing: 'snake_case',
	strict: true,
	verbose: true
});
