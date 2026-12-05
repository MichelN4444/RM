-- ============================================================================
-- PERMITIR QUE AMBOS MIEMBROS DE LA PAREJA PUEDAN EDITAR AMBOS DOSSIERS
-- Ejecuta estas líneas en Supabase -> SQL Editor para que tú puedas anotar
-- tallas/gustos en el perfil de tu pareja y ella también en el tuyo.
-- ============================================================================

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own_or_partner" ON public.profiles;

CREATE POLICY "profiles_update_own_or_partner"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid() OR public.shares_relationship_with(id))
    WITH CHECK (id = auth.uid() OR public.shares_relationship_with(id));
