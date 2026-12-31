# Type the Supabase client and narrow set rows instead of casting (2026-12-31)

The Supabase client is typed with a hand-maintained `Database` type from `lib/database.types.ts` rather than a generated one, since the generator needs a live database connection the project does not keep; row mappers narrow the database row instead of asserting it (#57).
