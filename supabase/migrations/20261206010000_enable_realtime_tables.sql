-- ============================================================================
-- Habilitar Supabase Realtime (postgres_changes) en todas las tablas en vivo
-- ============================================================================

DO $$
DECLARE
    tbl TEXT;
    tables_to_enable TEXT[] := ARRAY[
        'profiles',
        'relationships',
        'memories',
        'dates_met',
        'entry_comments',
        'daily_songs',
        'weekly_checkins',
        'weekly_topic_votes',
        'advent_calendars',
        'advent_days'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables_to_enable
    LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
        EXCEPTION
            WHEN duplicate_object THEN NULL;
            WHEN undefined_table THEN NULL;
        END;
    END LOOP;
END $$;
