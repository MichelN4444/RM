-- ============================================================================
-- CORRECCIÓN DE ZONA HORARIA (MÉXICO UTC-6 vs SERVIDOR SUPABASE UTC)
-- Soluciona el bloqueo RLS después de las 6:00 PM hora de México al subir
-- la "Canción de Hoy" y sincroniza la medianoche exacta del Adviento.
-- ============================================================================

-- 1. Ajustar política de inserción de Canción del Día a hora de México
DROP POLICY IF EXISTS "daily_songs_insert_max_7_days" ON public.daily_songs;

CREATE POLICY "daily_songs_insert_max_7_days"
    ON public.daily_songs FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND created_by = auth.uid()
        AND song_date >= ((NOW() AT TIME ZONE 'America/Mexico_City')::DATE - INTERVAL '1 day')::DATE
        AND song_date <= ((NOW() AT TIME ZONE 'America/Mexico_City')::DATE + INTERVAL '8 days')::DATE
    );

-- 2. Sincronizar también la medianoche del Calendario de Adviento con hora de México
CREATE OR REPLACE FUNCTION public.can_access_advent_day(
    target_calendar_id UUID,
    target_unlock_date DATE
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.advent_calendars ac
        WHERE ac.id = target_calendar_id
          AND public.is_relationship_member(ac.relationship_id)
          AND (
              ac.created_by = auth.uid()
              OR ac.strict_date_lock = FALSE
              OR (NOW() AT TIME ZONE 'America/Mexico_City')::DATE >= target_unlock_date
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.get_advent_doors_overview(p_calendar_id UUID)
RETURNS TABLE (
    day_id UUID,
    day_number INT,
    unlock_date DATE,
    is_ready BOOLEAN,
    is_unlocked BOOLEAN,
    opened_at TIMESTAMPTZ,
    attachments_count INT
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
    v_cal RECORD;
BEGIN
    SELECT * INTO v_cal
    FROM public.advent_calendars
    WHERE id = p_calendar_id;

    IF NOT FOUND OR NOT public.is_relationship_member(v_cal.relationship_id) THEN
        RAISE EXCEPTION 'No tienes acceso a este calendario de adviento.';
    END IF;

    RETURN QUERY
    SELECT
        ad.id AS day_id,
        ad.day_number,
        ad.unlock_date,
        ad.is_ready,
        (
            v_cal.created_by = auth.uid()
            OR v_cal.strict_date_lock = FALSE
            OR (NOW() AT TIME ZONE 'America/Mexico_City')::DATE >= ad.unlock_date
        ) AS is_unlocked,
        ad.opened_at,
        (
            SELECT COUNT(*)::INT
            FROM public.advent_attachments aa
            WHERE aa.day_id = ad.id
        ) AS attachments_count
    FROM public.advent_days ad
    WHERE ad.calendar_id = p_calendar_id
    ORDER BY ad.day_number ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.open_advent_day_surprise(p_day_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_day RECORD;
    v_cal RECORD;
BEGIN
    SELECT * INTO v_day FROM public.advent_days WHERE id = p_day_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Día no encontrado.';
    END IF;

    SELECT * INTO v_cal FROM public.advent_calendars WHERE id = v_day.calendar_id;
    IF NOT public.is_relationship_member(v_cal.relationship_id) THEN
        RAISE EXCEPTION 'Acceso denegado.';
    END IF;

    IF v_cal.created_by <> auth.uid()
       AND v_cal.strict_date_lock = TRUE
       AND (NOW() AT TIME ZONE 'America/Mexico_City')::DATE < v_day.unlock_date THEN
        RAISE EXCEPTION 'Este día aún está bloqueado hasta el %.', v_day.unlock_date;
    END IF;

    IF v_cal.created_by <> auth.uid() AND v_day.opened_at IS NULL THEN
        UPDATE public.advent_days
        SET opened_at = NOW(),
            opened_by = auth.uid()
        WHERE id = p_day_id;
    END IF;

    RETURN jsonb_build_object(
        'ok', TRUE,
        'day_number', v_day.day_number,
        'opened_at', COALESCE(v_day.opened_at, NOW())
    );
END;
$$;
