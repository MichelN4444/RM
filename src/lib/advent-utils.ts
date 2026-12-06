import type {
  AdventAttachment,
  AdventAttachmentType,
  AdventColorPalette,
  AdventDay,
  AdventDoorStyle,
  MusicProvider,
} from '@/types/database';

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

export function isAttachmentDownloadable(att: AdventAttachment): boolean {
  if (att.type === 'music' || att.type === 'gift') return false;
  if (att.type === 'letter') return Boolean(att.content_text?.trim());
  return Boolean(att.media_url && !att.media_url.startsWith('#'));
}

export function buildAttachmentFileName(
  att: AdventAttachment,
  dayNumber: number
): string {
  if (att.file_name?.trim()) {
    return `Dia-${dayNumber}-${att.file_name.trim()}`;
  }

  const slugTitle = (att.title || att.type)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  const extByMime: Record<string, string> = {
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/wav': 'wav',
    'audio/ogg': 'ogg',
    'application/pdf': 'pdf',
    'text/plain': 'txt',
  };

  let ext = (att.mime_type && extByMime[att.mime_type]) || '';
  if (!ext) {
    if (att.type === 'photo') ext = 'jpg';
    else if (att.type === 'video') ext = 'mp4';
    else if (att.type === 'audio') ext = 'webm';
    else if (att.type === 'doc') ext = 'pdf';
    else ext = 'txt';
  }

  return `Dia-${dayNumber}-${slugTitle || 'sorpresa'}.${ext}`;
}

function triggerBrowserDownload(href: string, fileName: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Descarga en el teléfono o PC cualquier adjunto permitido del Calendario de Adviento:
 * Fotos, videos, notas de voz / audios, documentos (PDF/Word) y cartas (.txt).
 * Excluye enlaces de streaming (Spotify / Apple Music).
 */
export async function downloadAdventAttachment(
  att: AdventAttachment,
  dayNumber: number,
  senderName: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !isAttachmentDownloadable(att)) {
    return false;
  }

  const fileName = buildAttachmentFileName(att, dayNumber);

  // 1. Si es una Carta sellada, generamos un archivo .txt de recuerdo
  if (att.type === 'letter') {
    const header = `Carta del Día ${dayNumber} — De ${senderName}\n${
      att.title ? `Título: ${att.title}\n` : ''
    }${'─'.repeat(42)}\n\n`;
    const blob = new Blob([header + (att.content_text || '')], {
      type: 'text/plain;charset=utf-8',
    });
    const blobUrl = URL.createObjectURL(blob);
    triggerBrowserDownload(blobUrl, fileName);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    return true;
  }

  const mediaUrl = att.media_url;
  if (!mediaUrl) return false;

  // 2. Data URLs o Blob URLs locales
  if (mediaUrl.startsWith('data:') || mediaUrl.startsWith('blob:')) {
    triggerBrowserDownload(mediaUrl, fileName);
    return true;
  }

  // 3. URLs remotas (Supabase Storage / HTTPS): convertir a Blob local para forzar descarga real en móvil
  try {
    const response = await fetch(mediaUrl);
    if (!response.ok) throw new Error('Respuesta de red inválida');
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    triggerBrowserDownload(blobUrl, fileName);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
    return true;
  } catch {
    // Fallback nativo de Supabase Storage con cabecera Content-Disposition
    const sep = mediaUrl.includes('?') ? '&' : '?';
    const fallbackUrl = mediaUrl.includes('supabase.co')
      ? `${mediaUrl}${sep}download=${encodeURIComponent(fileName)}`
      : mediaUrl;
    window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
    return true;
  }
}

export interface AdventThemeTokens {
  id: Exclude<AdventColorPalette, 'auto'>;
  name: string;
  seasonBadge: string;
  swatchHex: string;
  boardBg: string;
  boardBorder: string;
  primaryBg: string;
  primaryText: string;
  accentBg: string;
  mutedText: string;
  lockedBg: string;
  lockedBorder: string;
  readyCardBg: string;
  readyCardBorder: string;
}

export const ADVENT_THEME_PALETTES: Record<
  Exclude<AdventColorPalette, 'auto'>,
  AdventThemeTokens
