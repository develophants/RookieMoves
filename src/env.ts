import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

/**
 * Environment variables the app reads. All are server-only, and all are
 * optional, so a build and CI work with none set. See .env.example.
 */
export const variables = defineEnvVars({
	DATABASE_URL: {
		description:
			"Neon's pooled connection string. Without it, development uses an in-memory database.",
		schema: optional
	},
	GOOGLE_CLIENT_ID: {
		description: 'OAuth client id for Google sign-in.',
		schema: optional
	},
	GOOGLE_CLIENT_SECRET: {
		description: 'OAuth client secret for Google sign-in.',
		schema: optional
	},
	VERCEL_ENV: {
		description: "Set by Vercel: 'production', 'preview' or 'development'.",
		schema: optional
	}
});
