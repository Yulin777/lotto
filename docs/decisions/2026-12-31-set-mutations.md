# Make pin and delete optimistic mutations with rollback (2026-12-31)

Set writes to Supabase moved into `setRepository.ts` with typed results; the store keeps local state and tombstones only (#103).
