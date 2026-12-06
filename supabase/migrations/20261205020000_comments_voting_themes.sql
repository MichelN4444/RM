-- ============================================================================
-- NUESTRA HISTORIA - MIGRACIÓN DE INTERACCIÓN MUTUA, VOTACIÓN Y TEMAS ADVIENTO
-- 1. Comentarios mutuos ("¿Cómo nos sentimos ese día?") en Memorias y Citas
-- 2. Votación semanal de categoría para "Conectar"
-- 3. Configuración de paleta de color / temporada en Calendario de Adviento
-- 4. Ampliación de biblioteca a 72 preguntas reflexivas (sin repetir)
-- ============================================================================

-- 1. TABLA DE COMENTARIOS MUTUOS (MEMORIAS Y CITAS)
CREATE TABLE IF NOT EXISTS public.entry_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('memory', 'date_met')),
    target_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    feeling_badge TEXT,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entry_comments_target
    ON public.entry_comments(relationship_id, target_type, target_id, created_at ASC);

ALTER TABLE public.entry_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entry_comments_select_member" ON public.entry_comments;
CREATE POLICY "entry_comments_select_member"
    ON public.entry_comments FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

DROP POLICY IF EXISTS "entry_comments_insert_member" ON public.entry_comments;
CREATE POLICY "entry_comments_insert_member"
    ON public.entry_comments FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND user_id = auth.uid()
    );

DROP POLICY IF EXISTS "entry_comments_delete_own" ON public.entry_comments;
CREATE POLICY "entry_comments_delete_own"
    ON public.entry_comments FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- 2. TABLA DE VOTACIÓN DE TEMA PARA LA SIGUIENTE PREGUNTA SEMANAL
CREATE TABLE IF NOT EXISTS public.weekly_topic_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    week_number INT NOT NULL CHECK (week_number BETWEEN 1 AND 53),
    year INT NOT NULL CHECK (year >= 2020),
    category TEXT NOT NULL CHECK (
        category IN ('gratitud', 'intimidad', 'futuro', 'comunicacion', 'recuerdos', 'crecimiento')
    ),
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (relationship_id, user_id, week_number, year)
);

CREATE INDEX IF NOT EXISTS idx_weekly_topic_votes_lookup
    ON public.weekly_topic_votes(relationship_id, year DESC, week_number DESC);

ALTER TABLE public.weekly_topic_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "weekly_topic_votes_select_member" ON public.weekly_topic_votes;
CREATE POLICY "weekly_topic_votes_select_member"
    ON public.weekly_topic_votes FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

DROP POLICY IF EXISTS "weekly_topic_votes_upsert_own" ON public.weekly_topic_votes;
CREATE POLICY "weekly_topic_votes_upsert_own"
    ON public.weekly_topic_votes FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_relationship_member(relationship_id)
        AND user_id = auth.uid()
    );

DROP POLICY IF EXISTS "weekly_topic_votes_update_own" ON public.weekly_topic_votes;
CREATE POLICY "weekly_topic_votes_update_own"
    ON public.weekly_topic_votes FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- 3. COLUMNAS DE TEMA Y ESTILO DE PUERTAS EN CALENDARIOS DE ADVIENTO
ALTER TABLE public.advent_calendars
    ADD COLUMN IF NOT EXISTS color_palette TEXT NOT NULL DEFAULT 'auto',
    ADD COLUMN IF NOT EXISTS door_style TEXT NOT NULL DEFAULT 'mixed';

-- Asegurar edición colaborativa de perfiles de pareja
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own_or_partner" ON public.profiles;
CREATE POLICY "profiles_update_own_or_partner"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid() OR public.shares_relationship_with(id))
    WITH CHECK (id = auth.uid() OR public.shares_relationship_with(id));

-- Habilitar Realtime en profiles para avisos instantáneos de cambio de humor
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 4. BIBLIOTECA AMPLIA DE 72 PREGUNTAS PARA CONECTAR (12 POR CATEGORÍA)
-- ============================================================================

