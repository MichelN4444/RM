'use client';

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Disc3,
  Play,
  Pause,
  Lock,
  Plus,
  ExternalLink,
  Music2,
  Sparkles,
  Trash2,
  CalendarClock,
  CalendarDays,
  Volume2,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  deleteDailySongAction,
  previewDailySongLinkAction,
  scheduleDailySongAction,
} from '@/app/actions/couple-actions';
import { parseMusicLink, toLocalIsoDate } from '@/lib/advent-utils';
import { formatDisplayName } from '@/lib/utils';
import { SongHistoryModal } from './SongHistoryModal';
import type { DailySong } from '@/types/database';

interface DailySongModuleProps {
  relationshipId: string;
  currentUserId: string;
  currentUserName: string;
  initialSongs: DailySong[];
  initialNowIso: string;
  compactFloatingOnly?: boolean;
}

export function DailySongModule({
  relationshipId,
  currentUserId,
  currentUserName,
  initialSongs,
  initialNowIso,
  compactFloatingOnly = false,
}: DailySongModuleProps) {
  const [songs, setSongs] = useState<DailySong[]>(initialSongs);
  useEffect(() => {
    setSongs(initialSongs);
  }, [initialSongs]);
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));
  const [isPlaying, setIsPlaying] = useState(false);
  const [waitingFirstTouch, setWaitingFirstTouch] = useState(false);
  const [showEmbedPlayer, setShowEmbedPlayer] = useState(false);
  const [showScheduler, setShowScheduler] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userManuallyPausedRef = useRef(false);

  useEffect(() => {
    setNow(new Date());
  }, []);

  // Construir ventana estricta: Hoy + máximo 7 días de anticipación (8 días en total)
  const weekSlots = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Array.from({ length: 8 }, (_, idx) => {
      const d = new Date(base.getTime() + idx * 86400000);
      const ymd = toLocalIsoDate(d);
      const dayLabel =
        idx === 0
          ? 'Hoy'
          : idx === 1
          ? 'Mañana'
          : d.toLocaleDateString('es-MX', { weekday: 'short' });
      const dayNum = d.toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short',
      });
      return { idx, ymd, dayLabel, dayNum };
    });
  }, [now]);

  const todayYmd = weekSlots[0]?.ymd || initialNowIso.slice(0, 10);

  const [selectedSlotYmd, setSelectedSlotYmd] = useState<string>(todayYmd);
  const [songUrlInput, setSongUrlInput] = useState('');
  const [customTitleInput, setCustomTitleInput] = useState('');
  const [dedicationInput, setDedicationInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Vista previa en vivo al pegar un enlace de Spotify / Apple Music
  const [linkPreview, setLinkPreview] = useState<{
    provider: string;
    songTitle: string;
    artistName: string | null;
    coverUrl: string | null;
    previewAudioUrl: string | null;
  } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isPreviewAudioPlaying, setIsPreviewAudioPlaying] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewReqIdRef = useRef(0);

  useEffect(() => {
    setSelectedSlotYmd(todayYmd);
  }, [todayYmd]);

  // Resolver vista previa automáticamente al pegar un link de música
  useEffect(() => {
    const trimmed = songUrlInput.trim();

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setIsPreviewAudioPlaying(false);
    }

    const looksLikeMusicUrl =
      /^https?:\/\//i.test(trimmed) &&
      (trimmed.includes('spotify.com') ||
        trimmed.includes('spotify.link') ||
        trimmed.includes('music.apple.com') ||
        trimmed.includes('itunes.apple.com'));

    if (!looksLikeMusicUrl) {
      setLinkPreview(null);
      setIsLoadingPreview(false);
      return;
    }

    const reqId = ++previewReqIdRef.current;
    setIsLoadingPreview(true);

    const timer = setTimeout(async () => {
      try {
        const res = await previewDailySongLinkAction(trimmed);
        if (previewReqIdRef.current !== reqId) return;
        if (res.ok && res.preview) {
          setLinkPreview({
            provider: res.preview.provider,
            songTitle: res.preview.songTitle,
            artistName: res.preview.artistName,
            coverUrl: res.preview.coverUrl,
            previewAudioUrl: res.preview.previewAudioUrl,
          });
        } else {
          setLinkPreview(null);
        }
      } catch {
        if (previewReqIdRef.current === reqId) {
          setLinkPreview(null);
        }
      } finally {
        if (previewReqIdRef.current === reqId) {
          setIsLoadingPreview(false);
        }
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [songUrlInput]);

  const songsByDate = useMemo(() => {
    const map = new Map<string, DailySong>();
    for (const s of songs) {
      map.set(s.song_date, s);
    }
    return map;
  }, [songs]);

  const todaySong = songsByDate.get(todayYmd) || null;
  const selectedSlotSong = songsByDate.get(selectedSlotYmd) || null;
  const playedHistoryCount = useMemo(
    () =>
      songs.filter(
        (s) => s.song_date <= todayYmd && !s.is_locked_future_for_viewer
      ).length,
    [songs, todayYmd]
  );

  const pauseBackgroundAudio = () => {
    userManuallyPausedRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  // Motor Autoplay al abrir la app (con desbloqueo automático al primer toque en iOS/Android)
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !todaySong?.preview_audio_url) {
      setIsPlaying(false);
      setWaitingFirstTouch(false);
      return;
    }

    audioEl.volume = 0.78;
    userManuallyPausedRef.current = false;

    const tryAutoplay = async () => {
      try {
        await audioEl.play();
        setIsPlaying(true);
        setWaitingFirstTouch(false);
      } catch {
        // El navegador móvil espera el primer gesto táctil para activar sonido
        setWaitingFirstTouch(true);
      }
    };

    tryAutoplay();

    const unlockOnFirstGesture = () => {
      if (userManuallyPausedRef.current || !audioRef.current) return;
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setWaitingFirstTouch(false);
        })
        .catch(() => {});
    };

    window.addEventListener('pointerdown', unlockOnFirstGesture, { once: true });
    window.addEventListener('touchstart', unlockOnFirstGesture, { once: true });
    window.addEventListener('keydown', unlockOnFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnFirstGesture);
      window.removeEventListener('touchstart', unlockOnFirstGesture);
      window.removeEventListener('keydown', unlockOnFirstGesture);
    };
  }, [todaySong?.id, todaySong?.preview_audio_url]);

  const togglePlayPause = async () => {
    const audioEl = audioRef.current;
    if (!audioEl) {
      setShowEmbedPlayer((v) => !v);
      return;
    }

    if (isPlaying) {
      userManuallyPausedRef.current = true;
      audioEl.pause();
      setIsPlaying(false);
    } else {
      userManuallyPausedRef.current = false;
      try {
        await audioEl.play();
        setIsPlaying(true);
        setWaitingFirstTouch(false);
      } catch {
        setShowEmbedPlayer(true);
      }
    }
  };

  const handleScheduleSong = (e: React.FormEvent) => {
    e.preventDefault();
    if (!songUrlInput.trim()) return;
    setFormError(null);

    if (songsByDate.has(selectedSlotYmd)) {
      setFormError('Ese día ya está ocupado y bloqueado con una canción.');
      return;
    }

    const cleanAuthor = formatDisplayName(currentUserName);

    startTransition(async () => {
      const res = await scheduleDailySongAction({
        relationshipId,
        songDate: selectedSlotYmd,
        authorName: cleanAuthor,
        sourceUrl: songUrlInput.trim(),
        customTitle: customTitleInput.trim() || undefined,
        dedicationNote: dedicationInput.trim() || undefined,
      });

      if (!res.ok || !res.song) {
        setFormError(
          res.error || 'No se pudo programar la canción para ese día.'
        );
        return;
      }

      setSongs((prev) => [...prev, res.song!]);
      setSongUrlInput('');
      setCustomTitleInput('');
      setDedicationInput('');
      setLinkPreview(null);
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        setIsPreviewAudioPlaying(false);
      }
      if (selectedSlotYmd === todayYmd) {
        setShowScheduler(false);
      }
    });
  };

  const toggleDraftPreviewAudio = async () => {
    const el = previewAudioRef.current;
    if (!el || !linkPreview?.previewAudioUrl) return;
    if (isPreviewAudioPlaying) {
      el.pause();
      setIsPreviewAudioPlaying(false);
      return;
    }
    pauseBackgroundAudio();
    try {
      el.src = linkPreview.previewAudioUrl;
      el.volume = 0.8;
      await el.play();
      setIsPreviewAudioPlaying(true);
    } catch {
      setIsPreviewAudioPlaying(false);
    }
  };

  const handleCancelOwnSong = (song: DailySong) => {
    if (audioRef.current && song.song_date === todayYmd) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    setSongs((prev) => prev.filter((s) => s.id !== song.id));
    startTransition(async () => {
      await deleteDailySongAction(song.id);
    });
  };

  const parsedTodayEmbed = todaySong?.source_url
    ? parseMusicLink(todaySong.source_url)
    : null;

  const spotifyDeepLink = useMemo(() => {
    if (!todaySong) return null;
    if (todaySong.spotify_url) return todaySong.spotify_url;
    if (todaySong.provider === 'spotify') return todaySong.source_url;
    const q = `${todaySong.song_title} ${todaySong.artist_name || ''}`.trim();
    return `https://open.spotify.com/search/${encodeURIComponent(q)}`;
  }, [todaySong]);

  const appleMusicDeepLink = useMemo(() => {
    if (!todaySong) return null;
    if (todaySong.apple_music_url) return todaySong.apple_music_url;
    if (todaySong.provider === 'apple_music') return todaySong.source_url;
    const q = `${todaySong.song_title} ${todaySong.artist_name || ''}`.trim();
    return `https://music.apple.com/mx/search?term=${encodeURIComponent(q)}`;
  }, [todaySong]);

  return (
    <>
      {/* Elemento de Audio Global Persistente (sigue sonando aunque cambien de pestaña) */}
      {todaySong?.preview_audio_url && (
        <audio
          ref={audioRef}
          src={todaySong.preview_audio_url}
          preload="auto"
          loop
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      {/* Si el usuario está en otra pestaña distinta a Inicio y hay canción hoy, mostramos mini-barra de vinilo */}
      {compactFloatingOnly ? (
        todaySong ? (
          <div className="rounded-2xl bg-nh-ink text-nh-bg px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={togglePlayPause}
                className="w-8 h-8 rounded-full bg-nh-primary text-white flex items-center justify-center shrink-0"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 ml-0.5" />
                )}
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {todaySong.song_title}
                </p>
                <p className="text-[10px] text-nh-hero-tint/80 truncate">
                  Canción de hoy · Por {formatDisplayName(todaySong.author_name)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowArchive(true)}
                title="Abrir archivo de canciones"
                className="px-2.5 py-1 rounded-xl bg-white/12 hover:bg-white/20 text-[11px] font-semibold text-nh-hero-tint inline-flex items-center gap-1 transition-colors"
              >
                <CalendarDays className="w-3 h-3" />
                <span>{playedHistoryCount}</span>
              </button>
              <Disc3
                className={`w-4 h-4 text-nh-hero-tint shrink-0 ${
                  isPlaying ? 'animate-spin' : ''
                }`}
              />
            </div>
          </div>
        ) : null
      ) : (
        /* Tarjeta Completa en el Inicio: Reproductor del Día + Programador Semanal con Bloqueo */
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, type: 'spring', stiffness: 280, damping: 26 }}
          className="rounded-[28px] bg-gradient-to-br from-nh-ink via-nh-primary-deep to-nh-primary-mid text-nh-bg p-5 sm:p-6 shadow-[0_18px_40px_-14px_rgba(35,25,23,0.4)] space-y-4"
        >
          {/* Cabecera */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 text-nh-hero-tint text-[10px] font-bold uppercase tracking-wider">
              <Music2 className="w-3.5 h-3.5" />
              <span>Canción del Día</span>
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => setShowArchive(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              >
                <CalendarDays className="w-3.5 h-3.5 text-nh-hero-tint" />
                <span>Archivo ({playedHistoryCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowScheduler((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              >
                <CalendarClock className="w-3.5 h-3.5 text-nh-hero-tint" />
                <span>{showScheduler ? 'Ocultar' : 'Programar'}</span>
              </button>
            </div>
          </div>

          {/* Canción Activa de Hoy */}
          {todaySong ? (
            <div className="space-y-3.5">
              <div className="flex items-center gap-3.5">
                {/* Disco de Vinilo Giratorio + Botón Play/Pause */}
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pausar canción' : 'Reproducir canción'}
                  className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full shrink-0 group focus:outline-none"
                >
                  <div
                    className={`w-full h-full rounded-full overflow-hidden border-2 border-nh-hero-tint/35 shadow-lg ${
                      isPlaying ? 'animate-[spin_9s_linear_infinite]' : ''
                    }`}
                  >
                    {todaySong.cover_url ? (
                      <img
                        src={todaySong.cover_url}
                        alt={todaySong.song_title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-nh-primary flex items-center justify-center">
                        <Disc3 className="w-8 h-8 text-nh-hero-tint" />
                      </div>
                    )}
                  </div>
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-xs text-white flex items-center justify-center border border-white/25">
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      )}
                    </span>
                  </span>
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-nh-hero-tint/90 font-medium">
                    {isPlaying ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                        Sonando ahora
                      </span>
                    ) : waitingFirstTouch ? (
                      <span className="text-amber-200">
                        Toca cualquier parte para sonar ♫
                      </span>
                    ) : (
                      <span>Pausada</span>
                    )}
                    <span>·</span>
                    <span className="truncate">
                      Por {formatDisplayName(todaySong.author_name)}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-serif font-semibold leading-snug truncate">
                    {todaySong.song_title}
                  </h3>

                  {todaySong.artist_name && (
                    <p className="text-xs text-white/75 truncate">
                      {todaySong.artist_name}
                    </p>
                  )}
                </div>
              </div>

              {todaySong.dedication_note && (
                <p className="text-xs text-nh-hero-tint/90 italic bg-white/8 rounded-2xl px-3.5 py-2.5 border border-white/10">
                  “{todaySong.dedication_note}”
                </p>
              )}

              {/* Botones Cruzados para Suscripción Spotify (Michel) y Suscripción iMusic (Renata) */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {spotifyDeepLink && (
                  <a
                    href={spotifyDeepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[125px] py-2 px-3 rounded-xl bg-[#1DB954]/20 hover:bg-[#1DB954]/30 border border-[#1DB954]/40 text-xs font-semibold text-emerald-100 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Abrir en Spotify</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {appleMusicDeepLink && (
                  <a
                    href={appleMusicDeepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[125px] py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/35 text-xs font-semibold text-rose-100 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Abrir en iMusic</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {parsedTodayEmbed?.embedUrl && (
                  <button
                    type="button"
                    onClick={() => setShowEmbedPlayer((v) => !v)}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-medium text-white/90 inline-flex items-center gap-1"
                  >
                    <span>Player</span>
                    {showEmbedPlayer ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              <AnimatePresence>
                {showEmbedPlayer && parsedTodayEmbed?.embedUrl && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden pt-1"
                  >
                    <iframe
                      title={todaySong.song_title}
                      src={parsedTodayEmbed.embedUrl}
                      width="100%"
                      height={152}
                      allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                      loading="lazy"
                      className="rounded-2xl border-0 w-full"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-white/8 border border-white/12 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-serif font-semibold">
                  Hoy aún está libre para dedicar una canción
                </p>
                <p className="text-xs text-white/75 mt-0.5">
                  Pega un link de tu Spotify o de su iMusic y sonará apenas
                  abran la app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSlotYmd(todayYmd);
                  setShowScheduler(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-nh-primary hover:bg-[#9E555E] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Poner canción hoy</span>
              </button>
            </div>
          )}

          {/* Agenda de 7 Días con Bloqueo Automático cuando un día ya tiene canción */}
          <AnimatePresence>
            {showScheduler && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden pt-2 border-t border-white/12 space-y-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-nh-hero-tint font-semibold">
                    Agenda semanal (máx. 7 días · 1 canción bloquea el día)
                  </span>
                </div>

                {/* Tira horizontal de los 8 días permitidos */}
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {weekSlots.map((slot) => {
                    const booked = songsByDate.get(slot.ymd);
                    const isSelected = selectedSlotYmd === slot.ymd;
                    return (
                      <button
                        key={slot.ymd}
                        type="button"
                        onClick={() => {
                          setSelectedSlotYmd(slot.ymd);
                          setFormError(null);
                        }}
                        className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center justify-between gap-1 ${
                          isSelected
                            ? 'bg-nh-bg text-nh-ink border-white font-bold shadow-xs'
                            : booked
                            ? 'bg-white/10 text-nh-hero-tint border-rose-300/30'
                            : 'bg-white/5 text-white/80 border-white/12 hover:bg-white/12'
                        }`}
                      >
                        <span className="text-[10px] capitalize leading-none">
                          {slot.dayLabel}
                        </span>
                        <span className="text-[11px] font-mono leading-tight">
                          {slot.dayNum.split(' ')[0]}
                        </span>
                        {booked ? (
                          <Lock className="w-3 h-3 text-amber-300" />
                        ) : (
                          <Plus className="w-3 h-3 opacity-65" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Estado del día seleccionado: Bloqueado vs Disponible para programar */}
                {selectedSlotSong ? (
                  <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-200 flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          Día bloqueado · Reservado por{' '}
                          {formatDisplayName(selectedSlotSong.author_name)}
                        </p>
                        <p className="text-[11px] text-white/75 truncate">
                          {selectedSlotSong.is_locked_future_for_viewer
                            ? 'Canción sorpresa — se revelará y sonará al llegar este día ✨'
                            : selectedSlotSong.song_title}
                        </p>
                      </div>
                    </div>

                    {selectedSlotSong.created_by === currentUserId && (
                      <button
                        type="button"
                        onClick={() => handleCancelOwnSong(selectedSlotSong)}
                        title="Liberar este día"
                        className="p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleScheduleSong} className="space-y-2.5">
                    <input
                      type="url"
                      required
                      value={songUrlInput}
                      onChange={(e) => setSongUrlInput(e.target.value)}
                      placeholder="Pega enlace de Spotify o Apple Music (iMusic)..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-nh-hero-tint"
                    />

                    {/* Audio oculto para probar la vista previa antes de guardar */}
                    <audio
                      ref={previewAudioRef}
                      onEnded={() => setIsPreviewAudioPlaying(false)}
                      onPause={() => setIsPreviewAudioPlaying(false)}
                      className="hidden"
                    />

                    {/* Vista Previa en Vivo de la Canción Detectada */}
                    <AnimatePresence mode="wait">
                      {isLoadingPreview ? (
                        <motion.div
                          key="preview-loading"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="p-3 rounded-2xl bg-white/8 border border-white/12 flex items-center gap-2.5 text-xs text-nh-hero-tint"
                        >
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>Detectando título, artista y audio exacto...</span>
                        </motion.div>
                      ) : linkPreview ? (
                        <motion.div
                          key="preview-ready"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="p-3 rounded-2xl bg-white/12 border border-white/20 flex items-center gap-3"
                        >
                          <button
                            type="button"
                            onClick={toggleDraftPreviewAudio}
                            disabled={!linkPreview.previewAudioUrl}
                            title={
                              linkPreview.previewAudioUrl
                                ? 'Escuchar prueba de audio'
                                : 'Sin preview de audio'
                            }
                            className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/20 bg-nh-primary/40 flex items-center justify-center disabled:cursor-default"
                          >
                            {linkPreview.coverUrl ? (
                              <img
                                src={linkPreview.coverUrl}
                                alt={linkPreview.songTitle}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Disc3 className="w-6 h-6 text-nh-hero-tint" />
                            )}
                            {linkPreview.previewAudioUrl && (
                              <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                                <span className="w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center">
                                  {isPreviewAudioPlaying ? (
                                    <Pause className="w-3 h-3" />
                                  ) : (
                                    <Play className="w-3 h-3 ml-0.5" />
                                  )}
                                </span>
                              </span>
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                              <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-nh-hero-tint uppercase">
                                {linkPreview.provider === 'spotify'
                                  ? 'Spotify'
                                  : linkPreview.provider === 'apple_music'
                                  ? 'iMusic'
                                  : 'Enlace'}
                              </span>
                              {linkPreview.previewAudioUrl ? (
                                <span className="inline-flex items-center gap-1 text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Audio listo (toca portada para probar)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-200">
                                  <AlertCircle className="w-3 h-3" />
                                  Solo enlace (sin preview .m4a)
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm font-serif font-semibold text-white truncate mt-0.5">
                              {customTitleInput.trim() || linkPreview.songTitle}
                            </p>
                            <p className="text-[11px] text-white/75 truncate">
                              {linkPreview.artistName || 'Artista no detectado'}
                            </p>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={customTitleInput}
                        onChange={(e) => setCustomTitleInput(e.target.value)}
                        placeholder="Título opcional (se detecta solo)"
                        className="w-full px-3.5 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/55 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={dedicationInput}
                        onChange={(e) => setDedicationInput(e.target.value)}
                        placeholder="Dedicatoria breve (ej. Escúchala hoy ♥)"
                        className="w-full px-3.5 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/55 focus:outline-none"
                      />
                    </div>

                    {formError && (
                      <p className="text-xs text-rose-200 bg-rose-950/60 p-2.5 rounded-xl border border-rose-400/30">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full py-3 rounded-2xl bg-nh-bg text-nh-ink text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-nh-primary" />
                      <span>
                        {isPending
                          ? 'Sincronizando pista y bloqueando día...'
                          : `Guardar canción y bloquear ${selectedSlotYmd}`}
                      </span>
                    </button>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      )}

      {/* Modal de Archivo Histórico y Calendario Musical */}
      <SongHistoryModal
        open={showArchive}
        onClose={() => setShowArchive(false)}
        songs={songs}
        todayYmd={todayYmd}
        onPauseBackgroundAudio={pauseBackgroundAudio}
      />
    </>
  );
}
