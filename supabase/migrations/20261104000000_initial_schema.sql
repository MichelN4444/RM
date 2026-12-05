-- ============================================================================
-- NUESTRA HISTORIA (PWA) - ESQUEMA RELACIONAL MULTI-TENANT & RLS
-- Motor: PostgreSQL 15+ (Supabase)
-- Arquitectura: Aislamiento estricto por pareja (relationship_id)
-- ============================================================================

-- 1. EXTENSIONES NECESARIAS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 2. TABLAS PRINCIPALES
-- ============================================================================

-- 2.1 PROFILES (Vinculada 1:1 con auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    birthdate DATE,
    avatar_url TEXT,
    current_mood TEXT DEFAULT 'peaceful' CHECK (
        current_mood IN ('radiant', 'loved', 'peaceful', 'nostalgic', 'tired', 'need_hugs')
    ),
    mood_note TEXT,
    mood_updated_at TIMESTAMPTZ DEFAULT NOW(),
    preferences JSONB NOT NULL DEFAULT '{
        "zodiac_sign": "",
        "love_languages": [],
        "likes": [],
        "dislikes": [],
        "favorites": {
            "foods": [],
            "flowers": [],
            "colors": [],
            "coffee_or_tea": "",
            "music_artists": [],
            "perfume": ""
        },
        "sizes": {
            "shirt": "",
            "pants": "",
            "shoes": "",
            "ring": ""
        },
        "wishlist_places": [],
        "gift_wishlist": []
    }'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Perfil íntimo de cada miembro y banco de gustos en formato JSONB.';

