-- ============================================================================
-- Coordenadas geográficas opcionales en Memorias para el Mapa 3D de Recuerdos
-- ============================================================================

ALTER TABLE public.memories
    ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS idx_memories_relationship_geo
    ON public.memories (relationship_id)
    WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
