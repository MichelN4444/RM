-- ============================================================================
-- NUESTRA HISTORIA - MÓDULO CALENDARIO DE ADVIENTO (ESTILO NOELLI)
-- Soporte multimedia completo: Fotos, Videos, Audios, Música (Spotify / iMusic),
-- Cartas selladas, Documentos (PDF/Docs) y Regalos/Vales.
-- Seguridad Crítica: Bloqueo estricto por fecha (RLS) para el receptor.
-- ============================================================================

-- 1. TABLA DE CALENDARIOS DE ADVIENTO POR PAREJA
CREATE TABLE IF NOT EXISTS public.advent_calendars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    title TEXT NOT NULL DEFAULT '24 Días para Ti',
    subtitle TEXT DEFAULT 'Una sorpresa diaria pensada solo para nosotros',
    start_date DATE NOT NULL DEFAULT make_date(EXTRACT(YEAR FROM CURRENT_DATE)::INT, 12, 1),
    total_days INT NOT NULL DEFAULT 24 CHECK (total_days BETWEEN 1 AND 31),
    strict_date_lock BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_advent_calendars_rel
    ON public.advent_calendars(relationship_id, is_active);

-- 2. TABLA DE DÍAS / PUERTAS DEL CALENDARIO
CREATE TABLE IF NOT EXISTS public.advent_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calendar_id UUID NOT NULL REFERENCES public.advent_calendars(id) ON DELETE CASCADE,
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    day_number INT NOT NULL CHECK (day_number BETWEEN 1 AND 31),
    unlock_date DATE NOT NULL,
    title TEXT,
    message TEXT,
    is_ready BOOLEAN NOT NULL DEFAULT FALSE,
    opened_at TIMESTAMPTZ,
    opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (calendar_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_advent_days_calendar
    ON public.advent_days(calendar_id, day_number ASC);

-- 3. TABLA DE ADJUNTOS MULTIMEDIA POR DÍA
-- Soporta: photo, video, audio, music (Spotify/Apple Music), letter, doc, gift
CREATE TABLE IF NOT EXISTS public.advent_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    day_id UUID NOT NULL REFERENCES public.advent_days(id) ON DELETE CASCADE,
    calendar_id UUID NOT NULL REFERENCES public.advent_calendars(id) ON DELETE CASCADE,
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (
        type IN ('photo', 'video', 'audio', 'music', 'letter', 'doc', 'gift')
    ),
    title TEXT,
    content_text TEXT,
    media_url TEXT,
    external_url TEXT,
    music_provider TEXT CHECK (
        music_provider IS NULL OR music_provider IN ('spotify', 'apple_music', 'other')
    ),
    file_name TEXT,
    file_size_bytes BIGINT,
    mime_type TEXT,
    duration_seconds INT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_advent_attachments_day
    ON public.advent_attachments(day_id, sort_order ASC);

-- Triggers updated_at
DROP TRIGGER IF EXISTS set_advent_calendars_updated_at ON public.advent_calendars;
CREATE TRIGGER set_advent_calendars_updated_at
    BEFORE UPDATE ON public.advent_calendars
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_advent_days_updated_at ON public.advent_days;
CREATE TRIGGER set_advent_days_updated_at
    BEFORE UPDATE ON public.advent_days
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 4. FUNCIONES SECURITY DEFINER PARA BLOQUEO ESTRICTO DE DÍAS FUTUROS
-- ============================================================================

-- Verifica si el usuario actual es el autor/creador de ese calendario de adviento
CREATE OR REPLACE FUNCTION public.is_advent_calendar_creator(target_calendar_id UUID)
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
          AND ac.created_by = auth.uid()
    );
$$;

-- Evalúa si el usuario actual tiene permiso para leer el contenido secreto de un día:
-- 1) Si es el creador, puede editar y ver los 24 días en cualquier momento.
-- 2) Si es la otra persona (pareja receptora), SOLO puede leer si CURRENT_DATE >= unlock_date
--    (o si strict_date_lock fue desactivado explícitamente por el creador).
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
              OR CURRENT_DATE >= target_unlock_date
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.can_access_advent_day_by_id(target_day_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.advent_days ad
        WHERE ad.id = target_day_id
          AND public.can_access_advent_day(ad.calendar_id, ad.unlock_date)
    );
$$;

-- ============================================================================
-- 5. POLÍTICAS ROW LEVEL SECURITY (RLS) - CERO SPOILERS PARA DÍAS FUTUROS
-- ============================================================================

