'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  CalendarDays,
  ListMusic,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Disc3,
  Music2,
  Lock,
  ExternalLink,
  Search,
  Volume2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { parseMusicLink } from '@/lib/advent-utils';
import { formatDisplayName } from '@/lib/utils';
import type { DailySong } from '@/types/database';

interface SongHistoryModalProps {
  open: boolean;
  onClose: () => void;
  songs: DailySong[];
  todayYmd: string;
  onPauseBackgroundAudio: () => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function formatFullSpanishDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getSpotifyLink(song: DailySong): string {
  if (song.spotify_url) return song.spotify_url;
  if (song.provider === 'spotify' && song.source_url) return song.source_url;
  const q = `${song.song_title} ${song.artist_name || ''}`.trim();
  return `https://open.spotify.com/search/${encodeURIComponent(q)}`;
}

function getAppleMusicLink(song: DailySong): string {
  if (song.apple_music_url) return song.apple_music_url;
  if (song.provider === 'apple_music' && song.source_url) return song.source_url;
  const q = `${song.song_title} ${song.artist_name || ''}`.trim();
  return `https://music.apple.com/mx/search?term=${encodeURIComponent(q)}`;
}

export function SongHistoryModal({
  open,
  onClose,
  songs,
  todayYmd,
  onPauseBackgroundAudio,
}: SongHistoryModalProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [searchQuery, setSearchQuery] = useState('');

  // Mes y día seleccionados en el calendario musical
  const [todayYear, todayMonth, todayDay] = useMemo(() => {
    const [y, m, d] = todayYmd.split('-').map(Number);
    const fallback = new Date();
    return [
      y || fallback.getFullYear(),
      (m || fallback.getMonth() + 1) - 1,
      d || fallback.getDate(),
    ];
  }, [todayYmd]);

  const [viewYear, setViewYear] = useState<number>(todayYear);
  const [viewMonth, setViewMonth] = useState<number>(todayMonth);
  const [selectedYmd, setSelectedYmd] = useState<string>(todayYmd);

  // Reproductor de vista previa exclusivo del archivo
  const archiveAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [showEmbedForId, setShowEmbedForId] = useState<string | null>(null);

  // Canciones que ya sonaron o suenan hoy (pasadas + hoy), ordenadas de más reciente a más antigua
  const playedSongs = useMemo(() => {
    return songs
      .filter((s) => s.song_date <= todayYmd && !s.is_locked_future_for_viewer)
      .sort((a, b) => b.song_date.localeCompare(a.song_date));
  }, [songs, todayYmd]);

  const songsByDate = useMemo(() => {
    const map = new Map<string, DailySong>();
    for (const s of songs) {
      map.set(s.song_date, s);
    }
    return map;
  }, [songs]);

  // Al abrir el modal, enfocamos hoy (o la canción más reciente si hoy no hay canción)
  useEffect(() => {
    if (!open) {
      if (archiveAudioRef.current) {
        archiveAudioRef.current.pause();
      }
      setPlayingSongId(null);
      setShowEmbedForId(null);
      return;
    }

    const initialTarget = songsByDate.has(todayYmd)
      ? todayYmd
      : playedSongs[0]?.song_date || todayYmd;

    const [y, m] = initialTarget.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedYmd(initialTarget);
  }, [open, todayYmd, playedSongs, songsByDate]);

  // Cerrar con Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleTogglePlayArchived = async (song: DailySong) => {
    const audioEl = archiveAudioRef.current;
    if (!song.preview_audio_url || !audioEl) {
      setShowEmbedForId((prev) => (prev === song.id ? null : song.id));
      return;
    }

    if (playingSongId === song.id) {
      audioEl.pause();
      setPlayingSongId(null);
      return;
    }

    // Pausar la canción de fondo para que nunca se encimen dos canciones
    onPauseBackgroundAudio();

    try {
      audioEl.src = song.preview_audio_url;
      audioEl.volume = 0.82;
      await audioEl.play();
      setPlayingSongId(song.id);
    } catch {
      setPlayingSongId(null);
      setShowEmbedForId(song.id);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = useMemo(() => {
    const day = new Date(viewYear, viewMonth, 1).getDay();
    return day === 0 ? 6 : day - 1;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const viewMonthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'es-MX',
    { month: 'long', year: 'numeric' }
  );

  const monthPlayedCount = useMemo(
    () => playedSongs.filter((s) => s.song_date.startsWith(monthPrefix)).length,
    [playedSongs, monthPrefix]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth);
    setSelectedYmd(todayYmd);
  };

  const selectedSong = songsByDate.get(selectedYmd) || null;
  const selectedSongEmbed =
    selectedSong &&
    !selectedSong.is_locked_future_for_viewer &&
    selectedSong.source_url
      ? parseMusicLink(selectedSong.source_url)
      : null;

  const filteredListSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return playedSongs;
    return playedSongs.filter((s) => {
      return (
        s.song_title.toLowerCase().includes(q) ||
        (s.artist_name || '').toLowerCase().includes(q) ||
        (s.author_name || '').toLowerCase().includes(q) ||
        (s.dedication_note || '').toLowerCase().includes(q) ||
        s.song_date.includes(q)
      );
    });
  }, [playedSongs, searchQuery]);