-- 2.2 RELATIONSHIPS (Tenant principal por pareja)
CREATE TABLE IF NOT EXISTS public.relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL DEFAULT 'Nuestra Historia',
    code_invite TEXT UNIQUE NOT NULL,
    meeting_date TIMESTAMPTZ NOT NULL,
    anniversary_date TIMESTAMPTZ NOT NULL,
    marriage_date TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'archived')),
    theme_palette TEXT NOT NULL DEFAULT 'warm-rose' CHECK (
        theme_palette IN ('warm-rose', 'soft-wine', 'sand-minimal', 'midnight-intimate')
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_relationships_code_invite ON public.relationships(code_invite);

COMMENT ON TABLE public.relationships IS 'Entidad multi-tenant que agrupa a una pareja bajo un relationship_id único.';

-- 2.3 RELATIONSHIP_MEMBERS (Tabla pivote N:M restringida a máx. 2 miembros por relación)
CREATE TABLE IF NOT EXISTS public.relationship_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'partner' CHECK (role IN ('creator', 'partner')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (relationship_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_relationship_members_user_id ON public.relationship_members(user_id);
CREATE INDEX IF NOT EXISTS idx_relationship_members_rel_id ON public.relationship_members(relationship_id);

-- 2.4 DATES_MET (Bitácora de "Días que nos vimos")
CREATE TABLE IF NOT EXISTS public.dates_met (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    note TEXT,
    location TEXT,
    mood TEXT NOT NULL DEFAULT 'romantic' CHECK (
        mood IN ('radiant', 'romantic', 'peaceful', 'adventure', 'cozy', 'difficult_overcome')
    ),
    photo_url TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (relationship_id, date)
);

CREATE INDEX IF NOT EXISTS idx_dates_met_rel_date ON public.dates_met(relationship_id, date DESC);

-- 2.5 MEMORIES (Galería de Memorias y Línea del Tiempo)
CREATE TABLE IF NOT EXISTS public.memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    memory_date DATE NOT NULL,
    media_urls TEXT[] NOT NULL DEFAULT '{}',
    tags TEXT[] NOT NULL DEFAULT '{}',
    location TEXT,
    entry_type TEXT NOT NULL DEFAULT 'memory' CHECK (
        entry_type IN ('memory', 'milestone', 'resilience')
    ),
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memories_rel_date ON public.memories(relationship_id, memory_date DESC);
CREATE INDEX IF NOT EXISTS idx_memories_tags ON public.memories USING GIN (tags);

-- 2.6 WEEKLY_PROMPTS (Catálogo global de preguntas semanales para conectar)
CREATE TABLE IF NOT EXISTS public.weekly_prompts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prompt_text TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('gratitud', 'intimidad', 'futuro', 'comunicacion', 'recuerdos', 'crecimiento')
    ),
    week_order INT UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.7 WEEKLY_CHECKINS (Respuestas semanales con bloqueo hasta que ambos respondan)
CREATE TABLE IF NOT EXISTS public.weekly_checkins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    prompt_id UUID NOT NULL REFERENCES public.weekly_prompts(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    week_number INT NOT NULL CHECK (week_number BETWEEN 1 AND 53),
    year INT NOT NULL CHECK (year >= 2020),
    answer_text TEXT NOT NULL,
    mood_rating INT NOT NULL CHECK (mood_rating BETWEEN 1 AND 5),
    answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (relationship_id, user_id, week_number, year)
);

CREATE INDEX IF NOT EXISTS idx_weekly_checkins_lookup
    ON public.weekly_checkins(relationship_id, year DESC, week_number DESC);

-- 2.8 SPECIAL_DATES (Aniversarios, viajes, cumpleaños, citas futuras)
CREATE TABLE IF NOT EXISTS public.special_dates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    date DATE NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('aniversario', 'viaje', 'cumpleaños', 'cita', 'hito')
    ),
    is_recurring BOOLEAN NOT NULL DEFAULT TRUE,
    notify_days_before INT NOT NULL DEFAULT 3 CHECK (notify_days_before BETWEEN 0 AND 60),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_special_dates_rel_date ON public.special_dates(relationship_id, date ASC);

-- ============================================================================
-- 3. TRIGGERS Y FUNCIONES DE INTEGRIDAD
-- ============================================================================

-- 3.1 Actualizar automáticamente updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_relationships_updated_at ON public.relationships;
CREATE TRIGGER set_relationships_updated_at
    BEFORE UPDATE ON public.relationships
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_memories_updated_at ON public.memories;
CREATE TRIGGER set_memories_updated_at
    BEFORE UPDATE ON public.memories
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3.2 Crear perfil automáticamente cuando un usuario se registra en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3.3 Limitar cada relación exactamente a máximo 2 integrantes
CREATE OR REPLACE FUNCTION public.enforce_max_two_members()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    current_count INT;
BEGIN
    SELECT COUNT(*) INTO current_count
    FROM public.relationship_members
    WHERE relationship_id = NEW.relationship_id;

    IF current_count >= 2 THEN
        RAISE EXCEPTION 'Esta relación ya cuenta con sus 2 integrantes vinculados.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_max_two_members ON public.relationship_members;
CREATE TRIGGER check_max_two_members
    BEFORE INSERT ON public.relationship_members
    FOR EACH ROW EXECUTE FUNCTION public.enforce_max_two_members();

-- ============================================================================
-- 4. FUNCIONES HELPER SECURITY DEFINER PARA RLS (SIN RECURSIÓN)
-- ============================================================================

-- Verifica si el usuario autenticado pertenece a un relationship_id dado
CREATE OR REPLACE FUNCTION public.is_relationship_member(target_relationship_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.relationship_members rm
        WHERE rm.relationship_id = target_relationship_id
          AND rm.user_id = auth.uid()
    );
$$;

-- Verifica si un perfil pertenece a la misma pareja que el usuario autenticado
CREATE OR REPLACE FUNCTION public.shares_relationship_with(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.relationship_members rm1
        INNER JOIN public.relationship_members rm2
            ON rm1.relationship_id = rm2.relationship_id
        WHERE rm1.user_id = auth.uid()
          AND rm2.user_id = target_user_id
    );
$$;

-- Verifica si el usuario autenticado ya respondió el check-in de esa semana/año
CREATE OR REPLACE FUNCTION public.has_completed_weekly_checkin(
    target_relationship_id UUID,
    target_week INT,
    target_year INT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.weekly_checkins wc
        WHERE wc.relationship_id = target_relationship_id
          AND wc.week_number = target_week
          AND wc.year = target_year
          AND wc.user_id = auth.uid()
    );
$$;

-- ============================================================================
-- 5. POLÍTICAS DE SEGURIDAD ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationship_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dates_met ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_dates ENABLE ROW LEVEL SECURITY;

-- 5.1 Políticas para PROFILES
CREATE POLICY "profiles_select_own_or_partner"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (id = auth.uid() OR public.shares_relationship_with(id));

CREATE POLICY "profiles_insert_own"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- 5.2 Políticas para RELATIONSHIPS
CREATE POLICY "relationships_select_member"
    ON public.relationships FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(id));

