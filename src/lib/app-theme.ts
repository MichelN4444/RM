import type { AppThemePalette } from '@/types/database';

export interface AppThemeOption {
  id: AppThemePalette;
  name: string;
  tagline: string;
  swatches: [string, string, string, string];
  primaryHex: string;
}

export const APP_THEME_OPTIONS: AppThemeOption[] = [
  {
    id: 'rose',
    name: 'Vino Romántico',
    tagline: 'Clásico, cálido y atemporal',
    swatches: ['#FAF7F5', '#D9A7AE', '#8C4A52', '#461F25'],
    primaryHex: '#8C4A52',
  },
  {
    id: 'blue',
    name: 'Azul Serenidad',
    tagline: 'Cielo suave, calma y elegancia',
    swatches: ['#F4F7FB', '#9DC1E2', '#2D5D88', '#132A42'],
    primaryHex: '#2D5D88',
  },
  {
    id: 'green',
    name: 'Verde Bosque',
    tagline: 'Salvia fresca y paz botánica',
    swatches: ['#F4F7F4', '#9DC8B5', '#2F6452', '#143027'],
    primaryHex: '#2F6452',
  },
];

export function resolveValidAppTheme(raw?: string | null): AppThemePalette {
  if (raw === 'blue' || raw === 'green' || raw === 'rose') {
    return raw;
  }
  return 'rose';
}
