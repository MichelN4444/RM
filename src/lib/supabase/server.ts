import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabasePublicCredentials } from './client';

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const { url, publicKey } = getSupabasePublicCredentials();

  return createServerClient(url!, publicKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignorado cuando se invoca desde un Server Component puro.
          // El middleware se encarga de refrescar la sesión.
        }
      },
    },
  });
}