CREATE POLICY "relationships_update_member"
    ON public.relationships FOR UPDATE
    TO authenticated
    USING (public.is_relationship_member(id))
    WITH CHECK (public.is_relationship_member(id));

-- 5.3 Políticas para RELATIONSHIP_MEMBERS
CREATE POLICY "relationship_members_select_own_couple"
    ON public.relationship_members FOR SELECT
    TO authenticated
    USING (user_id = auth.uid() OR public.is_relationship_member(relationship_id));

-- 5.4 Políticas para DATES_MET
CREATE POLICY "dates_met_select_member"
    ON public.dates_met FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

CREATE POLICY "dates_met_insert_member"
    ON public.dates_met FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND (created_by IS NULL OR created_by = auth.uid())
    );

CREATE POLICY "dates_met_update_member"
    ON public.dates_met FOR UPDATE
    TO authenticated
    USING (public.is_relationship_member(relationship_id))
    WITH CHECK (public.is_relationship_member(relationship_id));

CREATE POLICY "dates_met_delete_member"
    ON public.dates_met FOR DELETE
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

-- 5.5 Políticas para MEMORIES
CREATE POLICY "memories_select_member"
    ON public.memories FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

CREATE POLICY "memories_insert_member"
    ON public.memories FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND (created_by IS NULL OR created_by = auth.uid())
    );

CREATE POLICY "memories_update_member"
    ON public.memories FOR UPDATE
    TO authenticated
    USING (public.is_relationship_member(relationship_id))
    WITH CHECK (public.is_relationship_member(relationship_id));

CREATE POLICY "memories_delete_member"
    ON public.memories FOR DELETE
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

-- 5.6 Políticas para WEEKLY_PROMPTS (Lectura pública para usuarios autenticados)
CREATE POLICY "weekly_prompts_select_authenticated"
    ON public.weekly_prompts FOR SELECT
    TO authenticated
    USING (is_active = TRUE);

-- 5.7 Políticas para WEEKLY_CHECKINS
-- Nota Arquitectónica: La respuesta de la pareja SOLO es visible a nivel RLS
-- si el usuario actual también ha enviado su respuesta de esa misma semana y año.
CREATE POLICY "weekly_checkins_select_reveal_mechanic"
    ON public.weekly_checkins FOR SELECT
    TO authenticated
    USING (
        public.is_relationship_member(relationship_id)
        AND (
            user_id = auth.uid()
            OR public.has_completed_weekly_checkin(relationship_id, week_number, year)
        )
    );

CREATE POLICY "weekly_checkins_insert_own"
    ON public.weekly_checkins FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND user_id = auth.uid()
    );

CREATE POLICY "weekly_checkins_update_own"
    ON public.weekly_checkins FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- 5.8 Políticas para SPECIAL_DATES
CREATE POLICY "special_dates_select_member"
    ON public.special_dates FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

CREATE POLICY "special_dates_insert_member"
    ON public.special_dates FOR INSERT
    TO authenticated
    WITH CHECK (public.is_relationship_member(relationship_id));

CREATE POLICY "special_dates_update_member"
    ON public.special_dates FOR UPDATE
    TO authenticated
    USING (public.is_relationship_member(relationship_id))
    WITH CHECK (public.is_relationship_member(relationship_id));

CREATE POLICY "special_dates_delete_member"
    ON public.special_dates FOR DELETE
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

