'use client';

import React, { useEffect, useState, useMemo, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarHeart,
  MapPin,
  Flame,
  Plus,
  Heart,
  Check,
  Sparkles,
  ImagePlus,
  X,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Star,
} from 'lucide-react';
import { registerDateMetAction } from '@/app/actions/couple-actions';
import { isVideoMediaUrl, uploadCouplePhoto } from '@/lib/media-upload';
import { MutualCommentsSection } from './MutualCommentsSection';
import type { DateMet, DateMood, EntryComment, Memory } from '@/types/database';

interface CalendarDatesModuleProps {
  relationshipId: string;
  currentUserId: string;
  currentUserName: string;
  initialDatesMet: DateMet[];
  memories?: Memory[];
  entryComments: EntryComment[];
  onCommentAdded: (cmt: EntryComment) => void;
  onCommentDeleted: (id: string) => void;
  initialNowIso: string;
}

interface LocalDatePhotoDraft {
  id: string;
  file: File;
  previewUrl: string;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarDatesModule({
  relationshipId,
  currentUserId,
  currentUserName,
  initialDatesMet,
  memories = [],
  entryComments,
  onCommentAdded,
  onCommentDeleted,
  initialNowIso,
}: CalendarDatesModuleProps) {
  const [datesMet, setDatesMet] = useState<DateMet[]>(initialDatesMet);

  useEffect(() => {
    setDatesMet(initialDatesMet);
  }, [initialDatesMet]);

  // Mes y año visualizados (permite ir a Octubre, Noviembre o cualquier mes pasado/futuro)
  const initialDate = new Date(initialNowIso);
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(initialDate.getDate());

  // Campos del formulario de cita (crear o complementar entre ambos)
  const [locationInput, setLocationInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [moodInput, setMoodInput] = useState<DateMood>('romantic');
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [datePhotoDrafts, setDatePhotoDrafts] = useState<LocalDatePhotoDraft[]>(
    []
  );
  const [selectedDraftCoverId, setSelectedDraftCoverId] = useState<
    string | null
  >(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const clientNow = new Date();
    setViewYear(clientNow.getFullYear());
    setViewMonth(clientNow.getMonth());
    setSelectedDay(clientNow.getDate());
  }, []);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const firstDayOfWeek = useMemo(() => {
    const day = new Date(viewYear, viewMonth, 1).getDay();
    return day === 0 ? 6 : day - 1;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const viewMonthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'es-MX',
    {
      month: 'long',
      year: 'numeric',
    }
  );

  const goPrevMonth = () => {
    setShowForm(false);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const goNextMonth = () => {
    setShowForm(false);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const goToday = () => {
    const now = new Date();
    setShowForm(false);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDay(now.getDate());
  };

  const datesByDayMap = useMemo(() => {
    const map = new Map<number, DateMet>();
    for (const dm of datesMet) {
      if (dm.date.startsWith(monthPrefix)) {
        const dayNum = Number(dm.date.split('-')[2]);
        map.set(dayNum, dm);
      }
    }
    return map;
  }, [datesMet, monthPrefix]);

  const stats = useMemo(() => {
    const monthEntries = Array.from(datesByDayMap.values());
    const placeCounts: Record<string, number> = {};
    for (const item of datesMet) {
      if (item.location) {
        placeCounts[item.location] = (placeCounts[item.location] || 0) + 1;
      }
    }
    const topPlace =
      Object.entries(placeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'Aún por registrar';

    return {
      totalThisMonth: monthEntries.length,
      totalAllTime: datesMet.length,
      topPlace,
    };
  }, [datesByDayMap, datesMet]);

  const selectedDateStr = `${monthPrefix}-${String(selectedDay).padStart(
    2,
    '0'
  )}`;
  const selectedEntry = datesByDayMap.get(selectedDay);

  // Mapa rápido de fotos de memorias por fecha (para respaldo y selector de portada en Citas)
  const memoryPhotosByDate = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const mem of memories) {
      const imgs = (mem.media_urls || []).filter(
        (u) => Boolean(u) && !isVideoMediaUrl(u)
      );
      if (imgs.length === 0) continue;
      const existing = map.get(mem.memory_date) || [];
      map.set(mem.memory_date, Array.from(new Set([...existing, ...imgs])));
    }
    return map;
  }, [memories]);

  // Todas las fotos disponibles para el día seleccionado (foto de la cita + fotos de memorias de ese día)
  const availablePhotosForSelectedDay = useMemo(() => {
    const list: string[] = [];
    if (selectedEntry?.photo_url && !isVideoMediaUrl(selectedEntry.photo_url)) {
      list.push(selectedEntry.photo_url);
    }
    const memPhotos = memoryPhotosByDate.get(selectedDateStr) || [];
    for (const u of memPhotos) {
      if (!list.includes(u)) list.push(u);
    }
    return list;
  }, [selectedEntry?.photo_url, memoryPhotosByDate, selectedDateStr]);

  const handleQuickChangeDayCover = (photoUrl: string) => {
    if (!selectedEntry || selectedEntry.photo_url === photoUrl) return;
    const dateStr = selectedEntry.date;

    setDatesMet((prev) =>
      prev.map((d) => (d.date === dateStr ? { ...d, photo_url: photoUrl } : d))
    );

    startTransition(async () => {
      const res = await registerDateMetAction({
        relationshipId,
        date: dateStr,
        location: selectedEntry.location || 'Cita especial',
        note: selectedEntry.note || 'Un día hermoso juntos.',
        mood: selectedEntry.mood || 'romantic',
        photoUrl,
      });
      if (res.ok && 'savedRow' in res && res.savedRow) {
        const saved = res.savedRow as DateMet;
        setDatesMet((prev) =>
          prev.map((d) => (d.date === dateStr ? saved : d))
        );
      }
    });
  };

  const openFormForSelectedDay = () => {
    if (selectedEntry) {
      setLocationInput(selectedEntry.location || '');
      setNoteInput(selectedEntry.note || '');
      setMoodInput(selectedEntry.mood || 'romantic');
      setExistingPhotoUrl(selectedEntry.photo_url || null);
    } else {
      setLocationInput('');
      setNoteInput('');
      setMoodInput('romantic');
      const fallbackMemPhoto =
        (memoryPhotosByDate.get(selectedDateStr) || [])[0] || null;
      setExistingPhotoUrl(fallbackMemPhoto);
    }
    datePhotoDrafts.forEach((d) => URL.revokeObjectURL(d.previewUrl));
    setDatePhotoDrafts([]);
    setSelectedDraftCoverId(null);
    setShowForm(true);
  };

  const handleSaveDateMet = async (e: React.FormEvent) => {
    e.preventDefault();
    const dateStr = selectedDateStr;

    let finalPhotoUrl: string | null = existingPhotoUrl;
    const chosenDraft =
      datePhotoDrafts.find((d) => d.id === selectedDraftCoverId) ||
      datePhotoDrafts[0] ||
      null;

    if (chosenDraft) {
      setIsUploadingPhoto(true);
      const upRes = await uploadCouplePhoto({
        file: chosenDraft.file,
        relationshipId,
        folder: 'dates',
      });
      setIsUploadingPhoto(false);
      if (upRes.ok && upRes.url) {
        finalPhotoUrl = upRes.url;
      }
    }

    const optimisticId = selectedEntry?.id || `local-${dateStr}`;
    const optimisticEntry: DateMet = {
      id: optimisticId,
      relationship_id: relationshipId,
      date: dateStr,
      location: locationInput.trim() || 'Cita especial',
      note: noteInput.trim() || 'Un día hermoso juntos.',
      mood: moodInput,
      photo_url: finalPhotoUrl,
      created_by: selectedEntry?.created_by || currentUserId,
      created_at: selectedEntry?.created_at || new Date().toISOString(),
    };

    setDatesMet((prev) => [
      optimisticEntry,
      ...prev.filter((d) => d.date !== dateStr),
    ]);
    setShowForm(false);
    datePhotoDrafts.forEach((d) => URL.revokeObjectURL(d.previewUrl));
    setDatePhotoDrafts([]);
    setSelectedDraftCoverId(null);

    startTransition(async () => {
      const res = await registerDateMetAction({
        relationshipId,
        date: dateStr,
        location: optimisticEntry.location || '',
        note: optimisticEntry.note || '',
        mood: moodInput,
        photoUrl: finalPhotoUrl || undefined,
      });

      if (res.ok && 'savedRow' in res && res.savedRow) {
        const saved = res.savedRow as DateMet;
        setDatesMet((prev) =>
          prev.map((d) => (d.date === dateStr ? saved : d))
        );
      }
    });
  };

  const selectedDayComments = selectedEntry
    ? entryComments.filter(
        (c) => c.target_type === 'date_met' && c.target_id === selectedEntry.id
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Tarjetas de Estadísticas Rápidas Responsivas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white p-4 border border-nh-border shadow-xs">
          <div className="flex items-center gap-1.5 text-nh-primary text-xs font-medium">
            <CalendarHeart className="w-4 h-4 shrink-0" />
            <span>En este mes</span>
          </div>
          <p className="text-2xl font-serif font-bold text-nh-ink mt-1">
            {stats.totalThisMonth}
          </p>
          <span className="text-[11px] text-nh-muted">días juntos</span>
        </div>

        <div className="rounded-2xl bg-white p-4 border border-nh-border shadow-xs">
          <div className="flex items-center gap-1.5 text-amber-700 text-xs font-medium">
            <Flame className="w-4 h-4 shrink-0" />
            <span>Total histórico</span>
          </div>
          <p className="text-2xl font-serif font-bold text-nh-ink mt-1">
            {stats.totalAllTime}
          </p>
          <span className="text-[11px] text-nh-muted">citas registradas</span>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white p-4 border border-nh-border shadow-xs">
          <div className="flex items-center gap-1.5 text-nh-primary text-xs font-medium">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Lugar favorito</span>
          </div>
          <p className="text-sm font-semibold text-nh-ink mt-1.5">
            {stats.topPlace}
          </p>
        </div>
      </div>

      {/* Calendario + Detalle en 2 columnas en Tablet/Laptop, apilados en Móvil */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Calendario Mensual Interactivo con Navegación de Meses Pasados y Futuros */}
      <div className="lg:col-span-7 rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
          {/* Selector de Mes Anterior / Siguiente */}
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

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={openFormForSelectedDay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-nh-primary text-white text-xs font-semibold shadow-xs shrink-0 ml-auto"
          >
            {selectedEntry ? (
              <>
                <Pencil className="w-3.5 h-3.5" />
                <span>Complementar</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar día {selectedDay}</span>
              </>
            )}
          </motion.button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-nh-muted mb-2">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
            <div key={`empty-${idx}`} className="aspect-square" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNumber = idx + 1;
            const dayYmd = `${monthPrefix}-${String(dayNumber).padStart(
              2,
              '0'
            )}`;
            const metEntry = datesByDayMap.get(dayNumber);
            const isSelected = selectedDay === dayNumber;
            const dayCoverPhoto = metEntry
              ? metEntry.photo_url ||
                (memoryPhotosByDate.get(dayYmd) || [])[0] ||
                null
              : null;

            return (
              <motion.button
                key={dayNumber}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setSelectedDay(dayNumber);
                  setShowForm(false);
                }}
                className={`relative aspect-square min-h-[44px] rounded-xl overflow-hidden text-xs font-medium flex flex-col items-center justify-center transition-all ${
                  metEntry
                    ? isSelected
                      ? 'bg-nh-primary-hover text-white ring-2 ring-nh-primary font-bold scale-[1.03] z-10'
                      : 'bg-nh-primary text-white shadow-xs font-semibold'
                    : isSelected
                    ? 'bg-nh-surface-2 text-nh-primary border border-nh-primary font-semibold'
                    : 'bg-nh-bg text-nh-ink hover:bg-nh-surface-2'
                }`}
              >
                {/* Portada fotográfica del día cuando esa cita tiene foto */}
                {dayCoverPhoto && (
                  <>
                    <img
                      src={dayCoverPhoto}
                      alt={metEntry?.location || `Día ${dayNumber}`}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/15" />
                  </>
                )}

                <span
                  className={`relative z-10 leading-none ${
                    dayCoverPhoto ? 'font-bold drop-shadow-xs text-white' : ''
                  }`}
                >
                  {dayNumber}
                </span>
                {metEntry && (
                  <Heart className="relative z-10 w-2.5 h-2.5 fill-nh-hero-tint text-nh-hero-tint mt-0.5 drop-shadow-xs" />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Detalle del Día Seleccionado o Formulario de Creación / Edición Colaborativa */}
      <div className="lg:col-span-5">
      <AnimatePresence mode="wait">
        {showForm ? (
          <motion.form
            key="date-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleSaveDateMet}
            className="rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-serif font-semibold text-nh-ink">
                {selectedEntry
                  ? `Editar / Complementar cita · ${selectedDay} de ${viewMonthLabel}`
                  : `Registrar cita · ${selectedDay} de ${viewMonthLabel}`}
              </h4>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-full bg-nh-bg text-nh-muted-dark"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                ¿Dónde se vieron?
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Café Botánico, Coyoacán, Nuestro rincón..."
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                Reseña compartida (ambos pueden complementarla)
              </label>
              <textarea
                rows={3}
                required
                placeholder="¿Qué comieron, de qué rieron o qué hizo especial este día?"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['romantic', 'Romántico'],
                  ['peaceful', 'En paz'],
                  ['adventure', 'Aventura'],
                  ['cozy', 'Acogedor'],
                ] as [DateMood, string][]
              ).map(([moodKey, label]) => (
                <button
                  key={moodKey}
                  type="button"
                  onClick={() => setMoodInput(moodKey)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                    moodInput === moodKey
                      ? 'bg-nh-primary text-white border-nh-primary'
                      : 'bg-nh-bg text-nh-muted-dark border-nh-border-strong'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-nh-muted-dark">
                Portada fotográfica del día (si eliges varias, toca cuál será
                la portada)
              </label>

              {/* Fotos disponibles desde Memorias de este mismo día */}
              {availablePhotosForSelectedDay.length > 0 &&
                datePhotoDrafts.length === 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-nh-muted block">
                      Fotos guardadas de este día:
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {availablePhotosForSelectedDay.map((url) => {
                        const isChosen = existingPhotoUrl === url;
                        return (
                          <button
                            key={url}
                            type="button"
                            onClick={() => setExistingPhotoUrl(url)}
                            className={`relative aspect-square rounded-xl overflow-hidden border transition-all ${
                              isChosen
                                ? 'border-nh-primary ring-2 ring-nh-primary/40'
                                : 'border-nh-border-strong opacity-80 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={url}
                              alt="Opción de portada"
                              className="w-full h-full object-cover"
                            />
                            {isChosen && (
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-nh-primary text-white text-[9px] font-bold inline-flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                                Portada
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {datePhotoDrafts.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {datePhotoDrafts.map((draft, idx) => {
                    const isCover = selectedDraftCoverId
                      ? selectedDraftCoverId === draft.id
                      : idx === 0;
                    return (
                      <div
                        key={draft.id}
                        className={`relative aspect-square rounded-2xl overflow-hidden border ${
                          isCover
                            ? 'border-nh-primary ring-2 ring-nh-primary/40'
                            : 'border-nh-border-strong'
                        }`}
                      >
                        <img
                          src={draft.previewUrl}
                          alt="Foto seleccionada"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedDraftCoverId(draft.id)}
                          className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold inline-flex items-center gap-0.5 ${
                            isCover
                              ? 'bg-nh-primary text-white'
                              : 'bg-black/60 text-white/90'
                          }`}
                        >
                          <Star
                            className={`w-2.5 h-2.5 ${
                              isCover ? 'fill-amber-300 text-amber-300' : ''
                            }`}
                          />
                          <span>{isCover ? 'Portada' : 'Elegir'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(draft.previewUrl);
                            setDatePhotoDrafts((prev) =>
                              prev.filter((d) => d.id !== draft.id)
                            );
                          }}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/65 text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : existingPhotoUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-nh-border-strong">
                  <img
                    src={existingPhotoUrl}
                    alt="Portada del día"
                    className="w-full h-40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setExistingPhotoUrl(null)}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}

              <label className="cursor-pointer w-full py-2.5 px-4 rounded-2xl border border-dashed border-nh-border-strong bg-nh-bg hover:bg-nh-surface flex items-center justify-center gap-2 text-xs font-medium text-nh-primary">
                <ImagePlus className="w-4 h-4" />
                <span>
                  {existingPhotoUrl || datePhotoDrafts.length > 0
                    ? 'Subir otra foto para portada'
                    : 'Adjuntar foto(s) de este día'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).slice(0, 6);
                    if (!files.length) return;
                    const created = files.map((file) => ({
                      id: `${Date.now()}-${Math.random()
                        .toString(36)
                        .slice(2, 6)}`,
                      file,
                      previewUrl: URL.createObjectURL(file),
                    }));
                    setDatePhotoDrafts((prev) => [...prev, ...created]);
                    if (!selectedDraftCoverId && created[0]) {
                      setSelectedDraftCoverId(created[0].id);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isPending || isUploadingPhoto}
              className="w-full py-3 rounded-2xl bg-nh-primary text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>
                {isUploadingPhoto
                  ? 'Subiendo fotografía...'
                  : 'Guardar en nuestros días juntos'}
              </span>
            </button>
          </motion.form>
        ) : (
          <motion.div
            key="date-detail"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-xs"
          >
            {selectedEntry ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-nh-primary text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Nos vimos el {selectedDay} de {viewMonthLabel}
                  </span>

                  <div className="flex items-center gap-2">
                    {selectedEntry.location && (
                      <span className="inline-flex items-center gap-1 text-xs text-nh-muted-dark">
                        <MapPin className="w-3.5 h-3.5 text-nh-primary" />
                        {selectedEntry.location}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={openFormForSelectedDay}
                      title="Editar o complementar cita"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-nh-bg border border-nh-border-strong text-[11px] font-semibold text-nh-primary"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-nh-ink leading-relaxed whitespace-pre-line">
                  {selectedEntry.note}
                </p>

                {(selectedEntry.photo_url ||
                  availablePhotosForSelectedDay[0]) && (
                  <img
                    src={
                      selectedEntry.photo_url ||
                      availablePhotosForSelectedDay[0]
                    }
                    alt={selectedEntry.location || 'Cita'}
                    className="w-full max-h-64 object-cover rounded-2xl border border-nh-border"
                  />
                )}

                {/* Selector rápido de portada del día cuando hay varias fotos de esa fecha */}
                {availablePhotosForSelectedDay.length > 1 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-nh-muted-dark inline-flex items-center gap-1">
                      <Star className="w-3 h-3 text-nh-primary" />
                      Elegir portada de este día en el calendario:
                    </span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {availablePhotosForSelectedDay.map((url) => {
                        const activeCover =
                          (selectedEntry.photo_url ||
                            availablePhotosForSelectedDay[0]) === url;
                        return (
                          <button
                            key={url}
                            type="button"
                            onClick={() => handleQuickChangeDayCover(url)}
                            className={`relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border transition-all ${
                              activeCover
                                ? 'border-nh-primary ring-2 ring-nh-primary/40 scale-105'
                                : 'border-nh-border-strong opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={url}
                              alt="Foto del día"
                              className="w-full h-full object-cover"
                            />
                            {activeCover && (
                              <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-nh-primary text-white flex items-center justify-center">
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Comentarios Mutuos de esa Cita */}
                <MutualCommentsSection
                  relationshipId={relationshipId}
                  targetType="date_met"
                  targetId={selectedEntry.id}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  comments={selectedDayComments}
                  onCommentAdded={onCommentAdded}
                  onCommentDeleted={onCommentDeleted}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-nh-ink">
                    {selectedDay} de {viewMonthLabel} sin cita registrada
                  </p>
                  <p className="text-xs text-nh-muted mt-0.5">
                    ¿Se vieron en persona ese día? Márquenlo en su calendario.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openFormForSelectedDay}
                  className="px-4 py-2 rounded-xl bg-nh-bg border border-nh-border-strong text-xs font-semibold text-nh-primary"
                >
                  Marcar día
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      </div>
    </div>
  );
}