INSERT INTO public.weekly_prompts (prompt_text, category, week_order, is_active)
VALUES
    -- GRATITUD (1 - 12)
    ('¿Qué pequeño momento de esta semana te hizo sentir más querido/a y en calma conmigo?', 'gratitud', 1, TRUE),
    ('¿Qué gesto mío reciente te sacó una sonrisa sin que yo me diera cuenta?', 'gratitud', 5, TRUE),
    ('¿Qué cualidad mía agradeces más haber encontrado en esta etapa de tu vida?', 'gratitud', 13, TRUE),
    ('¿Cuál fue la frase o mensaje mío que más te gustó recibir en estos días?', 'gratitud', 14, TRUE),
    ('¿Qué detalle cotidiano que hacemos juntos nunca quieres que demos por sentado?', 'gratitud', 15, TRUE),
    ('Si tuvieras que agradecer por una sola cosa que vivimos este mes, ¿cuál sería?', 'gratitud', 16, TRUE),
    ('¿En qué momento reciente te sentiste profundamente escuchado/a y comprendido/a por mí?', 'gratitud', 17, TRUE),
    ('¿Qué cosa que antes te daba miedo hoy se siente ligera gracias a que estamos juntos?', 'gratitud', 18, TRUE),
    ('¿Qué hábito mío te parece tierno aunque yo piense que es completamente normal?', 'gratitud', 19, TRUE),
    ('¿De qué forma te he hecho la semana más fácil o bonita últimamente?', 'gratitud', 20, TRUE),
    ('¿Qué es lo que más disfrutas de la energía que tenemos cuando estamos a solas?', 'gratitud', 21, TRUE),
    ('¿Qué parte de mi personalidad admiras en silencio más de lo que sueles decirme?', 'gratitud', 22, TRUE),

    -- COMUNICACIÓN (2, 23 - 33)
    ('¿Hay alguna conversación pendiente o inquietud que no hayamos tenido tiempo de hablar con calma?', 'comunicacion', 2, TRUE),
    ('Cuando tienes un día estresante, ¿prefieres que te abrace en silencio, que te distraiga o que busquemos soluciones?', 'comunicacion', 23, TRUE),
    ('¿Hay algo que te haya costado trabajo expresarme últimamente por no preocuparme?', 'comunicacion', 24, TRUE),
    ('¿Cómo sientes que nos estamos comunicando cuando no estamos físicamente juntos?', 'comunicacion', 25, TRUE),
    ('¿Qué pregunta te gustaría que te hiciera más seguido en el día a día?', 'comunicacion', 26, TRUE),
    ('Cuando tenemos una diferencia de opinión, ¿qué te ayuda a sentir que seguimos del mismo lado?', 'comunicacion', 27, TRUE),
    ('¿Qué palabra o gesto nuestro funciona como código secreto para saber que todo está bien?', 'comunicacion', 28, TRUE),
    ('¿Hay algún límite personal o espacio de descanso que necesites cuidar más esta semana?', 'comunicacion', 29, TRUE),
    ('¿Qué tema profundo sobre la vida, familia o valores aún no hemos platicado a fondo?', 'comunicacion', 30, TRUE),
    ('¿De qué manera puedo demostrarte cariño mañana mismo usando tu lenguaje del amor favorito?', 'comunicacion', 31, TRUE),
    ('¿Sientes que dedicamos suficiente tiempo sin pantallas cuando nos vemos?', 'comunicacion', 32, TRUE),
    ('¿Qué te hace sentir total confianza para ser 100% tú mismo/a cuando estás conmigo?', 'comunicacion', 33, TRUE),

    -- INTIMIDAD Y CONEXIÓN EMOCIONAL (3, 8, 34 - 43)
    ('¿Cómo te sientes anímicamente en este momento de tu vida y cómo puedo sostenerte mejor esta semana?', 'intimidad', 3, TRUE),
    ('¿Qué tipo de cita o desconexión necesitas este fin de semana: aventura fuera o refugio tranquilo?', 'intimidad', 8, TRUE),
    ('¿Qué caricia, abrazo o cercanía mía es tu lugar seguro inmediato?', 'intimidad', 34, TRUE),
    ('¿En qué instante reciente sentiste mariposas o una chispa especial mirándome?', 'intimidad', 35, TRUE),
    ('¿Qué canción describe exactamente lo que sientes cuando piensas en nosotros hoy?', 'intimidad', 36, TRUE),
    ('¿Cuál es tu momento favorito del día cuando coincidimos: saludarnos, comer juntos o despedirnos?', 'intimidad', 37, TRUE),
    ('¿Qué sueño o vulnerabilidad tuya te gustaría compartir conmigo con total confianza?', 'intimidad', 38, TRUE),
    ('Si hoy tuviéramos tres horas sin reloj ni pendientes, ¿qué te encantaría hacer juntos?', 'intimidad', 39, TRUE),
    ('¿Qué mirada o gesto mío te desarma por completo?', 'intimidad', 40, TRUE),
    ('¿Qué te hace sentir más deseado/a, especial y elegido/a por mí?', 'intimidad', 41, TRUE),
    ('¿Qué aroma, clima o ambiente te invita automáticamente a querer estar abrazado/a a mí?', 'intimidad', 42, TRUE),
    ('¿Qué parte de conectarnos emocionalmente ha sido la sorpresa más bonita para ti?', 'intimidad', 43, TRUE),

    -- RECUERDOS (4, 11, 44 - 53)
    ('Si pudiéramos repetir exactamente una cita o salida que hayamos vivido juntos, ¿cuál elegirías hoy y por qué?', 'recuerdos', 4, TRUE),
    ('¿Qué canción, aroma o lugar te recordó a mí durante estos días?', 'recuerdos', 11, TRUE),
    ('¿Qué fue lo primero que pensaste de mí el día exacto en que nos conocimos?', 'recuerdos', 44, TRUE),
    ('¿En qué cita o conversación sentiste por primera vez: "aquí está pasando algo especial"?', 'recuerdos', 45, TRUE),
    ('¿Cuál ha sido el ataque de risa más inolvidable que hemos tenido juntos hasta ahora?', 'recuerdos', 46, TRUE),
    ('De todas las fotos que tenemos juntos, ¿cuál es tu favorita y qué recuerdas de ese instante?', 'recuerdos', 47, TRUE),
    ('¿Qué detalle inesperado de nuestras primeras salidas guardas todavía con mucho cariño?', 'recuerdos', 48, TRUE),
    ('¿Cuál fue la comida o café más rico que hemos compartido y dónde estábamos?', 'recuerdos', 49, TRUE),
    ('¿Qué nervios tenías antes de vernos la primera vez que hoy nos darían ternura?', 'recuerdos', 50, TRUE),
    ('¿Qué momento sencillo y sin planeación terminó convirtiéndose en uno de nuestros mejores recuerdos?', 'recuerdos', 51, TRUE),
    ('Si hicieran una película de cómo empezó lo nuestro, ¿cuál sería tu escena favorita?', 'recuerdos', 52, TRUE),
    ('¿Qué promesa silenciosa o deseo pediste la última vez que miramos el cielo o cerraste los ojos conmigo?', 'recuerdos', 53, TRUE),

    -- FUTURO Y SUEÑOS (6, 10, 54 - 63)
    ('¿Qué sueño o plan para los próximos 6 meses te ilusiona más construir juntos?', 'futuro', 6, TRUE),
    ('¿Cuál es un lugar nuevo al que te encantaría que fuéramos por primera vez este mes?', 'futuro', 10, TRUE),
    ('Si armáramos una escapada de fin de semana sin presupuesto fijo, ¿a dónde iríamos?', 'futuro', 54, TRUE),
    ('¿Qué tradición propia (mensual o anual) te gustaría inventar solo para nosotros dos?', 'futuro', 55, TRUE),
    ('¿Qué habilidad, taller, receta o hobby nuevo te divertiría aprender conmigo este año?', 'futuro', 56, TRUE),
    ('¿Cómo te imaginas un domingo perfecto con nosotros dentro de tres años?', 'futuro', 57, TRUE),
    ('¿Qué concierto, obra, museo o experiencia cultural quieres que pongamos en nuestra lista?', 'futuro', 58, TRUE),
    ('¿Cuál es una meta personal tuya en la que quieres que yo sea tu fan número uno este año?', 'futuro', 59, TRUE),
    ('¿Qué ciudad o rincón del mundo sientes que tenemos que caminar de la mano al menos una vez?', 'futuro', 60, TRUE),
    ('¿Qué película, serie o libro quieres que empecemos juntos próximamente?', 'futuro', 61, TRUE),
    ('Si pudiéramos diseñar nuestra próxima cita sorpresa ideal, ¿qué tres ingredientes tendría?', 'futuro', 62, TRUE),
    ('¿Qué te emociona más de todo lo que todavía nos falta por descubrir el uno del otro?', 'futuro', 63, TRUE),

    -- CRECIMIENTO Y EQUIPO (7, 9, 12, 64 - 72)
    ('¿En qué momento reciente sentiste que formamos el mejor equipo del mundo?', 'crecimiento', 7, TRUE),
    ('¿Qué aprendimos el uno del otro durante el último reto o día pesado que superamos?', 'crecimiento', 9, TRUE),
    ('¿De qué manera sientes que nuestra conexión ha madurado desde el día en que nos conocimos?', 'crecimiento', 12, TRUE),
    ('¿Qué cosa positiva he despertado o inspirado en ti desde que caminamos juntos?', 'crecimiento', 64, TRUE),
    ('¿Cómo podemos cuidar nuestra calma y disfrutar el presente sin correr ni presionarnos?', 'crecimiento', 65, TRUE),
    ('¿Qué fortaleza ves en mí que a veces yo mismo/a no alcanzo a reconocer?', 'crecimiento', 66, TRUE),
    ('¿Qué hábito saludable o bonito podríamos adoptar juntos esta próxima semana?', 'crecimiento', 67, TRUE),
    ('¿Qué significa para ti construir una relación sana, libre y en paz?', 'crecimiento', 68, TRUE),
    ('¿En qué aspecto sientes que nos complementamos aunque seamos diferentes?', 'crecimiento', 69, TRUE),
    ('¿Qué consejo nos daríamos a nosotros mismos para seguir cuidando esto tan bonito que tenemos?', 'crecimiento', 70, TRUE),
    ('¿De qué logro tuyo reciente me siento —o deberías sentirte— profundamente orgulloso/a?', 'crecimiento', 71, TRUE),
    ('¿Qué agradeces hoy de la persona en la que te estás convirtiendo?', 'crecimiento', 72, TRUE)
