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
} from 'lucide-react';
import { registerDateMetAction } from '@/app/actions/couple-actions';
import { uploadCouplePhoto } from '@/lib/media-upload';
import type { DateMet, DateMood } from '@/types/database';

interface CalendarDatesModuleProps {
  relationshipId: string;
  initialDatesMet: DateMet[];
  initialNowIso: string;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarDatesModule({
  relationshipId,
  initialDatesMet,
  initialNowIso,
}: CalendarDatesModuleProps) {
  const [datesMet, setDatesMet] = useState<DateMet[]>(initialDatesMet);
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    new Date(initialNowIso).getDate()
  );

  useEffect(() => {
    const clientNow = new Date();
    setNow(clientNow);
    setSelectedDay(clientNow.getDate());
  }, []);
  const [locationInput, setLocationInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [moodInput, setMoodInput] = useState<DateMood>('romantic');
  const [datePhotoFile, setDatePhotoFile] = useState<File | null>(null);
  const [datePhotoPreview, setDatePhotoPreview] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const firstDayOfWeek = useMemo(() => {
    const day = new Date(currentYear, currentMonth, 1).getDay();
    return day === 0 ? 6 : day - 1; // Lunes = 0
  }, [currentYear, currentMonth]);

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(
    2,
    '0'
  )}`;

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

  // Estadísticas del mes: total días vistos y lugares más visitados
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
      'Nuestro rincón favorito';

    return {
      totalThisMonth: monthEntries.length,
      streakWeeks: Math.max(3, Math.ceil(datesMet.length / 2)),
      topPlace,
    };
  }, [datesByDayMap, datesMet]);

  const selectedEntry = datesByDayMap.get(selectedDay);

  const handleSaveDateMet = async (e: React.FormEvent) => {
    e.preventDefault();
    const dateStr = `${monthPrefix}-${String(selectedDay).padStart(2, '0')}`;

    let uploadedPhotoUrl: string | null = null;
    if (datePhotoFile) {
      setIsUploadingPhoto(true);
      const upRes = await uploadCouplePhoto({
        file: datePhotoFile,
        relationshipId,
        folder: 'dates',
      });
      setIsUploadingPhoto(false);
      if (upRes.ok && upRes.url) {
        uploadedPhotoUrl = upRes.url;
      }
    }

    const optimisticEntry: DateMet = {
      id: `local-${dateStr}`,
      relationship_id: relationshipId,
      date: dateStr,
      location: locationInput.trim() || 'Cita especial',
      note: noteInput.trim() || 'Un día hermoso juntos.',
      mood: moodInput,
      photo_url: uploadedPhotoUrl,
      created_by: null,
      created_at: new Date().toISOString(),
    };

    setDatesMet((prev) => [
      optimisticEntry,
      ...prev.filter((d) => d.date !== dateStr),
    ]);
    setShowForm(false);
    setLocationInput('');
    setNoteInput('');
    if (datePhotoPreview) URL.revokeObjectURL(datePhotoPreview);
    setDatePhotoFile(null);
    setDatePhotoPreview(null);

    startTransition(async () => {
      await registerDateMetAction({
        relationshipId,
        date: dateStr,
        location: optimisticEntry.location || '',
        note: optimisticEntry.note || '',
        mood: moodInput,
        photoUrl: uploadedPhotoUrl || undefined,
      });
    });
  };

  return (
    <div className="space-y-4">
      {/* Tarjetas de Estadísticas Rápidas Responsivas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs">
          <div className="flex items-center gap-1.5 text-[#8C4A52] text-xs font-medium">
            <CalendarHeart className="w-4 h-4 shrink-0" />
            <span>Este mes</span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#231917] mt-1">
            {stats.totalThisMonth}
          </p>
          <span className="text-[11px] text-[#7D6C67]">días juntos</span>
        </div>

        <div className="rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs">
          <div className="flex items-center gap-1.5 text-amber-700 text-xs font-medium">
            <Flame className="w-4 h-4 shrink-0" />
            <span>Racha activa</span>
          </div>
          <p className="text-2xl font-serif font-bold text-[#231917] mt-1">
            {stats.streakWeeks} sem
          </p>
          <span className="text-[11px] text-[#7D6C67]">viéndose</span>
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

      {/* Calendario Mensual Interactivo */}
      <div className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-serif font-semibold text-[#231917] capitalize">
              {now.toLocaleDateString('es-MX', {
                month: 'long',
                year: 'numeric',
              })}
            </h3>
            <p className="text-xs text-[#7D6C67] mt-0.5">
              Toca un día para ver su bitácora o marcar que se vieron
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#8C4A52] text-white text-xs font-semibold shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Hoy nos vimos</span>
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
            <div key={`empty-${idx}`} className="h-10" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNumber = idx + 1;
            const metEntry = datesByDayMap.get(dayNumber);
            const isSelected = selectedDay === dayNumber;

            return (
              <button
                key={dayNumber}
                type="button"
                onClick={() => {
                  setSelectedDay(dayNumber);
                  setShowForm(false);
                }}
                className={`relative h-10 rounded-xl text-xs font-medium flex flex-col items-center justify-center transition-all ${
                  metEntry
                    ? 'bg-[#8C4A52] text-white shadow-xs font-semibold'
                    : isSelected
                    ? 'bg-[#F3E5DF] text-[#8C4A52] border border-[#8C4A52]'
                    : 'bg-[#FAF7F5] text-[#3D2F2C] hover:bg-[#F2EAE6]'
                }`}
              >
                <span>{dayNumber}</span>
                {metEntry && (
                  <Heart className="w-2.5 h-2.5 fill-rose-200 text-rose-200 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Detalle del Día Seleccionado o Formulario de Registro */}
      <AnimatePresence mode="wait">
        {showForm ? (
          <motion.form
            key="date-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleSaveDateMet}
            className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-serif font-semibold text-[#231917]">
                Registrar encuentro · Día {selectedDay}
              </h4>
              <span className="text-[11px] text-[#8C4A52] font-medium">
                Bitácora de pareja
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                ¿Dónde se vieron?
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Café Botánico, Nuestro depa, Cineteca..."
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs focus:outline-none focus:border-[#8C4A52]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                Breve reseña o detalle que quieras recordar
              </label>
              <textarea
                rows={2}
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
                Fotografía rápida del día (opcional)
              </label>
              {datePhotoPreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-[#E6DAD5]">
                  <img
                    src={datePhotoPreview}
                    alt="Vista previa"
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(datePhotoPreview);
                      setDatePhotoFile(null);
                      setDatePhotoPreview(null);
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
            className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs"
          >
            {selectedEntry ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-[#8C4A52] text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Nos vimos el día {selectedDay}
                  </span>
                  {selectedEntry.location && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#6E5D59]">
                      <MapPin className="w-3.5 h-3.5 text-[#8C4A52]" />
                      {selectedEntry.location}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#231917] leading-relaxed">
                  {selectedEntry.note}
                </p>
                {selectedEntry.photo_url && (
                  <img
                    src={selectedEntry.photo_url}
                    alt={selectedEntry.location || 'Cita'}
                    className="w-full h-40 object-cover rounded-2xl border border-[#EFE6E2] mt-2"
                  />
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#231917]">
                    Día {selectedDay} sin cita registrada aún
                  </p>
                  <p className="text-xs text-[#7D6C67]">
                    ¿Se vieron en persona este día? Agrégalo a su racha.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF7F5] border border-[#D8C3BC] text-xs font-semibold text-[#8C4A52]"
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
