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
        <div className="rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs">
          <div className="flex items-center gap-1.5 text-[#8C4A52] text-xs font-medium">
            <CalendarHeart className="w-4 h-4 shrink-0" />
            <span>En este mes</span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#231917] mt-1">
            {stats.totalThisMonth}
          </p>
          <span className="text-[11px] text-[#7D6C67]">días juntos</span>
        </div>

        <div className="rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs">
          <div className="flex items-center gap-1.5 text-amber-700 text-xs font-medium">
            <Flame className="w-4 h-4 shrink-0" />
            <span>Total histórico</span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#231917] mt-1">
            {stats.totalAllTime}
          </p>
          <span className="text-[11px] text-[#7D6C67]">citas registradas</span>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs">
          <div className="flex items-center gap-1.5 text-[#8C4A52] text-xs font-medium">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Lugar favorito</span>
          </div>
          <p className="text-sm font-semibold text-[#231917] mt-1.5">
            {stats.topPlace}
          </p>
        </div>
      </div>

      {/* Calendario Mensual Interactivo con Navegación de Meses Pasados y Futuros */}
      <div className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
          {/* Selector de Mes Anterior / Siguiente */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Mes anterior"
              className="w-8 h-8 rounded-xl bg-[#FAF7F5] hover:bg-[#F2EAE6] border border-[#E6DAD5] text-[#4A3B38] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <h3 className="text-sm sm:text-base font-serif font-semibold text-[#231917] capitalize min-w-[138px] text-center">
              {viewMonthLabel}
            </h3>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Mes siguiente"
              className="w-8 h-8 rounded-xl bg-[#FAF7F5] hover:bg-[#F2EAE6] border border-[#E6DAD5] text-[#4A3B38] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1.5 rounded-xl bg-[#F5EFEA] text-[#8C4A52] text-[11px] font-semibold hover:bg-[#ECE2DC]"
            >
              Hoy
            </button>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={openFormForSelectedDay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#8C4A52] text-white text-xs font-semibold shadow-xs shrink-0 ml-auto"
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

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#8C7A75] mb-2">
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
                      ? 'bg-[#6F363D] text-white ring-2 ring-[#8C4A52]/40 font-bold'
                      : 'bg-[#8C4A52] text-white shadow-xs font-semibold'
                    : isSelected
                    ? 'bg-[#F3E5DF] text-[#8C4A52] border border-[#8C4A52] font-semibold'
                    : 'bg-[#FAF7F5] text-[#3D2F2C] hover:bg-[#F2EAE6]'
                }`}
              >
                <span>{dayNumber}</span>
                {metEntry && (
                  <Heart className="w-2.5 h-2.5 fill-rose-200 text-rose-200 mt-0.5" />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Detalle del Día Seleccionado o Formulario de Creación / Edición Colaborativa */}
      <AnimatePresence mode="wait">
        {showForm ? (
          <motion.form
            key="date-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleSaveDateMet}
            className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-serif font-semibold text-[#231917]">
                {selectedEntry
                  ? `Editar / Complementar cita · ${selectedDay} de ${viewMonthLabel}`
                  : `Registrar cita · ${selectedDay} de ${viewMonthLabel}`}
              </h4>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-full bg-[#FAF7F5] text-[#6E5D59]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                ¿Dónde se vieron?
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Café Botánico, Coyoacán, Nuestro rincón..."
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs focus:outline-none focus:border-[#8C4A52]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                Reseña compartida (ambos pueden complementarla)
              </label>
              <textarea
                rows={3}
                required
                placeholder="¿Qué comieron, de qué rieron o qué hizo especial este día?"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs focus:outline-none focus:border-[#8C4A52]"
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
                      ? 'bg-[#8C4A52] text-white border-[#8C4A52]'
                      : 'bg-[#FAF7F5] text-[#5C4B47] border-[#E6DAD5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                Fotografía del día (opcional)
              </label>
              {datePhotoPreview || existingPhotoUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-[#E6DAD5]">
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
                <label className="cursor-pointer w-full py-3 px-4 rounded-2xl border border-dashed border-[#D8C3BC] bg-[#FAF7F5] hover:bg-[#F3EAE6] flex items-center justify-center gap-2 text-xs font-medium text-[#8C4A52]">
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
              className="w-full py-3 rounded-2xl bg-[#8C4A52] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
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
            className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs"
          >
            {selectedEntry ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-[#8C4A52] text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Nos vimos el {selectedDay} de {viewMonthLabel}
                  </span>

                  <div className="flex items-center gap-2">
                    {selectedEntry.location && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#6E5D59]">
                        <MapPin className="w-3.5 h-3.5 text-[#8C4A52]" />
                        {selectedEntry.location}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={openFormForSelectedDay}
                      title="Editar o complementar cita"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FAF7F5] border border-[#E6DAD5] text-[11px] font-semibold text-[#8C4A52]"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#231917] leading-relaxed whitespace-pre-line">
                  {selectedEntry.note}
                </p>

                {selectedEntry.photo_url && (
                  <img
                    src={selectedEntry.photo_url}
                    alt={selectedEntry.location || 'Cita'}
                    className="w-full max-h-64 object-cover rounded-2xl border border-[#EFE6E2]"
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
                  <p className="text-sm font-medium text-[#231917]">
                    {selectedDay} de {viewMonthLabel} sin cita registrada
                  </p>
                  <p className="text-xs text-[#7D6C67] mt-0.5">
                    ¿Se vieron en persona ese día? Márquenlo en su calendario.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openFormForSelectedDay}
                  className="px-4 py-2 rounded-xl bg-[#FAF7F5] border border-[#D8C3BC] text-xs font-semibold text-[#8C4A52]"
                >
                  Marcar día
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
