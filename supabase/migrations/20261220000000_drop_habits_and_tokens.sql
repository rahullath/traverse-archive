-- traverse is not a habit or productivity tracker, and it has no tokens.
-- Nothing in the app reads or writes these any more (habits UI, habits API,
-- Loop import, daily context and all token code were removed in code first).
--
-- IRREVERSIBLE: this deletes all habit history and token rows. If you want a
-- copy of your own habit data, export it before applying this migration.

-- 1. Signup must not touch token tables. The old function already swallowed
--    errors, but keep it clean: it becomes a no-op with the same signature so
--    the signup trigger that calls it keeps compiling.
CREATE OR REPLACE FUNCTION public.initialize_user_wallet_and_tokens(user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NULL;
END;
$$;

-- 2. Habit views first (they depend on the tables), then tables.
DROP MATERIALIZED VIEW IF EXISTS public.habit_daily_summary CASCADE;
DROP MATERIALIZED VIEW IF EXISTS public.habit_weekly_stats CASCADE;

DROP TABLE IF EXISTS public.habit_correlations CASCADE;
DROP TABLE IF EXISTS public.habit_insights CASCADE;
DROP TABLE IF EXISTS public.habit_nlp_logs CASCADE;
DROP TABLE IF EXISTS public.habit_query_performance CASCADE;
DROP TABLE IF EXISTS public.habit_templates CASCADE;
DROP TABLE IF EXISTS public.habit_entries CASCADE;
DROP TABLE IF EXISTS public.habits CASCADE;

-- 3. Tokens.
DROP TABLE IF EXISTS public.token_transactions CASCADE;
DROP TABLE IF EXISTS public.user_tokens CASCADE;