  // Meses disponibles con canciones para saltar rápido
  const monthsWithSongs = useMemo(() => {
    const seen = new Map<string, { year: number; month: number; label: string; count: number }>();
    for (const s of playedSongs) {
      const prefix = s.song_date.slice(0, 7);
      const existing = seen.get(prefix);
      if (existing) {
        existing.count += 1;
      } else {
        const [y, m] = prefix.split('-').map(Number);
        const label = new Date(y, m - 1, 1).toLocaleDateString('es-MX', {
          month: 'short',
          year: '2-digit',
        });
        seen.set(prefix, { year: y, month: m - 1, label, count: 1 });
      }
    }
    return Array.from(seen.entries());
  }, [playedSongs]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6"
        >
          {/* Audio oculto para escuchar previews dentro del archivo */}
          <audio
            ref={archiveAudioRef}
            onEnded={() => setPlayingSongId(null)}
            onPause={() => setPlayingSongId(null)}
            className="hidden"
          />

          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg md:max-w-2xl lg:max-w-4xl max-h-[92dvh] bg-nh-bg text-nh-ink rounded-t-[32px] sm:rounded-[32px] border border-nh-border shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Cabecera Fija del Archivo Musical */}
            <div className="px-5 py-4 bg-white border-b border-nh-border flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-nh-primary text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Disc3
                    className={`w-5 h-5 ${
                      playingSongId ? 'animate-[spin_6s_linear_infinite]' : ''
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-serif font-semibold text-nh-ink truncate">
                    Archivo de Canciones
                  </h2>
                  <p className="text-xs text-nh-muted truncate">
                    {playedSongs.length === 1
                      ? '1 canción guardada en su historia'
                      : `${playedSongs.length} canciones guardadas en su historia`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {/* Selector Calendario vs Lista */}
                <div className="inline-flex p-1 rounded-2xl bg-nh-surface border border-nh-border-strong">
                  <button
                    type="button"
                    onClick={() => setViewMode('calendar')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                      viewMode === 'calendar'
                        ? 'bg-nh-primary text-white shadow-2xs'
                        : 'text-nh-muted-dark hover:text-nh-ink'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Calendario</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                      viewMode === 'list'
                        ? 'bg-nh-primary text-white shadow-2xs'
                        : 'text-nh-muted-dark hover:text-nh-ink'
                    }`}
                  >
                    <ListMusic className="w-3.5 h-3.5" />
                    <span>Lista</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar archivo de canciones"
                  className="p-2 rounded-full bg-nh-surface text-nh-muted-dark hover:text-nh-ink transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cuerpo Desplazable */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {viewMode === 'calendar' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Columna Izquierda: Calendario Mensual con Portadas */}
                  <div className="lg:col-span-7 rounded-[26px] bg-white p-4 sm:p-5 border border-nh-border shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={goPrevMonth}
                          aria-label="Mes anterior"
                          className="w-8 h-8 rounded-xl bg-nh-bg hover:bg-nh-surface-2 border border-nh-border-strong text-nh-muted-dark flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <h3 className="text-sm sm:text-base font-serif font-semibold text-nh-ink capitalize min-w-[138px] text-center">
                          {viewMonthLabel}
                        </h3>

