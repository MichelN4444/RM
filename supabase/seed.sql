-- ============================================================================
-- NUESTRA HISTORIA - SEED INICIAL DE PREGUNTAS SEMANALES (WEEKLY PROMPTS)
-- ============================================================================

INSERT INTO public.weekly_prompts (prompt_text, category, week_order, is_active)
VALUES
    ('¿Qué pequeño momento de esta semana te hizo sentir más amado/a y en paz conmigo?', 'gratitud', 1, TRUE),
    ('¿Hay alguna conversación pendiente o inquietud que no hayamos tenido tiempo de hablar con calma?', 'comunicacion', 2, TRUE),
    ('¿Cómo te sientes anímicamente en este momento de tu vida y cómo puedo sostenerte mejor esta semana?', 'intimidad', 3, TRUE),
    ('Si pudiéramos repetir exactamente una cita o viaje que hayamos vivido juntos, ¿cuál elegirías hoy y por qué?', 'recuerdos', 4, TRUE),
    ('¿Qué gesto mío reciente te sacó una sonrisa sin que yo me diera cuenta?', 'gratitud', 5, TRUE),
    ('¿Qué sueño o plan para los próximos 6 meses te ilusiona más construir juntos?', 'futuro', 6, TRUE),
    ('¿En qué momento reciente sentiste que formamos el mejor equipo del mundo?', 'crecimiento', 7, TRUE),
    ('¿Qué tipo de cita o desconexión necesitas este fin de semana: aventura fuera o refugio tranquilo en casa?', 'intimidad', 8, TRUE),
    ('¿Qué aprendimos el uno del otro durante el último reto o día difícil que superamos?', 'crecimiento', 9, TRUE),
    ('¿Cuál es un lugar nuevo al que te encantaría que fuéramos por primera vez este mes?', 'futuro', 10, TRUE),
    ('¿Qué canción, aroma o lugar te recordó a mí durante estos días?', 'recuerdos', 11, TRUE),
    ('¿De qué manera sientes que nuestro amor ha madurado desde el día en que nos conocimos?', 'crecimiento', 12, TRUE)
ON CONFLICT (week_order) DO NOTHING;
