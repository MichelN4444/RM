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
} from 'lucide-react';
import { registerDateMetAction } from '@/app/actions/couple-actions';
import { uploadCouplePhoto } from '@/lib/media-upload';
import { MutualCommentsSection } from './MutualCommentsSection';
import type { DateMet, DateMood, EntryComment } from '@/types/database';

interface CalendarDatesModuleProps {
  relationshipId: string;
  currentUserId: string;
  currentUserName: string;
  initialDatesMet: DateMet[];
  entryComments: EntryComment[];
  onCommentAdded: (cmt: EntryComment) => void;
  onCommentDeleted: (id: string) => void;
  initialNowIso: string;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarDatesModule({
  relationshipId,
  currentUserId,
  currentUserName,
  initialDatesMet,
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
  const [datePhotoFile, setDatePhotoFile] = useState<File | null>(null);
  const [datePhotoPreview, setDatePhotoPreview] = useState<string | null>(null);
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

  const selectedEntry = datesByDayMap.get(selectedDay);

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
      setExistingPhotoUrl(null);
    }
    if (datePhotoPreview) URL.revokeObjectURL(datePhotoPreview);
    setDatePhotoFile(null);
    setDatePhotoPreview(null);
    setShowForm(true);
  };

  const handleSaveDateMet = async (e: React.FormEvent) => {
    e.preventDefault();
    const dateStr = `${monthPrefix}-${String(selectedDay).padStart(2, '0')}`;

    let finalPhotoUrl: string | null = existingPhotoUrl;
    if (datePhotoFile) {
      setIsUploadingPhoto(true);
      const upRes = await uploadCouplePhoto({
        file: datePhotoFile,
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
    if (datePhotoPreview) URL.revokeObjectURL(datePhotoPreview);
    setDatePhotoFile(null);
    setDatePhotoPreview(null);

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
            <div key={`empty-${idx}`} className="h-11" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNumber = idx + 1;
            const metEntry = datesByDayMap.get(dayNumber);
            const isSelected = selectedDay === dayNumber;

            return (
              <motion.button
                key={dayNumber}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setSelectedDay(dayNumber);
                  setShowForm(false);
                }}
                className={`relative h-11 rounded-xl text-xs font-medium flex flex-col items-center justify-center transition-all ${
                  metEntry
                    ? isSelected
                      ? 'bg-nh-primary-hover text-white ring-2 ring-nh-primary/40 font-bold'
                      : 'bg-nh-primary text-white shadow-xs font-semibold'
                    : isSelected
                    ? 'bg-nh-surface-2 text-nh-primary border border-nh-primary font-semibold'
                    : 'bg-nh-bg text-nh-ink hover:bg-nh-surface-2'
                }`}
              >
                <span>{dayNumber}</span>
                {metEntry && (
                  <Heart className="w-2.5 h-2.5 fill-nh-hero-tint text-nh-hero-tint mt-0.5" />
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

            <div>
              <label className="block text-xs font-medium text-nh-muted-dark mb-1.5">
                Fotografía del día (opcional)
              </label>
              {datePhotoPreview || existingPhotoUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-nh-border-strong">
                  <img
                    src={datePhotoPreview || existingPhotoUrl!}
                    alt="Vista previa"
                    className="w-full h-40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (datePhotoPreview) URL.revokeObjectURL(datePhotoPreview);
                      setDatePhotoFile(null);
                      setDatePhotoPreview(null);
                      setExistingPhotoUrl(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer w-full py-3 px-4 rounded-2xl border border-dashed border-nh-border-strong bg-nh-bg hover:bg-[#F3EAE6] flex items-center justify-center gap-2 text-xs font-medium text-nh-primary">
                  <ImagePlus className="w-4 h-4" />
                  <span>Adjuntar foto de este día</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setDatePhotoFile(f);
                      setDatePhotoPreview(URL.createObjectURL(f));
                    }}
                    className="hidden"
                  />
                </label>
              )}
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

                {selectedEntry.photo_url && (
                  <img
                    src={selectedEntry.photo_url}
                    alt={selectedEntry.location || 'Cita'}
                    className="w-full max-h-64 object-cover rounded-2xl border border-nh-border"
                  />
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