-- ============================================================================
-- 6. RPCs TRANSACCIONALES PARA VINCULACIÓN DE PAREJA Y MOTOR FLASHBACK
-- ============================================================================

-- 6.1 Crear espacio de pareja y generar código de invitación único (ej: NH-8F4K-2M)
CREATE OR REPLACE FUNCTION public.create_relationship_space(
    p_title TEXT,
    p_meeting_date TIMESTAMPTZ,
    p_anniversary_date TIMESTAMPTZ,
    p_marriage_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_existing_rel_id UUID;
    v_new_rel_id UUID;
    v_invite_code TEXT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuario no autenticado.';
    END IF;

    -- Verificar si ya pertenece a una relación
    SELECT relationship_id INTO v_existing_rel_id
    FROM public.relationship_members
    WHERE user_id = v_user_id
    LIMIT 1;

    IF v_existing_rel_id IS NOT NULL THEN
        RAISE EXCEPTION 'Ya perteneces a un espacio de pareja activo.';
    END IF;

    -- Generar código legible sin caracteres ambiguos
    v_invite_code := 'NH-' || UPPER(SUBSTRING( REPLACE(gen_random_uuid()::text, '-', '') FROM 1 FOR 6 ));

    INSERT INTO public.relationships (
        title,
        code_invite,
        meeting_date,
        anniversary_date,
        marriage_date,
        status
    )
    VALUES (
        COALESCE(NULLIF(TRIM(p_title), ''), 'Nuestra Historia'),
        v_invite_code,
        p_meeting_date,
        p_anniversary_date,
        p_marriage_date,
        'pending'
    )
    RETURNING id INTO v_new_rel_id;

    INSERT INTO public.relationship_members (relationship_id, user_id, role)
    VALUES (v_new_rel_id, v_user_id, 'creator');

    -- Crear fechas especiales base automáticamente
    INSERT INTO public.special_dates (relationship_id, title, date, category, notify_days_before)
    VALUES
        (v_new_rel_id, 'Aniversario de Noviazgo', p_anniversary_date::date, 'aniversario', 7),
        (v_new_rel_id, 'Día en que nos conocimos', p_meeting_date::date, 'hito', 3);

    RETURN jsonb_build_object(
        'relationship_id', v_new_rel_id,
        'code_invite', v_invite_code,
        'status', 'pending'
    );
END;
$$;

-- 6.2 Unirse a un espacio de pareja mediante código de invitación
CREATE OR REPLACE FUNCTION public.join_relationship_by_code(p_code_invite TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_clean_code TEXT := UPPER(TRIM(p_code_invite));
    v_rel RECORD;
    v_member_count INT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuario no autenticado.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.relationship_members WHERE user_id = v_user_id) THEN
        RAISE EXCEPTION 'Ya te encuentras vinculado a una relación.';
    END IF;

    SELECT * INTO v_rel
    FROM public.relationships
    WHERE UPPER(code_invite) = v_clean_code
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El código de invitación "%" no existe o ha expirado.', v_clean_code;
    END IF;

    SELECT COUNT(*) INTO v_member_count
    FROM public.relationship_members
    WHERE relationship_id = v_rel.id;

    IF v_member_count >= 2 THEN
        RAISE EXCEPTION 'Este código de invitación ya fue utilizado por ambos miembros de la pareja.';
    END IF;

    INSERT INTO public.relationship_members (relationship_id, user_id, role)
    VALUES (v_rel.id, v_user_id, 'partner');

    UPDATE public.relationships
    SET status = 'active',
        updated_at = NOW()
    WHERE id = v_rel.id;

    RETURN jsonb_build_object(
        'relationship_id', v_rel.id,
        'title', v_rel.title,
        'status', 'active'
    );
END;
$$;

-- 6.3 Consultar si la pareja ya respondió el check-in semanal (sin revelar el texto)
CREATE OR REPLACE FUNCTION public.get_weekly_checkin_partner_status(
    p_relationship_id UUID,
    p_week_number INT,
    p_year INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
    v_partner_answered BOOLEAN;
    v_partner_answered_at TIMESTAMPTZ;
BEGIN
    IF NOT public.is_relationship_member(p_relationship_id) THEN
        RAISE EXCEPTION 'Acceso denegado.';
    END IF;

    SELECT TRUE, wc.answered_at
    INTO v_partner_answered, v_partner_answered_at
    FROM public.weekly_checkins wc
    WHERE wc.relationship_id = p_relationship_id
      AND wc.week_number = p_week_number
      AND wc.year = p_year
      AND wc.user_id <> auth.uid()
    LIMIT 1;

    RETURN jsonb_build_object(
        'partner_has_answered', COALESCE(v_partner_answered, FALSE),
        'answered_at', v_partner_answered_at
    );
END;
$$;

-- 6.4 Motor "Un Día Como Hoy" (Flashback Engine)
CREATE OR REPLACE FUNCTION public.get_on_this_day_flashbacks(
    p_relationship_id UUID,
    p_target_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    source_type TEXT,
    item_id UUID,
    title TEXT,
    description TEXT,
    event_date DATE,
    years_ago INT,
    media_url TEXT,
    location TEXT,
    mood TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_relationship_member(p_relationship_id) THEN
        RAISE EXCEPTION 'Acceso denegado a los recuerdos de esta relación.';
    END IF;

    RETURN QUERY
    -- Memorias en la misma fecha (mes/día) de años anteriores
    SELECT
        'memory'::TEXT AS source_type,
        m.id AS item_id,
        m.title,
        m.description,
        m.memory_date AS event_date,
        (EXTRACT(YEAR FROM p_target_date)::INT - EXTRACT(YEAR FROM m.memory_date)::INT) AS years_ago,
        m.media_urls[1] AS media_url,
        m.location,
        m.entry_type AS mood
    FROM public.memories m
    WHERE m.relationship_id = p_relationship_id
      AND EXTRACT(MONTH FROM m.memory_date) = EXTRACT(MONTH FROM p_target_date)
      AND EXTRACT(DAY FROM m.memory_date) = EXTRACT(DAY FROM p_target_date)
      AND EXTRACT(YEAR FROM m.memory_date) < EXTRACT(YEAR FROM p_target_date)

    UNION ALL

    -- Citas registradas en la misma fecha (mes/día) de años anteriores
    SELECT
        'date_met'::TEXT AS source_type,
        dm.id AS item_id,
        COALESCE('Cita en ' || dm.location, 'Día juntos') AS title,
        dm.note AS description,
        dm.date AS event_date,
        (EXTRACT(YEAR FROM p_target_date)::INT - EXTRACT(YEAR FROM dm.date)::INT) AS years_ago,
        dm.photo_url AS media_url,
        dm.location,
        dm.mood
    FROM public.dates_met dm
    WHERE dm.relationship_id = p_relationship_id
      AND EXTRACT(MONTH FROM dm.date) = EXTRACT(MONTH FROM p_target_date)
      AND EXTRACT(DAY FROM dm.date) = EXTRACT(DAY FROM p_target_date)
      AND EXTRACT(YEAR FROM dm.date) < EXTRACT(YEAR FROM p_target_date)

    ORDER BY years_ago ASC;
END;
$$;

-- ============================================================================
-- 7. SUPABASE STORAGE BUCKETS & RLS PARA MULTIMEDIA PRIVADA POR PAREJA
-- ============================================================================
-- Estructura de ruta obligatoria: {relationship_id}/{year}/{filename}

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'couple-media',
    'couple-media',
    FALSE,
    15728640, -- 15 MB por imagen optimizada desde móvil
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "couple_media_select_member"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'couple-media'
        AND public.is_relationship_member((storage.foldername(name))[1]::uuid)
    );

CREATE POLICY "couple_media_insert_member"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'couple-media'
        AND public.is_relationship_member((storage.foldername(name))[1]::uuid)
    );

CREATE POLICY "couple_media_delete_member"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'couple-media'
        AND public.is_relationship_member((storage.foldername(name))[1]::uuid)
    );
