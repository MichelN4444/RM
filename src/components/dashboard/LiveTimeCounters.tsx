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
  formatDisplayName,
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

  const displayMyName = formatDisplayName(myName);
  const displayPartnerName = formatDisplayName(partnerName);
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
      <section className="space-y-4">
        {/* Tarjeta Principal Hero: Contadores en Vivo */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-nh-primary via-nh-primary-mid to-nh-primary-deep text-nh-bg p-5 sm:p-6 shadow-[0_22px_48px_-16px_rgba(var(--nh-glow-rgb),0.45)]"
        >
          {/* Resplandor ambiental animado sutil */}
          <motion.div
            animate={{
              scale: [1, 1.15, 1],
              opacity: [0.12, 0.22, 0.12],
            }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-nh-hero-tint blur-3xl pointer-events-none"
          />

          {/* Cabecera Espaciosa sin truncar nombres */}
          <div className="relative flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-xs text-xs sm:text-sm font-medium">
              <motion.span
                animate={{ scale: [1, 1.18, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="inline-flex"
              >
                <Heart className="w-3.5 h-3.5 fill-nh-hero-tint text-nh-hero-tint shrink-0" />
              </motion.span>
              <span>
                {displayMyName} & {displayPartnerName}
              </span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {isOfficial ? (
                <div className="inline-flex rounded-full bg-black/22 p-0.5 text-[11px]">
                  {(
                    [
                      ['anniversary', 'Noviazgo'],
                      ['meeting', 'Nos conocimos'],
                    ] as const
                  ).map(([key, label]) => {
                    const active = activeClockView === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveClockView(key)}
                        className={`relative px-3 py-1 rounded-full transition-colors ${
                          active
                            ? 'text-nh-primary-hover font-semibold'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="clock-mode-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 400,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-full bg-nh-bg"
                          />
                        )}
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="px-3 py-1 rounded-full bg-white/14 text-nh-hero-tint text-[11px] font-medium whitespace-nowrap">
                  Conociéndonos ✨
                </span>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => openEditor()}
                title="Editar fechas de nuestra historia"
                aria-label="Editar fechas"
                className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/24 text-nh-hero-tint flex items-center justify-center transition-colors shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
              </motion.button>
            </div>
          </div>

          {/* Contador Principal de Días Totales */}
          <div className="relative mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-nh-hero-tint/80 font-medium">
                {isOfficial && activeClockView === 'anniversary'
                  ? 'Tiempo siendo novios'
                  : 'Desde que cruzamos caminos'}
              </p>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span
                  suppressHydrationWarning
                  className="text-4xl sm:text-5xl font-serif font-semibold tracking-tight leading-none"
                >
                  {displayedClock.totalDays.toLocaleString('es-MX')}
                </span>
                <span className="text-sm sm:text-base text-nh-hero-tint/90 font-medium">
                  días juntos
                </span>
              </div>
            </div>

            <div className="text-right text-xs text-nh-hero-tint/85 ml-auto">
              <span
                suppressHydrationWarning
                className="block font-semibold text-sm text-white"
              >
                {displayedClock.years}a · {displayedClock.months}m ·{' '}
                {displayedClock.days}d
              </span>
              <span className="text-[11px] text-nh-hero-tint/75">
                Precisión en vivo
              </span>
            </div>
          </div>

          {/* Desglose en Vivo: Meses, Horas, Minutos, Segundos */}
          <div className="relative mt-5 grid grid-cols-4 gap-2 sm:gap-3">
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-2 py-3 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg sm:text-xl font-mono font-semibold"
              >
                {displayedClock.years * 12 + displayedClock.months}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-nh-hero-tint/75 mt-0.5 block">
                Meses
              </span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-2 py-3 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg sm:text-xl font-mono font-semibold"
              >
                {String(displayedClock.hours).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-nh-hero-tint/75 mt-0.5 block">
                Horas
              </span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-2 py-3 text-center border border-white/10">
              <span
                suppressHydrationWarning
                className="block text-lg sm:text-xl font-mono font-semibold"
              >
                {String(displayedClock.minutes).padStart(2, '0')}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-nh-hero-tint/75 mt-0.5 block">
                Minutos
              </span>
            </div>
            <div className="rounded-2xl bg-white/16 backdrop-blur-xs px-2 py-3 text-center border border-nh-hero-tint/30 overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={displayedClock.seconds}
                  initial={{ y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 10, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  suppressHydrationWarning
                  className="block text-lg sm:text-xl font-mono font-semibold text-nh-hero-tint"
                >
                  {String(displayedClock.seconds).padStart(2, '0')}
                </motion.span>
              </AnimatePresence>
              <span className="text-[10px] uppercase tracking-wider text-nh-hero-tint/80 mt-0.5 block">
                Segs
              </span>
            </div>
          </div>

          {/* Barra comparativa secundaria */}
          <div className="relative mt-4 pt-3.5 border-t border-white/12 flex flex-wrap items-center justify-between gap-2.5 text-xs text-nh-hero-tint/85">
            <div className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-nh-hero-tint shrink-0" />
              <span>
                Conocidos hace{' '}
                <strong suppressHydrationWarning>
                  {meetingElapsed.totalDays.toLocaleString('es-MX')} días
                </strong>
              </span>
            </div>

            {isOfficial ? (
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-nh-hero-tint shrink-0" />
                <span>
                  Novios hace{' '}
                  <strong suppressHydrationWarning>
                    {anniversaryElapsed.totalDays.toLocaleString('es-MX')} días
                  </strong>
                </span>
              </div>
            ) : (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => openEditor(true)}
                className="px-3.5 py-1.5 rounded-full bg-nh-bg text-nh-primary-hover text-xs font-semibold hover:bg-white transition-colors shadow-xs"
              >
                ¿Ya son novios? Registrar ♥
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Cuenta regresiva al próximo hito — Diseño aireado sin apretar textos */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06, type: 'spring', stiffness: 280, damping: 26 }}
          className="rounded-[26px] bg-white p-4 sm:p-5 border border-nh-border shadow-[0_8px_28px_-12px_rgba(35,25,23,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-nh-primary/10 text-nh-primary flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full bg-nh-surface text-nh-primary whitespace-nowrap">
                  Próximo Hito
                </span>
                <span
                  suppressHydrationWarning
                  className="text-xs font-medium text-nh-muted whitespace-nowrap"
                >
                  {nextMilestone.formattedDate}
                </span>
              </div>
              <p className="text-sm sm:text-base font-serif font-semibold text-nh-ink mt-1">
                {nextMilestone.title}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end pt-2.5 sm:pt-0 border-t sm:border-t-0 border-nh-surface shrink-0">
            <span className="text-[11px] text-nh-muted sm:hidden">
              Tiempo restante
            </span>
            <div className="inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-xl bg-nh-bg border border-nh-border-strong">
              <Sparkles className="w-3.5 h-3.5 text-nh-primary self-center" />
              <span
                suppressHydrationWarning
                className="text-base font-mono font-bold text-nh-primary"
              >
                {nextMilestone.daysLeft}d
              </span>
              <span
                suppressHydrationWarning
                className="text-xs font-mono text-nh-muted-dark"
              >
                {nextMilestone.hoursLeft}h {nextMilestone.minutesLeft}m
              </span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Modal para Editar Fechas en Cualquier Momento */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.form
              initial={{ opacity: 0, y: 40, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onSubmit={handleSaveDates}
              className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-nh-border space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-serif font-semibold text-nh-ink">
                    Editar fechas de nuestra historia
                  </h3>
                  <p className="text-xs text-nh-muted">
                    Puedes actualizarlas o activar su noviazgo cuando quieran
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="p-2 rounded-full bg-nh-bg text-nh-muted-dark hover:text-nh-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                  Nombre de su bitácora
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-sm focus:outline-none focus:border-nh-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                  Día en que se conocieron
                </label>
                <input
                  type="date"
                  required
                  value={editMeetingYmd}
                  onChange={(e) => setEditMeetingYmd(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-sm focus:outline-none focus:border-nh-primary"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-nh-muted-dark">
                  Estado actual de su relación
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-nh-surface text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setEditIsOfficial(false)}
                    className={`py-2 rounded-xl transition-all ${
                      !editIsOfficial
                        ? 'bg-white text-nh-primary shadow-xs font-semibold'
                        : 'text-nh-muted-dark'
                    }`}
                  >
                    Aún no somos novios
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditIsOfficial(true)}
                    className={`py-2 rounded-xl transition-all ${
                      editIsOfficial
                        ? 'bg-white text-nh-primary shadow-xs font-semibold'
                        : 'text-nh-muted-dark'
                    }`}
                  >
                    ¡Ya somos novios!
                  </button>
                </div>

                {editIsOfficial ? (
                  <div>
                    <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                      Fecha oficial de inicio de noviazgo
                    </label>
                    <input
                      type="date"
                      required
                      value={editAnnivYmd}
                      onChange={(e) => setEditAnnivYmd(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-sm focus:outline-none focus:border-nh-primary"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-nh-muted-dark bg-nh-bg p-3 rounded-2xl border border-nh-border-strong">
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
                className="w-full py-3.5 rounded-2xl bg-nh-primary hover:bg-nh-primary-hover text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isPending ? 'Guardando cambios...' : 'Guardar fechas'}
                </span>
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
