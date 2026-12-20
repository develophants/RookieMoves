import { defineConfig } from '@playwright/test';

// Tests run against the dev server. A local production build needs permission
// to create symlinks on Windows (see the README), and the dev server does not.
export default defineConfig({
	webServer: { command: 'npm run dev -- --port 4173 --strictPort', port: 4173 },
	use: { baseURL: 'http://localhost:4173' },
	testMatch: '**/*.e2e.{ts,js}'
});