ALTER TABLE public.advent_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advent_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advent_attachments ENABLE ROW LEVEL SECURITY;

-- 5.1 Políticas para ADVENT_CALENDARS
CREATE POLICY "advent_calendars_select_member"
    ON public.advent_calendars FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

CREATE POLICY "advent_calendars_insert_creator"
    ON public.advent_calendars FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND created_by = auth.uid()
    );

CREATE POLICY "advent_calendars_update_creator"
    ON public.advent_calendars FOR UPDATE
    TO authenticated
    USING (created_by = auth.uid())
    WITH CHECK (created_by = auth.uid());

CREATE POLICY "advent_calendars_delete_creator"
    ON public.advent_calendars FOR DELETE
    TO authenticated
    USING (created_by = auth.uid());

-- 5.2 Políticas para ADVENT_DAYS (Bloquea SELECT de días futuros al receptor)
CREATE POLICY "advent_days_select_unlocked_or_creator"
    ON public.advent_days FOR SELECT
    TO authenticated
    USING (
        public.is_relationship_member(relationship_id)
        AND public.can_access_advent_day(calendar_id, unlock_date)
    );

CREATE POLICY "advent_days_insert_creator"
    ON public.advent_days FOR INSERT
    TO authenticated
    WITH CHECK (public.is_advent_calendar_creator(calendar_id));

CREATE POLICY "advent_days_update_creator"
    ON public.advent_days FOR UPDATE
    TO authenticated
    USING (public.is_advent_calendar_creator(calendar_id))
    WITH CHECK (public.is_advent_calendar_creator(calendar_id));

CREATE POLICY "advent_days_delete_creator"
    ON public.advent_days FOR DELETE
    TO authenticated
    USING (public.is_advent_calendar_creator(calendar_id));

-- 5.3 Políticas para ADVENT_ATTACHMENTS (Bloquea audios, videos, cartas, links futuros)
CREATE POLICY "advent_attachments_select_unlocked_or_creator"
    ON public.advent_attachments FOR SELECT
    TO authenticated
    USING (
        public.is_relationship_member(relationship_id)
        AND public.can_access_advent_day_by_id(day_id)
    );

CREATE POLICY "advent_attachments_insert_creator"
    ON public.advent_attachments FOR INSERT
    TO authenticated
    WITH CHECK (public.is_advent_calendar_creator(calendar_id));

CREATE POLICY "advent_attachments_update_creator"
    ON public.advent_attachments FOR UPDATE
    TO authenticated
    USING (public.is_advent_calendar_creator(calendar_id))
    WITH CHECK (public.is_advent_calendar_creator(calendar_id));

CREATE POLICY "advent_attachments_delete_creator"
    ON public.advent_attachments FOR DELETE
    TO authenticated
    USING (public.is_advent_calendar_creator(calendar_id));

-- ============================================================================
-- 6. RPCs SEGUROS PARA PUERTAS BLOQUEADAS Y APERTURA DE SORPRESAS
-- ============================================================================

-- Devuelve el estado visual de las 24 puertas (sin filtrar mensajes ni adjuntos de días bloqueados)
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
            OR CURRENT_DATE >= ad.unlock_date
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

-- Registra cuando la pareja abre por primera vez un día ya desbloqueado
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
       AND CURRENT_DATE < v_day.unlock_date THEN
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

-- ============================================================================
-- 7. AMPLIACIÓN DE SUPABASE STORAGE PARA AUDIOS, VIDEOS, FOTOS Y DOCS
-- ============================================================================

UPDATE storage.buckets
SET file_size_limit = 50000000, -- ~47.6 MB (Compatible 100% con Supabase Plan Gratuito)
    allowed_mime_types = ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/heic',
        'image/heif',
        'video/mp4',
        'video/quicktime',
        'video/webm',
        'audio/mpeg',
        'audio/mp4',
        'audio/x-m4a',
        'audio/wav',
        'audio/webm',
        'audio/ogg',
        'audio/aac',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
    ]
WHERE id = 'couple-media';

DROP POLICY IF EXISTS "couple_media_update_member" ON storage.objects;
CREATE POLICY "couple_media_update_member"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'couple-media'
        AND public.is_relationship_member((storage.foldername(name))[1]::uuid)
    )
    WITH CHECK (
        bucket_id = 'couple-media'
        AND public.is_relationship_member((storage.foldername(name))[1]::uuid)
    );
