import type { AdventAttachmentType, MusicProvider } from '@/types/database';

export interface ParsedMusicEmbed {
  provider: MusicProvider;
  providerLabel: string;
  embedUrl: string | null;
  cleanUrl: string;
  embedHeight: number;
}

/**
 * Convierte enlaces de Spotify o Apple Music (iMusic) en reproductores embebidos oficiales.
 * Soporta rutas regionales como /intl-es/ en Spotify y parámetros ?i= en Apple Music.
 */
export function parseMusicLink(rawUrl: string): ParsedMusicEmbed {
  const trimmed = rawUrl.trim();

  // 1. Detectar Spotify (track, album, playlist, episode)
  const spotifyRegex =
    /open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]+)/i;
  const spotifyMatch = trimmed.match(spotifyRegex);

  if (spotifyMatch) {
    const [, kind, id] = spotifyMatch;
    const isCompact = kind === 'track' || kind === 'episode';
    return {
      provider: 'spotify',
      providerLabel: 'Spotify',
      embedUrl: `https://open.spotify.com/embed/${kind.toLowerCase()}/${id}?utm_source=generator`,
      cleanUrl: trimmed,
      embedHeight: isCompact ? 152 : 352,
    };
  }

  if (trimmed.includes('spotify.com') || trimmed.includes('spotify.link')) {
    return {
      provider: 'spotify',
      providerLabel: 'Spotify',
      embedUrl: null,
      cleanUrl: trimmed,
      embedHeight: 152,
    };
  }

  // 2. Detectar Apple Music / iMusic (music.apple.com o itunes.apple.com)
  const appleRegex =
    /https?:\/\/(?:music|itunes)\.apple\.com\/([a-zA-Z]{2}\/[^\s]+)/i;
  const appleMatch = trimmed.match(appleRegex);

  if (appleMatch) {
    const pathAndQuery = appleMatch[1];
    const isSingleTrack =
      pathAndQuery.includes('?i=') || pathAndQuery.includes('/song/');
    return {
      provider: 'apple_music',
      providerLabel: 'Apple Music / iMusic',
      embedUrl: `https://embed.music.apple.com/${pathAndQuery}`,
      cleanUrl: trimmed,
      embedHeight: isSingleTrack ? 175 : 380,
    };
  }

  if (trimmed.includes('apple.com')) {
    return {
      provider: 'apple_music',
      providerLabel: 'Apple Music / iMusic',
      embedUrl: null,
      cleanUrl: trimmed,
      embedHeight: 175,
    };
  }

  return {
    provider: 'other',
    providerLabel: 'Enlace Musical',
    embedUrl: null,
    cleanUrl: trimmed,
    embedHeight: 152,
  };
}

export interface AdventLockEvaluation {
  isLockedForRecipient: boolean;
  canViewContent: boolean;
  isTodayDoor: boolean;
  daysUntilUnlock: number;
  hoursUntilUnlock: number;
  formattedUnlockDate: string;
  countdownLabel: string;
}

export function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calcula si una puerta del Calendario de Adviento está bloqueada para la pareja receptora.
 */
export function evaluateAdventDoorLock(
  unlockDateIso: string,
  now: Date = new Date(),
  viewerIsCreator = false,
  strictDateLock = true
): AdventLockEvaluation {
  const todayIso = toLocalIsoDate(now);
  const [y, m, d] = unlockDateIso.split('-').map(Number);
  const unlockMidnight = new Date(y, m - 1, d, 0, 0, 0, 0);

  const isFutureDate = todayIso < unlockDateIso;
  const isLockedForRecipient = strictDateLock && isFutureDate;
  const canViewContent = viewerIsCreator || !isLockedForRecipient;
  const isTodayDoor = todayIso === unlockDateIso;

  const diffMs = Math.max(0, unlockMidnight.getTime() - now.getTime());
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  const daysUntilUnlock = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hoursUntilUnlock = Math.max(1, totalHours % 24);

  const formattedUnlockDate = unlockMidnight.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
  });

  let countdownLabel = 'Disponible hoy';
  if (isLockedForRecipient) {
    if (daysUntilUnlock === 0) {
      countdownLabel = `Se abre en ${totalHours}h`;
    } else if (daysUntilUnlock === 1) {
      countdownLabel = `Mañana · ${hoursUntilUnlock}h`;
    } else {
      countdownLabel = `En ${daysUntilUnlock} días (${formattedUnlockDate})`;
    }
  }

  return {
    isLockedForRecipient,
    canViewContent,
    isTodayDoor,
    daysUntilUnlock,
    hoursUntilUnlock,
    formattedUnlockDate,
    countdownLabel,
  };
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return 'Archivo listo';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface SurpriseIdeaPrompt {
  id: string;
  category: AdventAttachmentType;
  badge: string;
  messageSuggestion: string;
  attachmentHint: string;
}

export const ADVENT_SURPRISE_IDEAS: SurpriseIdeaPrompt[] = [
  {
    id: 'idea-audio',
    category: 'audio',
    badge: 'Nota de Voz Íntima',
    messageSuggestion:
      'Cierra los ojos un minuto mientras escuchas este audio que grabé pensando en ti antes de dormir.',
    attachmentHint:
      'Graba 30 segundos contándole qué sentiste la primera vez que se tomaron de la mano.',
  },
  {
    id: 'idea-music',
    category: 'music',
    badge: 'Spotify / iMusic',
    messageSuggestion:
      'Cada vez que suena esta canción en mis audífonos, inevitablemente apareces tú en mi mente.',
    attachmentHint:
      'Pega el enlace de esa canción de Spotify o Apple Music que define su historia.',
  },
  {
    id: 'idea-letter',
    category: 'letter',
    badge: 'Carta Sellada',
    messageSuggestion:
      'Hoy quería dejarte por escrito todas las cosas pequeñas que admiro de ti y a veces olvido decirte.',
    attachmentHint:
      'Abre el módulo Carta para redactar una carta en sobre lacrado.',
  },
  {
    id: 'idea-doc',
    category: 'doc',
    badge: 'Documento / PDF Sorpresa',
    messageSuggestion:
      'Guarda bien el archivo adjunto de hoy... porque lo vamos a necesitar muy pronto.',
    attachmentHint:
      'Adjunta un PDF con entradas de cine/concierto, reservación de cena o un itinerario secreto.',
  },
  {
    id: 'idea-photo',
    category: 'photo',
    badge: 'Foto Inédita',
    messageSuggestion:
      'Tenía esta foto guardada en mi carrete y nunca te había contado lo feliz que fui en ese instante.',
    attachmentHint:
      'Sube una foto espontánea de tu galería que tu pareja aún no haya visto.',
  },
  {
    id: 'idea-gift',
    category: 'gift',
    badge: 'Vale de Pareja',
    messageSuggestion:
      'Hoy tienes permiso oficial de canjear este regalo cuando tú decidas, sin fecha de vencimiento.',
    attachmentHint:
      'Crea un vale por desayuno en la cama, masaje de espalda o elegir la próxima escapada.',
  },
];
