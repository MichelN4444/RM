import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nuestra Historia — Bitácora Íntima de Pareja',
    short_name: 'Nuestra Historia',
    description:
      'Registro íntimo, línea del tiempo, calendario de citas y preguntas semanales para conectar en pareja.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FAF7F5',
    theme_color: '#8C4A52',
    categories: ['lifestyle', 'social'],
    icons: [
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Calendario de Adviento',
        short_name: 'Adviento',
        description: 'Abrir la sorpresa diaria o preparar días para tu pareja',
        url: '/?tab=advent',
      },
      {
        name: 'Hoy nos vimos',
        short_name: 'Registrar Cita',
        description: 'Marcar que nos vimos hoy en el calendario',
        url: '/?tab=calendar',
      },
      {
        name: 'Pregunta de la Semana',
        short_name: 'Check-in',
        description: 'Responder la pregunta semanal para conectar',
        url: '/?tab=checkin',
      },
    ],
  };
}
