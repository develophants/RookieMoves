import { sql } from 'drizzle-orm';
import {
	index,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

/**
 * Only what sign-in and progress need. A learner is a Google account: its id,
 * email and name, plus a username if they choose one, and nothing else.
 */
export const users = pgTable(
	'users',
	{
		id: uuid().primaryKey().defaultRandom(),
		/** Google's stable account id. Made-up test accounts start with "test:". */
		googleSub: text().notNull().unique(),
		email: text().notNull(),
		name: text(),
		/** Chosen by the learner, and shown in place of their Google name. Unique, ignoring case. */
		username: text(),
		createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('users_username_unique').on(sql`lower(${t.username})`)]
);

/**
 * One row per signed-in browser. The cookie holds a random token and this holds
 * only its hash, so a copy of the table cannot be turned back into cookies.
 */
export const sessions = pgTable(
	'sessions',
	{
		id: uuid().primaryKey().defaultRandom(),
		tokenHash: text().notNull().unique(),
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: timestamp({ withTimezone: true }).notNull(),
		lastSeenAt: timestamp({ withTimezone: true }).notNull(),
		expiresAt: timestamp({ withTimezone: true }).notNull()
	},
	(t) => [index().on(t.userId)]
);

/**
 * The progress log: one row per event (see src/lib/progress/log.ts). The id is
 * made in the browser, so the same event sent twice is stored once.
 */
export const events = pgTable(
	'events',
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		id: text().notNull(),
		kind: text().notNull(),
		at: timestamp({ withTimezone: true }).notNull(),
		opening: text(),
		line: text(),
		/** The rest of the event, by kind: level and results, quiz counts, or imported progress. */
		data: jsonb().notNull(),
		receivedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.userId, t.id] }), index().on(t.userId, t.at)]
);
