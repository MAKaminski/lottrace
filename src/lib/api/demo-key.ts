// A public, read-only API key for the demo org (sample data, no customer data).
// The demo org is read-only for every caller (guard.ts blocks writes when isDemo), so publishing it is safe.
// Seeded by scripts/seed.ts; only its hash is stored, like every other key.
export const DEMO_API_KEY = 'lt_demo_readonly_sample_data_2026';