                        <button
                          type="button"
                          onClick={goNextMonth}
                          aria-label="Mes siguiente"
                          className="w-8 h-8 rounded-xl bg-nh-bg hover:bg-nh-surface-2 border border-nh-border-strong text-nh-muted-dark flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={goToday}
                          className="px-2.5 py-1.5 rounded-xl bg-nh-surface text-nh-primary text-[11px] font-semibold hover:bg-nh-surface-2"
                        >
                          Hoy
                        </button>
                      </div>

                      <span className="text-[11px] font-semibold text-nh-primary bg-nh-surface px-2.5 py-1 rounded-full">
                        {monthPlayedCount}{' '}
                        {monthPlayedCount === 1 ? 'canción' : 'canciones'} este
                        mes
                      </span>
                    </div>

                    {/* Atajos rápidos a meses con canciones */}
                    {monthsWithSongs.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {monthsWithSongs.map(([prefix, info]) => {
                          const active = prefix === monthPrefix;
                          return (
                            <button
                              key={prefix}
                              type="button"
                              onClick={() => {
                                setViewYear(info.year);
                                setViewMonth(info.month);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border transition-colors ${
                                active
                                  ? 'bg-nh-primary text-white border-nh-primary'
                                  : 'bg-nh-bg text-nh-muted-dark border-nh-border-strong hover:border-nh-primary/40'
                              }`}
                            >
                              {info.label} ({info.count})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Cabecera de días de la semana */}
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-nh-muted">
                      {WEEKDAYS.map((d) => (
                        <div key={d} className="py-1">
                          {d}
                        </div>
                      ))}
                    </div>

                    {/* Cuadrícula de días con portadas de álbumes */}
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                        <div key={`empty-${idx}`} className="aspect-square" />
                      ))}

                      {Array.from({ length: daysInMonth }).map((_, idx) => {
                        const dayNum = idx + 1;
                        const ymd = `${viewYear}-${String(
                          viewMonth + 1
                        ).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                        const song = songsByDate.get(ymd);
                        const isSelected = selectedYmd === ymd;
                        const isToday = ymd === todayYmd;
                        const isFuture = ymd > todayYmd;
                        const isPlayingThis =
                          Boolean(song) && playingSongId === song?.id;

                        return (
                          <motion.button
                            key={ymd}
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              setSelectedYmd(ymd);
                              setShowEmbedForId(null);
                            }}
                            title={
                              song
                                ? song.is_locked_future_for_viewer
                                  ? 'Canción sorpresa programada'
                                  : `${song.song_title} — ${song.artist_name || ''}`
                                : `${dayNum} de ${viewMonthLabel}`
                            }
                            className={`relative aspect-square rounded-xl overflow-hidden flex flex-col items-center justify-center text-xs transition-all border ${
                              isSelected
                                ? 'ring-2 ring-nh-primary border-nh-primary scale-[1.03] z-10'
                                : isToday
                                ? 'border-nh-primary/70'
                                : 'border-transparent'
                            } ${
                              !song
                                ? isSelected
                                  ? 'bg-nh-surface-2 text-nh-primary font-bold'
                                  : 'bg-nh-bg text-nh-muted-dark hover:bg-nh-surface'
                                : song.is_locked_future_for_viewer || isFuture
                                ? 'bg-nh-ink/85 text-white'
                                : 'bg-nh-primary text-white shadow-xs'
                            }`}
                          >
                            {/* Portada real del álbum dentro del día del calendario */}
                            {song &&
                              !song.is_locked_future_for_viewer &&
                              song.cover_url && (
                                <>
                                  <img
                                    src={song.cover_url}
                                    alt={song.song_title}
                                    className="absolute inset-0 w-full h-full object-cover"
                                  />
                                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/20" />
                                </>
                              )}

                            <span
                              className={`relative z-10 leading-none ${
                                song ? 'font-bold drop-shadow-xs' : 'font-medium'
                              }`}
                            >
                              {dayNum}
                            </span>

                            {song && (
                              <span className="relative z-10 mt-0.5">
                                {song.is_locked_future_for_viewer || isFuture ? (
                                  <Lock className="w-2.5 h-2.5 text-amber-300" />
                                ) : isPlayingThis ? (
                                  <Volume2 className="w-3 h-3 text-emerald-300 animate-pulse" />
                                ) : (
                                  <Music2 className="w-2.5 h-2.5 text-nh-hero-tint" />
                                )}
                              </span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Columna Derecha: Tarjeta Detallada de la Canción del Día Seleccionado */}
                  <div className="lg:col-span-5">
                    <AnimatePresence mode="wait">
                      {selectedSong ? (
                        selectedSong.is_locked_future_for_viewer ? (
                          <motion.div
                            key={`locked-${selectedSong.id}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="rounded-[26px] bg-white p-5 border border-nh-border shadow-xs text-center space-y-3"
                          >
                            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                              <Lock className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-nh-primary capitalize">
                                {formatFullSpanishDate(selectedSong.song_date)}
                              </p>
                              <h4 className="text-base font-serif font-semibold text-nh-ink mt-1">
                                Canción sorpresa reservada
                              </h4>
                              <p className="text-xs text-nh-muted mt-1 leading-relaxed">
                                {formatDisplayName(selectedSong.author_name)} ya
                                dejó lista la canción de este día. Se revelará y
                                sonará automáticamente cuando llegue la fecha.
                              </p>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div
                            key={`song-${selectedSong.id}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="rounded-[26px] bg-gradient-to-br from-nh-ink via-nh-primary-deep to-nh-primary-mid text-nh-bg p-5 shadow-md space-y-4"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-nh-hero-tint/90">
                              <span className="capitalize font-medium">
                                {formatFullSpanishDate(selectedSong.song_date)}
                              </span>
                              {selectedSong.song_date > todayYmd && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-semibold">
                                  Programada
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleTogglePlayArchived(selectedSong)
                                }
                                aria-label={
                                  playingSongId === selectedSong.id
                                    ? 'Pausar canción'
                                    : 'Escuchar canción'
                                }
                                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border border-white/20 shadow-lg group"
                              >
                                {selectedSong.cover_url ? (
                                  <img
                                    src={selectedSong.cover_url}
                                    alt={selectedSong.song_title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-nh-primary flex items-center justify-center">
                                    <Disc3 className="w-8 h-8 text-nh-hero-tint" />
                                  </div>
                                )}
                                <span className="absolute inset-0 bg-black/35 group-hover:bg-black/45 flex items-center justify-center transition-colors">
                                  <span className="w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center border border-white/25">
                                    {playingSongId === selectedSong.id ? (
                                      <Pause className="w-4 h-4" />
                                    ) : (
                                      <Play className="w-4 h-4 ml-0.5" />
                                    )}
                                  </span>
                                </span>
                              </button>

                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-[11px] text-nh-hero-tint/85 font-medium">
                                  Dedicada por{' '}
                                  {formatDisplayName(selectedSong.author_name)}
                                </p>
                                <h4 className="text-base sm:text-lg font-serif font-semibold leading-snug">
                                  {selectedSong.song_title}
                                </h4>
                                {selectedSong.artist_name && (
                                  <p className="text-xs text-white/75 truncate">
                                    {selectedSong.artist_name}
                                  </p>
                                )}
                              </div>
                            </div>

                            {selectedSong.dedication_note && (
                              <p className="text-xs text-nh-hero-tint/95 italic bg-white/10 rounded-2xl px-3.5 py-2.5 border border-white/10 leading-relaxed">
                                “{selectedSong.dedication_note}”
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={getSpotifyLink(selectedSong)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-w-[115px] py-2 px-3 rounded-xl bg-[#1DB954]/20 hover:bg-[#1DB954]/30 border border-[#1DB954]/40 text-xs font-semibold text-emerald-100 flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <span>Spotify</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <a
                                href={getAppleMusicLink(selectedSong)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-w-[115px] py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/35 text-xs font-semibold text-rose-100 flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <span>iMusic</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>

                              {selectedSongEmbed?.embedUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowEmbedForId((prev) =>
                                      prev === selectedSong.id
                                        ? null
                                        : selectedSong.id
                                    )
                                  }
                                  className="py-2 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1"
                                >
                                  <span>Player</span>
                                  {showEmbedForId === selectedSong.id ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>

                            {showEmbedForId === selectedSong.id &&
                              selectedSongEmbed?.embedUrl && (
                                <iframe
                                  title={selectedSong.song_title}
                                  src={selectedSongEmbed.embedUrl}
                                  width="100%"
                                  height={152}
                                  allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                                  loading="lazy"
                                  className="rounded-2xl border-0 w-full"
                                />
                              )}
                          </motion.div>
                        )
                      ) : (
                        <motion.div
                          key={`empty-${selectedYmd}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="rounded-[26px] bg-white p-6 border border-nh-border shadow-xs text-center space-y-2.5"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-nh-surface text-nh-primary flex items-center justify-center mx-auto">
                            <Music2 className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-semibold text-nh-primary capitalize">
                            {formatFullSpanishDate(selectedYmd)}
                          </p>
                          <p className="text-xs text-nh-muted leading-relaxed">
                            No se registró canción este día. Toca cualquier día
                            con portada en el calendario para revivir la música
                            que se dedicaron.
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                /* Vista 2: Lista / Playlist Histórica Completa */
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="w-4 h-4 text-nh-muted absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por título, artista, dedicatoria o fecha..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-nh-border-strong text-xs sm:text-sm focus:outline-none focus:border-nh-primary"
                    />
                  </div>

                  {filteredListSongs.length === 0 ? (
                    <div className="rounded-[26px] bg-white p-8 border border-nh-border text-center space-y-2">
                      <Music2 className="w-6 h-6 text-nh-primary mx-auto" />
                      <p className="text-sm font-serif font-semibold text-nh-ink">
                        {playedSongs.length === 0
                          ? 'Aún no hay canciones en su archivo'
                          : 'No se encontraron canciones con esa búsqueda'}
                      </p>
                      <p className="text-xs text-nh-muted">
                        Cada canción del día que pongan quedará guardada aquí
                        automáticamente para siempre.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {filteredListSongs.map((song) => {
                        const isPlayingThis = playingSongId === song.id;
                        return (
                          <div
                            key={song.id}
                            className={`rounded-[22px] bg-white p-3.5 border transition-all shadow-2xs flex flex-col justify-between gap-3 ${
                              isPlayingThis
                                ? 'border-nh-primary ring-1 ring-nh-primary/25'
                                : 'border-nh-border'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleTogglePlayArchived(song)}
                                aria-label={
                                  isPlayingThis ? 'Pausar' : 'Escuchar'
                                }
                                className="relative w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-nh-border bg-nh-primary/10 group"
                              >
                                {song.cover_url ? (
                                  <img
                                    src={song.cover_url}
                                    alt={song.song_title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-nh-primary text-white flex items-center justify-center">
                                    <Disc3 className="w-6 h-6" />
                                  </div>
                                )}
                                <span className="absolute inset-0 bg-black/30 group-hover:bg-black/45 flex items-center justify-center transition-colors">
                                  <span className="w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center">
                                    {isPlayingThis ? (
                                      <Pause className="w-3.5 h-3.5" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5 ml-0.5" />
                                    )}
                                  </span>
                                </span>
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-nh-primary">
                                  <span>{song.song_date}</span>
                                  <span className="text-nh-muted font-medium truncate">
                                    Por {formatDisplayName(song.author_name)}
                                  </span>
                                </div>
                                <h4 className="text-sm font-serif font-semibold text-nh-ink truncate mt-0.5">
                                  {song.song_title}
                                </h4>
                                {song.artist_name && (
                                  <p className="text-xs text-nh-muted truncate">
                                    {song.artist_name}
                                  </p>
                                )}
                              </div>
                            </div>

                            {song.dedication_note && (
                              <p className="text-xs text-nh-muted-dark italic bg-nh-bg rounded-xl px-3 py-2 border border-nh-border">
                                “{song.dedication_note}”
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const [y, m] = song.song_date
                                    .split('-')
                                    .map(Number);
                                  if (y && m) {
                                    setViewYear(y);
                                    setViewMonth(m - 1);
                                  }
                                  setSelectedYmd(song.song_date);
                                  setViewMode('calendar');
                                }}
                                className="text-[11px] font-semibold text-nh-primary hover:underline"
                              >
                                Ver en calendario →
                              </button>

                              <div className="flex items-center gap-1.5">
                                <a
                                  href={getSpotifyLink(song)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-[#1DB954]/12 text-[#15803D] text-[11px] font-semibold hover:bg-[#1DB954]/20"
                                >
                                  Spotify
                                </a>
                                <a
                                  href={getAppleMusicLink(song)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 text-[11px] font-semibold hover:bg-rose-500/18"
                                >
                                  iMusic
                                </a>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
