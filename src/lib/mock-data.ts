import type {
  AdventCalendar,
  AdventDay,
  CoupleSpaceContext,
} from '@/types/database';
import { getISOWeekAndYear } from './utils';

const today = new Date();
const currentYear = today.getFullYear();
const monthPadded = String(today.getMonth() + 1).padStart(2, '0');
const dayPadded = String(today.getDate()).padStart(2, '0');
const oneYearAgoDate = `${currentYear - 1}-${monthPadded}-${dayPadded}`;
const twoYearsAgoDate = `${currentYear - 2}-${monthPadded}-${dayPadded}`;

const { weekNumber, year } = getISOWeekAndYear(today);

function buildDemoPartnerAdventDays(): AdventDay[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const dayNumber = idx + 1;
    const unlockDate = `${currentYear}-${monthPadded}-${String(dayNumber).padStart(2, '0')}`;
    const dayId = `partner-adv-day-${dayNumber}`;

    if (dayNumber === 1) {
      return {
        id: dayId,
        calendar_id: 'adv-cal-partner-to-me',
        relationship_id: 'rel-demo-8f92a1',
        day_number: 1,
        unlock_date: unlockDate,
        title: 'Bienvenida a nuestro diciembre',
        message:
          'Quise preparar 24 pequeñas cápsulas para ti. Cada día tendrá un pedacito de lo que somos, empezando con nuestra canción y una foto que amo.',
        is_ready: true,
        opened_at: `${currentYear}-${monthPadded}-01T09:15:00.000Z`,
        attachments: [
          {
            id: 'att-p-1-music',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'music',
            title: 'Hasta la Raíz — Nuestra canción de carretera',
            content_text: 'Ponle play mientras lees el resto del día ♥',
            media_url: null,
            external_url:
              'https://open.spotify.com/track/3lGMtkONrZdJ8kTCg6K0fN',
            music_provider: 'spotify',
            file_name: null,
            file_size_bytes: null,
            mime_type: null,
            duration_seconds: null,
            sort_order: 0,
            created_at: new Date().toISOString(),
          },
          {
            id: 'att-p-1-photo',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'photo',
            title: 'Aquella tarde dorada',
            content_text: 'Mi sonrisa favorita siempre es contigo.',
            media_url:
              'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=80',
            external_url: null,
            music_provider: null,
            file_name: 'atardecer_juntos.jpg',
            file_size_bytes: 1843200,
            mime_type: 'image/jpeg',
            duration_seconds: null,
            sort_order: 1,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }

    if (dayNumber === 2) {
      return {
        id: dayId,
        calendar_id: 'adv-cal-partner-to-me',
        relationship_id: 'rel-demo-8f92a1',
        day_number: 2,
        unlock_date: unlockDate,
        title: 'Lo que nunca te digo con prisa',
        message:
          'Hoy te dejé un sobre lacrado y una reservación en PDF para nuestra cita de este fin de semana.',
        is_ready: true,
        opened_at: `${currentYear}-${monthPadded}-02T10:30:00.000Z`,
        attachments: [
          {
            id: 'att-p-2-letter',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'letter',
            title: 'Para cuando tengas un día largo',
            content_text:
              'Amor mío:\n\nA veces la rutina corre tan rápido que olvido detenerme a agradecerte por la paz que traes a mi vida. Gracias por cómo me escuchas, por hacerme reír cuando estoy estresada y por construir un hogar conmigo en cada abrazo.\n\nSiempre tuya,\nSofía ♥',
            media_url: null,
            external_url: null,
            music_provider: null,
            file_name: null,
            file_size_bytes: null,
            mime_type: null,
            duration_seconds: null,
            sort_order: 0,
            created_at: new Date().toISOString(),
          },
          {
            id: 'att-p-2-doc',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'doc',
            title: 'Confirmación Reservación Terraza & Vino.pdf',
            content_text: 'Mesa junto a la chimenea a las 8:30 PM.',
            media_url: '#documento-reserva-pdf',
            external_url: null,
            music_provider: null,
            file_name: 'Reserva_Cena_Secreta.pdf',
            file_size_bytes: 428900,
            mime_type: 'application/pdf',
            duration_seconds: null,
            sort_order: 1,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }

    if (dayNumber === 3) {
      return {
        id: dayId,
        calendar_id: 'adv-cal-partner-to-me',
        relationship_id: 'rel-demo-8f92a1',
        day_number: 3,
        unlock_date: unlockDate,
        title: 'Sorpresa de hoy: Apple Music + Vale especial',
        message:
          '¡Feliz día 3! Hoy se desbloqueó esta canción en Apple Music / iMusic y un vale que puedes cobrar esta misma noche.',
        is_ready: true,
        opened_at: null,
        attachments: [
          {
            id: 'att-p-3-imusic',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'music',
            title: 'Canción dedicada en Apple Music / iMusic',
            content_text: 'Escúchala camino a casa pensando en nosotros.',
            media_url: null,
            external_url:
              'https://music.apple.com/mx/album/algo-contigo/1440857781?i=1440857789',
            music_provider: 'apple_music',
            file_name: null,
            file_size_bytes: null,
            mime_type: null,
            duration_seconds: null,
            sort_order: 0,
            created_at: new Date().toISOString(),
          },
          {
            id: 'att-p-3-gift',
            day_id: dayId,
            calendar_id: 'adv-cal-partner-to-me',
            relationship_id: 'rel-demo-8f92a1',
            type: 'gift',
            title: 'Vale por Cena Casera + Película elegida 100% por ti',
            content_text:
              'Incluye vino tinto, postre favorito y cero teléfonos toda la noche.',
            media_url: null,
            external_url: null,
            music_provider: null,
            file_name: null,
            file_size_bytes: null,
            mime_type: null,
            duration_seconds: null,
            sort_order: 1,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }

    // Días 4 al 24: Preparados por la pareja pero BLOQUEADOS estrictamente hasta su fecha
    return {
      id: dayId,
      calendar_id: 'adv-cal-partner-to-me',
      relationship_id: 'rel-demo-8f92a1',
      day_number: dayNumber,
      unlock_date: unlockDate,
      title: `Secreto del Día ${dayNumber}`,
      message:
        'Contenido encriptado y bloqueado hasta que llegue la medianoche de este día.',
      is_ready: dayNumber <= 18 || dayNumber === 24,
      opened_at: null,
      attachments: [
        {
          id: `att-p-locked-${dayNumber}`,
          day_id: dayId,
          calendar_id: 'adv-cal-partner-to-me',
          relationship_id: 'rel-demo-8f92a1',
          type: dayNumber % 2 === 0 ? 'audio' : 'letter',
          title: 'Sorpresa bloqueada',
          content_text: null,
          media_url: null,
          external_url: null,
          music_provider: null,
          file_name: null,
          file_size_bytes: null,
          mime_type: null,
          duration_seconds: 42,
          sort_order: 0,
          created_at: new Date().toISOString(),
        },
      ],
    };
  });
}

function buildDemoMyCreatorAdventDays(): AdventDay[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const dayNumber = idx + 1;
    const unlockDate = `${currentYear}-${monthPadded}-${String(dayNumber).padStart(2, '0')}`;
    const dayId = `my-adv-day-${dayNumber}`;

    if (dayNumber <= 5) {
      return {
        id: dayId,
        calendar_id: 'adv-cal-me-to-partner',
        relationship_id: 'rel-demo-8f92a1',
        day_number: dayNumber,
        unlock_date: unlockDate,
        title: `Nuestro recuerdo #${dayNumber}`,
        message:
          'Cada mañana de este mes quiero sacarte una sonrisa apenas despiertes.',
        is_ready: true,
        opened_at:
          dayNumber <= 2
            ? `${currentYear}-${monthPadded}-0${dayNumber}T08:40:00.000Z`
            : null,
        attachments: [
          {
            id: `att-my-${dayNumber}`,
            day_id: dayId,
            calendar_id: 'adv-cal-me-to-partner',
            relationship_id: 'rel-demo-8f92a1',
            type: dayNumber === 1 ? 'photo' : dayNumber === 2 ? 'music' : 'letter',
            title:
              dayNumber === 1
                ? 'Foto de nuestro viaje al mar'
                : dayNumber === 2
                ? 'Canción en Spotify para empezar el día'
                : 'Carta breve de buenos días',
            content_text: 'Te amo con todo mi corazón.',
            media_url:
              dayNumber === 1
                ? 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80'
                : null,
            external_url:
              dayNumber === 2
                ? 'https://open.spotify.com/track/1dGr1c8CrMLDpV6mPbImSI'
                : null,
            music_provider: dayNumber === 2 ? 'spotify' : null,
            file_name: null,
            file_size_bytes: null,
            mime_type: null,
            duration_seconds: null,
            sort_order: 0,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }

    return {
      id: dayId,
      calendar_id: 'adv-cal-me-to-partner',
      relationship_id: 'rel-demo-8f92a1',
      day_number: dayNumber,
      unlock_date: unlockDate,
      title: '',
      message: '',
      is_ready: false,
      opened_at: null,
      attachments: [],
    };
  });
}

export const DEMO_MY_ADVENT_CALENDAR: AdventCalendar = {
  id: 'adv-cal-me-to-partner',
  relationship_id: 'rel-demo-8f92a1',
  created_by: 'user-android-01',
  recipient_id: 'user-ios-02',
  title: '24 Sorpresas para Sofía',
  subtitle: 'Creado por ti · Los días futuros están bloqueados para ella',
  start_date: `${currentYear}-${monthPadded}-01`,
  total_days: 24,
  strict_date_lock: true,
  is_active: true,
  days: buildDemoMyCreatorAdventDays(),
};

export const DEMO_PARTNER_ADVENT_CALENDAR: AdventCalendar = {
  id: 'adv-cal-partner-to-me',
  relationship_id: 'rel-demo-8f92a1',
  created_by: 'user-ios-02',
  recipient_id: 'user-android-01',
  title: 'El Adviento de Sofía para Ti',
  subtitle: 'Solo puedes abrir hasta el día de hoy · El resto sigue con candado',
  start_date: `${currentYear}-${monthPadded}-01`,
  total_days: 24,
  strict_date_lock: true,
  is_active: true,
  days: buildDemoPartnerAdventDays(),
};

export const DEMO_COUPLE_CONTEXT: CoupleSpaceContext = {
  isConfigured: false,
  relationship: {
    id: 'rel-demo-8f92a1',
    title: 'Nuestra Historia',
    code_invite: 'NH-4K9V2M',
    meeting_date: '2023-04-14T18:30:00.000Z',
    anniversary_date: '2023-09-21T20:00:00.000Z',
    marriage_date: null,
    status: 'active',
    theme_palette: 'warm-rose',
    created_at: '2023-09-21T20:00:00.000Z',
  },
  currentUser: {
    id: 'user-android-01',
    email: 'yo@nuestrahistoria.app',
    full_name: 'Mateo',
    birthdate: '1997-08-12',
    avatar_url: null,
    current_mood: 'loved',
    mood_note: 'Pensando en nuestra cena del viernes',
    mood_updated_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    preferences: {
      zodiac_sign: 'Leo',
      love_languages: ['Tiempo de calidad', 'Contacto físico'],
      likes: ['Café de especialidad', 'Caminatas nocturnas', 'Fotografía análoga'],
      dislikes: ['Lugares con demasiado ruido', 'Comida muy dulce'],
      favorites: {
        foods: ['Ramen artesanal', 'Tacos de ribeye', 'Tiramisú'],
        flowers: ['Eucalipto y olivo'],
        colors: ['Verde bosque', 'Terracota'],
        coffee_or_tea: 'Flat White con leche de avena',
        music_artists: ['Khruangbin', 'Jorge Drexler'],
        perfume: 'Le Labo Santal 33',
      },
      sizes: {
        shirt: 'M',
        pants: '32',
        shoes: '27.5 MX',
        ring: '9',
      },
      wishlist_places: ['Oaxaca', 'Kioto en otoño', 'Viñedos en Valle de Guadalupe'],
      gift_wishlist: ['Libro de fotografía de calle', 'Termo minimalista para café'],
    },
    created_at: '2023-09-21T20:00:00.000Z',
  },
  partnerUser: {
    id: 'user-ios-02',
    email: 'pareja@nuestrahistoria.app',
    full_name: 'Sofía',
    birthdate: '1998-03-24',
    avatar_url: null,
    current_mood: 'radiant',
    mood_note: 'Feliz por vernos mañana temprano',
    mood_updated_at: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    preferences: {
      zodiac_sign: 'Aries',
      love_languages: ['Palabras de afirmación', 'Detalles espontáneos'],
      likes: ['Atardeceres en terraza', 'Librerías independientes', 'Cerámica'],
      dislikes: ['Impuntualidad sin avisar', 'Clima muy frío sin abrigo'],
      favorites: {
        foods: ['Pasta fresca al tartufo', 'Matcha Helado', 'Croissant de almendra'],
        flowers: ['Peonías rosas', 'Tulipanes blancos'],
        colors: ['Rosa empolvado', 'Marfil cálido', 'Vino tinto'],
        coffee_or_tea: 'Iced Matcha Latte con vainilla',
        music_artists: ['Natalia Lafourcade', 'Men I Trust'],
        perfume: 'Byredo Gypsy Water',
      },
      sizes: {
        shirt: 'S',
        pants: '26 / S',
        shoes: '24 MX',
        ring: '6.5',
      },
      wishlist_places: [
        'Cabaña en el bosque con chimenea',
        'San Miguel de Allende',
        'Costa Amalfitana',
      ],
      gift_wishlist: [
        'Taza de cerámica hecha a mano',
        'Collar delicado en baño de oro',
        'Velas aromáticas de higo y madera',
      ],
    },
    created_at: '2023-09-21T20:05:00.000Z',
  },
  flashbacks: [
    {
      source_type: 'memory',
      item_id: 'mem-flashback-1',
      title: 'Tarde de lluvia, vino y promesas',
      description:
        'Nos quedamos atrapados por la tormenta en aquella cafetería pequeña. Hablamos durante cuatro horas seguidas sin mirar el teléfono.',
      event_date: oneYearAgoDate,
      years_ago: 1,
      media_url:
        'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=80',
      location: 'Café Botánico',
      mood: 'memory',
    },
    {
      source_type: 'date_met',
      item_id: 'date-flashback-2',
      title: 'Caminata al atardecer en el mirador',
      description:
        'Llevamos pan recién horneado y vimos cómo se encendían las luces de la ciudad.',
      event_date: twoYearsAgoDate,
      years_ago: 2,
      media_url: null,
      location: 'Mirador del Valle',
      mood: 'romantic',
    },
  ],
  datesMet: [
    {
      id: 'dm-1',
      relationship_id: 'rel-demo-8f92a1',
      date: `${currentYear}-${monthPadded}-02`,
      note: 'Desayuno largo de domingo, compramos flores y leímos juntos.',
      location: 'Panadería Rosetta',
      mood: 'peaceful',
      photo_url:
        'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80',
      created_by: 'user-android-01',
      created_at: new Date().toISOString(),
    },
    {
      id: 'dm-2',
      relationship_id: 'rel-demo-8f92a1',
      date: `${currentYear}-${monthPadded}-04`,
      note: 'Cena íntima después del trabajo para celebrar el cierre de proyecto.',
      location: 'Bistró Meroma',
      mood: 'romantic',
      photo_url: null,
      created_by: 'user-ios-02',
      created_at: new Date().toISOString(),
    },
    {
      id: 'dm-3',
      relationship_id: 'rel-demo-8f92a1',
      date: `${currentYear}-${monthPadded}-08`,
      note: 'Tarde de cine de arte y caminata bajo las jacarandas.',
      location: 'Cineteca Nacional',
      mood: 'radiant',
      photo_url: null,
      created_by: 'user-android-01',
      created_at: new Date().toISOString(),
    },
    {
      id: 'dm-4',
      relationship_id: 'rel-demo-8f92a1',
      date: `${currentYear}-${monthPadded}-12`,
      note: 'Cocinamos pasta desde cero con música en vinilo.',
      location: 'Nuestro depa',
      mood: 'cozy',
      photo_url: null,
      created_by: 'user-ios-02',
      created_at: new Date().toISOString(),
    },
    {
      id: 'dm-5',
      relationship_id: 'rel-demo-8f92a1',
      date: `${currentYear}-${monthPadded}-15`,
      note: 'Escapada de sábado a caminar por el bosque y tomar chocolate caliente.',
      location: 'Parque Nacional Desierto de los Leones',
      mood: 'adventure',
      photo_url: null,
      created_by: 'user-android-01',
      created_at: new Date().toISOString(),
    },
  ],
  memories: [
    {
      id: 'mem-01',
      relationship_id: 'rel-demo-8f92a1',
      title: 'Nuestro primer viaje juntos frente al mar',
      description:
        'Despertar sin alarmas escuchando las olas. Ahí supimos que viajar juntos era nuestro lugar seguro.',
      memory_date: `${currentYear}-02-14`,
      media_urls: [
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=900&q=80',
      ],
      tags: ['viajes', 'mar', 'aniversarios'],
      location: 'Punta Cometa, Oaxaca',
      entry_type: 'memory',
      is_favorite: true,
      created_by: 'user-android-01',
      created_at: '2026-02-15T10:00:00Z',
    },
    {
      id: 'mem-02',
      relationship_id: 'rel-demo-8f92a1',
      title: 'La conversación que nos hizo más fuertes',
      description:
        'Fue una semana pesada y llena de estrés laboral, pero en vez de distanciarnos nos sentamos a escucharnos sin juzgar. Salimos más unidos que nunca.',
      memory_date: `${currentYear}-01-19`,
      media_urls: [],
      tags: ['crecimiento', 'equipo'],
      location: 'Casa',
      entry_type: 'resilience',
      is_favorite: true,
      created_by: 'user-ios-02',
      created_at: '2026-01-20T10:00:00Z',
    },
    {
      id: 'mem-03',
      relationship_id: 'rel-demo-8f92a1',
      title: 'Tarde de lluvia, vino y promesas',
      description:
        'Nos quedamos atrapados por la tormenta en aquella cafetería pequeña. Hablamos durante cuatro horas seguidas sin mirar el teléfono.',
      memory_date: oneYearAgoDate,
      media_urls: [
        'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=80',
      ],
      tags: ['citas', 'lluvia', 'favoritos'],
      location: 'Café Botánico',
      entry_type: 'memory',
      is_favorite: true,
      created_by: 'user-android-01',
      created_at: oneYearAgoDate,
    },
    {
      id: 'mem-04',
      relationship_id: 'rel-demo-8f92a1',
      title: '1,000 días desde que nuestros caminos se cruzaron',
      description:
        'Hito desbloqueado en nuestra línea del tiempo: mil amaneceres compartiendo la vida.',
      memory_date: `${currentYear - 1}-12-10`,
      media_urls: [],
      tags: ['hitos', 'aniversarios'],
      location: 'Terraza Roma',
      entry_type: 'milestone',
      is_favorite: false,
      created_by: 'user-android-01',
      created_at: `${currentYear - 1}-12-10`,
    },
  ],
  specialDates: [
    {
      id: 'sd-1',
      relationship_id: 'rel-demo-8f92a1',
      title: 'Aniversario de Noviazgo',
      date: '2023-09-21',
      category: 'aniversario',
      is_recurring: true,
      notify_days_before: 7,
    },
    {
      id: 'sd-2',
      relationship_id: 'rel-demo-8f92a1',
      title: 'Cumpleaños de Sofía',
      date: '1998-03-24',
      category: 'cumpleaños',
      is_recurring: true,
      notify_days_before: 14,
    },
    {
      id: 'sd-3',
      relationship_id: 'rel-demo-8f92a1',
      title: 'Escapada de Invierno al Bosque',
      date: `${currentYear}-12-18`,
      category: 'viaje',
      is_recurring: false,
      notify_days_before: 5,
    },
  ],
  currentPrompt: {
    id: 'prompt-wk-current',
    prompt_text:
      '¿Qué pequeño momento de esta semana te hizo sentir más amado/a y en paz conmigo?',
    category: 'gratitud',
    week_order: 1,
    is_active: true,
  },
  myCheckin: null,
  partnerHasAnswered: true,
  partnerCheckin: {
    id: 'chk-partner-current',
    relationship_id: 'rel-demo-8f92a1',
    prompt_id: 'prompt-wk-current',
    user_id: 'user-ios-02',
    week_number: weekNumber,
    year,
    answer_text:
      'Cuando notaste que estaba agotada el martes y me preparaste té sin que tuviera que pedirlo, abrazándome en silencio por diez minutos.',
    mood_rating: 5,
    answered_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  pastCheckins: [
    {
      week_number: Math.max(1, weekNumber - 1),
      year,
      prompt: {
        id: 'prompt-wk-prev',
        prompt_text:
          '¿Qué sueño o plan para los próximos 6 meses te ilusiona más construir juntos?',
        category: 'futuro',
        week_order: 2,
        is_active: true,
      },
      myAnswer: {
        id: 'chk-past-me',
        relationship_id: 'rel-demo-8f92a1',
        prompt_id: 'prompt-wk-prev',
        user_id: 'user-android-01',
        week_number: Math.max(1, weekNumber - 1),
        year,
        answer_text:
          'Planear nuestra ruta por Oaxaca y empezar nuestro fondo de ahorro para el próximo hogar.',
        mood_rating: 5,
        answered_at: new Date(Date.now() - 86400000 * 7).toISOString(),
      },
      partnerAnswer: {
        id: 'chk-past-partner',
        relationship_id: 'rel-demo-8f92a1',
        prompt_id: 'prompt-wk-prev',
        user_id: 'user-ios-02',
        week_number: Math.max(1, weekNumber - 1),
        year,
        answer_text:
          'Tener nuestro rincón de lectura listo y hacer ese viaje largo en carretera escuchando nuestras playlists.',
        mood_rating: 5,
        answered_at: new Date(Date.now() - 86400000 * 7).toISOString(),
      },
    },
  ],
  entryComments: [
    {
      id: 'cmt-demo-1',
      relationship_id: 'rel-demo-8f92a1',
      target_type: 'memory',
      target_id: 'mem-01',
      user_id: 'user-ios-02',
      author_name: 'Sofía',
      feeling_badge: 'Paz total 🤍',
      comment_text:
        'Ese día frente al mar sentí una calma que no había sentido en años. Gracias por ese viaje.',
      created_at: new Date().toISOString(),
    },
  ],
  totalPromptsCount: 72,
  nextWeekVotes: [],
  currentWeekWinningCategory: null,
  dailySongs: [],
  myAdventCalendar: DEMO_MY_ADVENT_CALENDAR,
  partnerAdventCalendar: DEMO_PARTNER_ADVENT_CALENDAR,
};