ON CONFLICT (week_order) DO UPDATE
SET prompt_text = EXCLUDED.prompt_text,
    category = EXCLUDED.category,
    is_active = TRUE;

-- ============================================================================
-- 5. CANCIÓN DEL DÍA (SPOTIFY / APPLE MUSIC - MÁX 7 DÍAS Y 1 SOLA POR DÍA)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.daily_songs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    relationship_id UUID NOT NULL REFERENCES public.relationships(id) ON DELETE CASCADE,
    song_date DATE NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('spotify', 'apple_music', 'other')),
    song_title TEXT NOT NULL,
    artist_name TEXT,
    cover_url TEXT,
    preview_audio_url TEXT,
    apple_music_url TEXT,
    spotify_url TEXT,
    dedication_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Bloqueo estricto: solo 1 canción permitida por fecha en cada relación
    UNIQUE (relationship_id, song_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_songs_rel_date
    ON public.daily_songs(relationship_id, song_date ASC);

ALTER TABLE public.daily_songs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_songs_select_member" ON public.daily_songs;
CREATE POLICY "daily_songs_select_member"
    ON public.daily_songs FOR SELECT
    TO authenticated
    USING (public.is_relationship_member(relationship_id));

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

DROP POLICY IF EXISTS "daily_songs_delete_own" ON public.daily_songs;
CREATE POLICY "daily_songs_delete_own"
    ON public.daily_songs FOR DELETE
    TO authenticated
    USING (created_by = auth.uid());

