# Nuestra Historia — PWA Multi-Tenant para Parejas

Aplicación web progresiva (PWA) móvil-first diseñada con aislamiento multi-tenant (`relationship_id`) y políticas **Row Level Security (RLS)** en Supabase/PostgreSQL, lista para instalarse en iOS/Android o empaquetarse mediante Capacitor.

## Ejecución Rápida

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Copia el archivo `.env.example` a `.env.local` y configura las credenciales de tu proyecto Supabase:
   ```bash
   cp .env.example env.local
   ```
   *(Si ejecutas `npm run dev` antes de configurar `.env.local`, la aplicación inicia automáticamente en **Modo Demo Interactivo** con datos de muestra para probar los 5 módulos).*
3. Ejecuta las migraciones SQL en el editor SQL de Supabase:
   - `supabase/migrations/20261104000000_initial_schema.sql`
   - `supabase/migrations/20261203000000_advent_calendar.sql`
   - `supabase/seed.sql`
4. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```
