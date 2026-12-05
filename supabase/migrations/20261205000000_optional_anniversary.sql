-- ============================================================================
-- OPCIONAL: PERMITIR FECHA DE NOVIAZGO NULA (PARA PAREJAS SALIENDO / CONOCIÉNDOSE)
-- Nota: El código de la app ya incluye respaldo automático compatible aunque
-- no ejecutes este script, pero puedes correrlo en Supabase SQL Editor si gustas.
-- ============================================================================

ALTER TABLE public.relationships
    ALTER COLUMN anniversary_date DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.create_relationship_space(
    p_title TEXT,
    p_meeting_date TIMESTAMPTZ,
    p_anniversary_date TIMESTAMPTZ DEFAULT NULL,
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

    SELECT relationship_id INTO v_existing_rel_id
    FROM public.relationship_members
    WHERE user_id = v_user_id
    LIMIT 1;

    IF v_existing_rel_id IS NOT NULL THEN
        RAISE EXCEPTION 'Ya perteneces a un espacio de pareja activo.';
    END IF;

    v_invite_code := 'NH-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', '') FROM 1 FOR 6));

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

    INSERT INTO public.special_dates (relationship_id, title, date, category, notify_days_before)
    VALUES (v_new_rel_id, 'Día en que nos conocimos', p_meeting_date::date, 'hito', 3);

    IF p_anniversary_date IS NOT NULL THEN
        INSERT INTO public.special_dates (relationship_id, title, date, category, notify_days_before)
        VALUES (v_new_rel_id, 'Aniversario de Noviazgo', p_anniversary_date::date, 'aniversario', 7);
    END IF;

    RETURN jsonb_build_object(
        'relationship_id', v_new_rel_id,
        'code_invite', v_invite_code,
        'status', 'pending'
    );
END;
$$;