> = {
  green: {
    id: 'green',
    name: 'Verde Bosque',
    seasonBadge: 'Temporada Decembrina 🎄',
    swatchHex: '#2B4C3E',
    boardBg: 'bg-[#F7F3EA]',
    boardBorder: 'border-[#DFD8CA]',
    primaryBg: 'bg-[#2B4C3E]',
    primaryText: 'text-[#2B4C3E]',
    accentBg: 'bg-[#A9383B]',
    mutedText: 'text-[#5F6C62]',
    lockedBg: 'bg-[#ECE8DE]',
    lockedBorder: 'border-[#DDD6C7]',
    readyCardBg: 'bg-[#FBF8F1]',
    readyCardBorder: 'border-[#C5D1C4]',
  },
  red: {
    id: 'red',
    name: 'Rojo Amor',
    seasonBadge: 'Amor y Amistad ♥',
    swatchHex: '#B83244',
    boardBg: 'bg-[#FDF4F5]',
    boardBorder: 'border-[#F2D5DA]',
    primaryBg: 'bg-[#B83244]',
    primaryText: 'text-[#8F2130]',
    accentBg: 'bg-[#D94B5E]',
    mutedText: 'text-[#7D4B53]',
    lockedBg: 'bg-[#F6E6E9]',
    lockedBorder: 'border-[#EAD0D5]',
    readyCardBg: 'bg-[#FFF9FA]',
    readyCardBorder: 'border-[#E8B8C1]',
  },
  wine: {
    id: 'wine',
    name: 'Vino Íntimo',
    seasonBadge: 'Romance Clásico 🍷',
    swatchHex: '#6E2E3A',
    boardBg: 'bg-[#FAF3F4]',
    boardBorder: 'border-[#E6D2D6]',
    primaryBg: 'bg-[#6E2E3A]',
    primaryText: 'text-[#5C232E]',
    accentBg: 'bg-[#8C4A52]',
    mutedText: 'text-[#73555B]',
    lockedBg: 'bg-[#EFE5E7]',
    lockedBorder: 'border-[#DFCDD1]',
    readyCardBg: 'bg-[#FFF9FA]',
    readyCardBorder: 'border-[#D8B9BF]',
  },
  blue: {
    id: 'blue',
    name: 'Azul Noche',
    seasonBadge: 'Cielo Estrellado ✨',
    swatchHex: '#27486B',
    boardBg: 'bg-[#F2F6FB]',
    boardBorder: 'border-[#D2DFEE]',
    primaryBg: 'bg-[#27486B]',
    primaryText: 'text-[#213E5E]',
    accentBg: 'bg-[#3C6E9E]',
    mutedText: 'text-[#536980]',
    lockedBg: 'bg-[#E5EDF6]',
    lockedBorder: 'border-[#CFDCEB]',
    readyCardBg: 'bg-[#F9FBFE]',
    readyCardBorder: 'border-[#B8CCE3]',
  },
  yellow: {
    id: 'yellow',
    name: 'Amarillo Miel',
    seasonBadge: 'Días de Sol ☀️',
    swatchHex: '#B57D1E',
    boardBg: 'bg-[#FDF8EC]',
    boardBorder: 'border-[#EDE0BE]',
    primaryBg: 'bg-[#8A5D14]',
    primaryText: 'text-[#6E490D]',
    accentBg: 'bg-[#C78A24]',
    mutedText: 'text-[#7A6643]',
    lockedBg: 'bg-[#F4EDDA]',
    lockedBorder: 'border-[#E5D8B8]',
    readyCardBg: 'bg-[#FFFCF4]',
    readyCardBorder: 'border-[#DEC995]',
  },
};

export function resolveAdventTheme(
  palette: AdventColorPalette | undefined,
  date: Date = new Date()
): AdventThemeTokens {
  if (palette && palette !== 'auto' && ADVENT_THEME_PALETTES[palette]) {
    return ADVENT_THEME_PALETTES[palette];
  }

  const month = date.getMonth(); // 0 = Ene, 1 = Feb, 11 = Dic
  if (month === 11) return ADVENT_THEME_PALETTES.green; // Diciembre
  if (month === 1) return ADVENT_THEME_PALETTES.red; // Febrero
  if (month >= 2 && month <= 4) return ADVENT_THEME_PALETTES.yellow; // Primavera
  if (month >= 5 && month <= 7) return ADVENT_THEME_PALETTES.blue; // Verano
  return ADVENT_THEME_PALETTES.wine; // Otoño / Enero
}

export type SingleCapsuleShape = 'gift' | 'envelope' | 'box' | 'door';

export function resolveCapsuleShape(
  day: AdventDay,
  doorStyle: AdventDoorStyle = 'mixed'
): SingleCapsuleShape {
  if (doorStyle === 'gifts') return 'gift';
  if (doorStyle === 'envelopes') return 'envelope';
  if (doorStyle === 'boxes') return 'box';
  if (doorStyle === 'doors') return 'door';

  // Estilo Mixto Dinámico: alterna según contenido o número de día
  if (day.attachments.some((a) => a.type === 'letter')) return 'envelope';
  if (day.attachments.some((a) => a.type === 'gift')) return 'gift';

  const mod = day.day_number % 4;
  if (mod === 1) return 'gift';
  if (mod === 2) return 'envelope';
  if (mod === 3) return 'box';
  return 'door';
}
