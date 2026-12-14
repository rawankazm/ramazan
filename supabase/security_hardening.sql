-- The previous anonymous-access migration has been retired.
-- Follow README.md and run roles.sql with a confirmed administrator email instead.
do $$ begin raise exception 'Use roles.sql to install authenticated access'; end $$;
