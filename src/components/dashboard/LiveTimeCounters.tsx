'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Heart,
  Clock,
  CalendarCheck2,
  Compass,
  Pencil,
  X,
  Check,
} from 'lucide-react';
import {
  calculateElapsedPrecision,
  calculateNextMilestoneCountdown,
  hasOfficialAnniversary,
} from '@/lib/utils';
import { updateRelationshipDatesAction } from '@/app/actions/couple-actions';
import type { SpecialDate } from '@/types/database';

interface LiveTimeCountersProps {
  relationshipId: string;
  relationshipTitle: string;
  meetingDate: string;
  anniversaryDate: string | null;
  specialDates: SpecialDate[];
  partnerName: string;
  myName: string;
  initialNowIso: string;
}

export function LiveTimeCounters({
  relationshipId,
  relationshipTitle,
  meetingDate,
  anniversaryDate,
  specialDates,
  partnerName,
  myName,
  initialNowIso,
}: LiveTimeCountersProps) {
  const [localTitle, setLocalTitle] = useState(relationshipTitle);
  const [localMeetingDate, setLocalMeetingDate] = useState(meetingDate);
  const [localAnnivDate, setLocalAnnivDate] = useState<string | null>(
    anniversaryDate
  );

  const isOfficial = hasOfficialAnniversary(localAnnivDate);

  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));
  const [activeClockView, setActiveClockView] = useState<
    'anniversary' | 'meeting'
  >(() => (isOfficial ? 'anniversary' : 'meeting'));

  // Estado del modal de edición de fechas
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTitle, setEditTitle] = useState(relationshipTitle);
  const [editMeetingYmd, setEditMeetingYmd] = useState(() =>
    meetingDate.slice(0, 10)
  );
  const [editIsOfficial, setEditIsOfficial] = useState(isOfficial);
  const [editAnnivYmd, setEditAnnivYmd] = useState(() =>
    hasOfficialAnniversary(anniversaryDate)
      ? anniversaryDate!.slice(0, 10)
      : initialNowIso.slice(0, 10)
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setNow(new Date());
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!hasOfficialAnniversary(localAnnivDate)) {
      setActiveClockView('meeting');
    }
  }, [localAnnivDate]);

  const meetingElapsed = calculateElapsedPrecision(localMeetingDate, now);
  const anniversaryElapsed =
    isOfficial && localAnnivDate
      ? calculateElapsedPrecision(localAnnivDate, now)
      : meetingElapsed;

  const nextMilestone = calculateNextMilestoneCountdown(
    specialDates,
    localAnnivDate,
    now,
    localMeetingDate
  );

  const displayedClock =
    isOfficial && activeClockView === 'anniversary'
      ? anniversaryElapsed
      : meetingElapsed;

  const openEditor = (preselectOfficial?: boolean) => {
    setEditTitle(localTitle);
    setEditMeetingYmd(localMeetingDate.slice(0, 10));
    const currentOfficial = hasOfficialAnniversary(localAnnivDate);
    setEditIsOfficial(
      preselectOfficial !== undefined ? preselectOfficial : currentOfficial
    );
    setEditAnnivYmd(
      currentOfficial
        ? localAnnivDate!.slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    );
    setEditError(null);
    setShowEditModal(true);
  };

  const handleSaveDates = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    const nextMeetingIso = `${editMeetingYmd}T12:00:00.000Z`;
    const nextAnnivIso = editIsOfficial ? `${editAnnivYmd}T12:00:00.000Z` : null;

    startTransition(async () => {
      const res = await updateRelationshipDatesAction({
        relationshipId,
        title: editTitle,
        meetingDate: editMeetingYmd,
        anniversaryDate: editIsOfficial ? editAnnivYmd : null,
      });

      if (!res.ok) {
        setEditError(res.error || 'No se pudieron actualizar las fechas.');
        return;
      }

      setLocalTitle(editTitle.trim() || 'Nuestra Historia');
      setLocalMeetingDate(nextMeetingIso);
      setLocalAnnivDate(nextAnnivIso);
      setActiveClockView(editIsOfficial ? 'anniversary' : 'meeting');
      setShowEditModal(false);
    });
  };

  return (
    <>
      <section className="space-y-3.5">
        {/* Tarjeta Principal Hero: Contadores en Vivo */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8C4A52] via-[#743941] to-[#4A2228] text-[#FAF7F5] p-5 shadow-[0_18px_40px_-15px_rgba(140,74,82,0.45)]"
        >
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/5 blur-2xl pointer-events-none" />

          {/* Cabecera de Pareja, Botón Editar Fechas y Selector de Hito */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 backdrop-blur-xs text-xs font-medium truncate">
                <Heart className="w-3.5 h-3.5 fill-rose-200 text-rose-200 animate-pulse shrink-0" />
                <span className="truncate">
                  {myName} & {partnerName}
                </span>
              </div>

              <button
                type="button"
                onClick={() => openEditor()}
                title="Editar fechas de nuestra historia"
                aria-label="Editar fechas"
                className="w-7 h-7 rounded-full bg-white/12 hover:bg-white/22 text-rose-100 flex items-center justify-center transition-colors shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>

            {isOfficial ? (
              <div className="inline-flex rounded-full bg-black/20 p-0.5 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveClockView('anniversary')}
                  className={`px-2.5 py-1 rounded-full transition-all ${
                    activeClockView === 'anniversary'
                      ? 'bg-[#FAF7F5] text-[#743941] font-semibold'
                      : 'text-white/75'
                  }`}
                >
                  Noviazgo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveClockView('meeting')}
                  className={`px-2.5 py-1 rounded-full transition-all ${
                    activeClockView === 'meeting'
                      ? 'bg-[#FAF7F5] text-[#743941] font-semibold'
                      : 'text-white/75'
                  }`}
                >
                  Nos conocimos
                </button>
              </div>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-white/14 text-rose-100 text-[11px] font-medium shrink-0">
                Conociéndonos ✨
              </span>
            )}
          </div>

          {/* Contador Principal de Días Totales */}
          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-rose-100/80">
                {isOfficial && activeClockView === 'anniversary'
                  ? 'Tiempo siendo novios'
                  : 'Desde que cruzamos caminos'}
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  suppressHydrationWarning
                  className="text-4xl font-serif font-semibold tracking-tight"
                >
                  {displayedClock.totalDays.toLocaleString('es-MX')}
                </span>
                <span className="text-sm text-rose-100/90 font-medium">
                  días juntos
                </span>
              </div>
            </div>

            <div className="text-right text-xs text-rose-100/85">
              <span suppressHydrationWarning className="block font-medium">
                {displayedClock.years}a · {displayedClock.months}m ·{' '}
                {displayedClock.days}d
              </span>
              <span className="text-[11px] text-rose-200/75">
                Precisión en vivo
              </span>
            </div>
          </div>

          {/* Desglose en Vivo: Meses, Horas, Minutos, Segundos */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-3 py-2.5 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg font-mono font-semibold"
              >
                {displayedClock.years * 12 + displayedClock.months}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-rose-100/75">
                Meses
              </span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-3 py-2.5 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg font-mono font-semibold"
              >
                {String(displayedClock.hours).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-rose-100/75">
                Horas
              </span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-3 py-2.5 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg font-mono font-semibold"
              >
                {String(displayedClock.minutes).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-rose-100/75">
                Minutos
              </span>
            </div>
            <div className="rounded-2xl bg-white/14 backdrop-blur-xs px-3 py-2.5 text-center border border-rose-200/25">
              <span
                suppressHydrationWarning
                className="block text-lg font-mono font-semibold text-rose-100"
              >
                {String(displayedClock.seconds).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-rose-100/80">
                Segs
              </span>
            </div>
          </div>

          {/* Barra comparativa secundaria */}
          <div className="mt-3.5 pt-3 border-t border-white/12 flex items-center justify-between gap-2 text-xs text-rose-100/85">
            <div className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-rose-200 shrink-0" />
              <span>
                Conocidos hace{' '}
                <strong suppressHydrationWarning>
                  {meetingElapsed.totalDays.toLocaleString('es-MX')} días
                </strong>
              </span>
            </div>

            {isOfficial ? (
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-rose-200 shrink-0" />
                <span>
                  Novios hace{' '}
                  <strong suppressHydrationWarning>
                    {anniversaryElapsed.totalDays.toLocaleString('es-MX')} días
                  </strong>
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openEditor(true)}
                className="px-2.5 py-1 rounded-full bg-[#FAF7F5] text-[#743941] text-[11px] font-semibold hover:bg-white transition-colors shrink-0"
              >
                ¿Ya son novios? Registrar ♥
              </button>
            )}
          </div>
        </motion.div>

        {/* Cuenta regresiva al próximo hito o fecha especial */}
        <div className="rounded-2xl bg-white p-4 border border-[#EFE6E2] shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#8C4A52]/10 text-[#8C4A52] flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#F5EFEA] text-[#8C4A52]">
                  Próximo Hito
                </span>
                <span suppressHydrationWarning className="text-xs text-[#7D6C67]">
                  {nextMilestone.formattedDate}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#231917] mt-0.5">
                {nextMilestone.title}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-baseline gap-1 px-3 py-1.5 rounded-xl bg-[#FAF7F5] border border-[#E6DAD5]">
              <Sparkles className="w-3.5 h-3.5 text-[#8C4A52] self-center mr-0.5" />
              <span
                suppressHydrationWarning
                className="text-base font-mono font-bold text-[#8C4A52]"
              >
                {nextMilestone.daysLeft}d
              </span>
              <span
                suppressHydrationWarning
                className="text-xs font-mono text-[#6E5D59]"
              >
                {nextMilestone.hoursLeft}h {nextMilestone.minutesLeft}m
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Modal para Editar Fechas en Cualquier Momento */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.form
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 36 }}
              onSubmit={handleSaveDates}
              className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#EFE6E2] space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-serif font-semibold text-[#231917]">
                    Editar fechas de nuestra historia
                  </h3>
                  <p className="text-xs text-[#7D6C67]">
                    Puedes actualizarlas o activar su noviazgo cuando quieran
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="p-2 rounded-full bg-[#FAF7F5] text-[#6E5D59] hover:text-[#231917]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                  Nombre de su bitácora
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                  Día en que se conocieron
                </label>
                <input
                  type="date"
                  required
                  value={editMeetingYmd}
                  onChange={(e) => setEditMeetingYmd(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-[#5C4B47]">
                  Estado actual de su relación
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F5EFEA] text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setEditIsOfficial(false)}
                    className={`py-2 rounded-xl transition-all ${
                      !editIsOfficial
                        ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                        : 'text-[#6E5D59]'
                    }`}
                  >
                    Aún no somos novios
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditIsOfficial(true)}
                    className={`py-2 rounded-xl transition-all ${
                      editIsOfficial
                        ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                        : 'text-[#6E5D59]'
                    }`}
                  >
                    ¡Ya somos novios!
                  </button>
                </div>

                {editIsOfficial ? (
                  <div>
                    <label className="block text-xs font-medium text-[#5C4B47] mb-1">
                      Fecha oficial de inicio de noviazgo
                    </label>
                    <input
                      type="date"
                      required
                      value={editAnnivYmd}
                      onChange={(e) => setEditAnnivYmd(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-[#6E5D59] bg-[#FAF7F5] p-3 rounded-2xl border border-[#E9DFDA]">
                    El contador mostrará en vivo los días desde que se conocieron
                    y dejará libre la fecha de noviazgo para cuando llegue el
                    gran día ♥
                  </p>
                )}
              </div>

              {editError && (
                <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                  {editError}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-3.5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isPending ? 'Guardando cambios...' : 'Guardar fechas'}
                </span>
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
