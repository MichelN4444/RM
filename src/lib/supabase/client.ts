import { createBrowserClient } from '@supabase/ssr';

export function getSupabasePublicCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return { url, publicKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, publicKey } = getSupabasePublicCredentials();
  return Boolean(
    url &&
      publicKey &&
      !url.includes('tu-proyecto.supabase.co') &&
      !publicKey.includes('tu-publishable-key') &&
      !publicKey.includes('tu-anon-key')
  );
}

export function createClient() {
  const { url, publicKey } = getSupabasePublicCredentials();
  return createBrowserClient(url!, publicKey!);
}
