'use client';

import React, { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  CalendarHeart,
  Sparkles,
  BookHeart,
  MessageCircleHeart,
  KeyRound,
  Copy,
  Check,
  Gift,
  Lock,
  ArrowRight,
  UserPlus,
  Palette,
  X,
} from 'lucide-react';
import { LiveTimeCounters } from './LiveTimeCounters';
import { DailySongModule } from './DailySongModule';
import { FlashbackEngineBanner } from './FlashbackEngineBanner';
import { EmotionalMoodWidget } from './EmotionalMoodWidget';
import { CalendarDatesModule } from './CalendarDatesModule';
import { TimelineMemoriesModule } from './TimelineMemoriesModule';
import { CoupleDossierModule } from './CoupleDossierModule';
import { WeeklyCheckinModule } from './WeeklyCheckinModule';
import { AdventCalendarModule } from '@/components/advent/AdventCalendarModule';
import { updateUserAppThemeAction } from '@/app/actions/couple-actions';
import { APP_THEME_OPTIONS, resolveValidAppTheme } from '@/lib/app-theme';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatDisplayName } from '@/lib/utils';
import type {
  AppThemePalette,
  CoupleSpaceContext,
  EntryComment,
} from '@/types/database';

type ActiveModuleTab =
  | 'home'
  | 'advent'
  | 'calendar'
  | 'memories'
  | 'dossier'
  | 'checkin';

interface RomanticDashboardProps {
  context: CoupleSpaceContext;
  initialNowIso: string;
}

export function RomanticDashboard({
  context,
  initialNowIso,
}: RomanticDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveModuleTab>('home');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));
  const [entryComments, setEntryComments] = useState<EntryComment[]>(
    context.entryComments || []
  );
  const [appTheme, setAppTheme] = useState<AppThemePalette>(() =>
    resolveValidAppTheme(context.currentUser.preferences?.app_theme)
  );
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [, startThemeTransition] = useTransition();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Aplicar paleta personal de colores por usuario (sin afectar a la pareja)
  useEffect(() => {
    const dbTheme = context.currentUser.preferences?.app_theme;
    if (dbTheme) {
      setAppTheme(resolveValidAppTheme(dbTheme));
    } else if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(
        `nh_app_theme_${context.currentUser.id}`
      );
      if (cached) setAppTheme(resolveValidAppTheme(cached));
    }
  }, [context.currentUser.id, context.currentUser.preferences?.app_theme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.appTheme = appTheme;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`nh_app_theme_${context.currentUser.id}`, appTheme);
      } catch {
        // Ignorar en navegación privada
      }
    }
  }, [appTheme, context.currentUser.id]);

  const handleSelectPersonalTheme = (nextTheme: AppThemePalette) => {
    setAppTheme(nextTheme);
    setShowThemeMenu(false);
    startThemeTransition(async () => {
      await updateUserAppThemeAction(nextTheme);
    });
  };

  useEffect(() => {
    setEntryComments(context.entryComments || []);
  }, [context.entryComments]);

  // Sincronización global en tiempo real (Supabase Realtime) + refresco al volver a la app
  useEffect(() => {
    if (!context.isConfigured || !isSupabaseConfigured()) return;

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        router.refresh();
      }, 250);
    };

    const supabase = createClient();
    const relId = context.relationship.id;
    const partnerId = context.partnerUser?.id;

    let channel = supabase
      .channel(`couple-live-${relId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'memories',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'dates_met',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'entry_comments',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'daily_songs',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'weekly_checkins',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'weekly_topic_votes',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'advent_calendars',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'advent_days',
          filter: `relationship_id=eq.${relId}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'relationships',
          filter: `id=eq.${relId}`,
        },
        scheduleRefresh
      );

    if (partnerId) {
      channel = channel.on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${partnerId}`,
        },
        scheduleRefresh
      );
    }

    channel.subscribe();

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('online', scheduleRefresh);

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityOrOnline
      );
      window.removeEventListener('online', scheduleRefresh);
      supabase.removeChannel(channel);
    };
  }, [context.isConfigured, context.relationship.id, context.partnerUser?.id, router]);

  useEffect(() => {
    setNow(new Date());
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as ActiveModuleTab | null;
    if (
      tabParam &&
      ['home', 'advent', 'calendar', 'memories', 'dossier', 'checkin'].includes(
        tabParam
      )
    ) {
      setActiveTab(tabParam);
    }
  }, []);

  const partnerName = context.partnerUser
    ? formatDisplayName(context.partnerUser.full_name)
    : 'Tu Pareja';
  const myName = formatDisplayName(context.currentUser.full_name);
  const todayDayNumber = Math.min(24, now.getDate());
  const isCoupleLinked = Boolean(context.partnerUser);

  const handleCopyInvite = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(context.relationship.code_invite);
      }
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Silencioso en contextos HTTP sin portapapeles seguro
    }
  };

  const handleCommentAdded = (cmt: EntryComment) => {
    setEntryComments((prev) => [...prev, cmt]);
  };

  const handleCommentDeleted = (commentId: string) => {
    setEntryComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const activeThemeObj =
    APP_THEME_OPTIONS.find((t) => t.id === appTheme) || APP_THEME_OPTIONS[0];

  return (
    <div
      data-app-theme={appTheme}
      className="min-h-dvh bg-nh-bg text-nh-ink pb-32 transition-colors duration-300"
    >
      {/* Top App Bar Limpia y Responsiva */}
      <header className="sticky top-0 z-30 bg-nh-bg/88 backdrop-blur-xl border-b border-nh-border/80">
        <div className="max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <motion.div
              whileTap={{ scale: 0.92 }}
              onClick={() => setActiveTab('home')}
              className="cursor-pointer w-10 h-10 shrink-0 rounded-2xl bg-nh-primary text-nh-bg flex items-center justify-center shadow-sm shadow-nh-primary/25 transition-colors"
            >
              <Heart className="w-4 h-4 fill-current" />
            </motion.div>

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-serif font-semibold leading-snug text-nh-ink truncate">
                {context.relationship.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-nh-muted mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isCoupleLinked
                      ? 'bg-emerald-500'
                      : 'bg-amber-500 animate-pulse'
                  }`}
                />
                <span className="truncate">
                  {isCoupleLinked
                    ? 'Espacio privado sincronizado'
                    : 'Esperando vínculo de pareja'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            {/* Botón de Paleta Personal (solo cambia tu vista) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setShowThemeMenu((v) => !v)}
              title="Tu paleta de colores personal"
              aria-label="Cambiar tu paleta de colores personal"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-nh-border-strong text-[11px] font-semibold text-nh-primary shadow-2xs hover:bg-nh-surface transition-colors"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                style={{ backgroundColor: activeThemeObj.primaryHex }}
              />
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Estilo</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleCopyInvite}
              title="Copiar código de pareja"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-nh-border-strong text-[11px] font-mono font-semibold text-nh-primary shadow-2xs whitespace-nowrap"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-3 h-3 shrink-0" />
                  <span>{context.relationship.code_invite}</span>
                  <Copy className="w-3 h-3 text-nh-muted hidden sm:inline shrink-0" />
                </>
              )}
            </motion.button>

            {!isCoupleLinked && (
              <Link
                href="/onboarding"
                title="Vincular pareja"
                className="p-2 rounded-xl bg-nh-surface-2 text-nh-muted-dark hover:bg-nh-border transition-colors shrink-0"
              >
                <UserPlus className="w-4 h-4" />
              </Link>
            )}

            {/* Selector Flotante de Paleta Personal por Usuario */}
            <AnimatePresence>
              {showThemeMenu && (
                <>
                  <div
                    onClick={() => setShowThemeMenu(false)}
                    className="fixed inset-0 z-40"
                  />
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                    className="absolute right-0 top-12 z-50 w-72 sm:w-80 rounded-[24px] bg-white border border-nh-border-strong shadow-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-nh-ink flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-nh-primary" />
                          <span>Tu paleta personal</span>
                        </p>
                        <p className="text-[11px] text-nh-muted mt-0.5 leading-snug">
                          Solo aplica a tu cuenta; {partnerName} conserva sus
                          propios colores.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowThemeMenu(false)}
                        aria-label="Cerrar selector de colores"
                        className="p-1 rounded-full bg-nh-surface text-nh-muted hover:text-nh-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {APP_THEME_OPTIONS.map((opt) => {
                        const selected = appTheme === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectPersonalTheme(opt.id)}
                            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                              selected
                                ? 'bg-nh-surface border-nh-primary ring-1 ring-nh-primary/25'
                                : 'bg-nh-bg/60 border-nh-border hover:border-nh-border-strong'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-nh-ink">
                                  {opt.name}
                                </span>
                                {selected && (
                                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-nh-primary text-white">
                                    <Check className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-nh-muted mt-0.5">
                                {opt.tagline}
                              </p>
                            </div>

                            <div className="flex items-center -space-x-1 shrink-0">
                              {opt.swatches.map((hex) => (
                                <span
                                  key={hex}
                                  className="w-5 h-5 rounded-full border-2 border-white shadow-2xs"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Contenedor Principal Espacioso y Responsivo (Móvil, Tablet y Laptop) */}
      <main className="max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-7 space-y-5 lg:space-y-6">
        {!context.isConfigured && (
          <div className="rounded-2xl bg-nh-surface border border-nh-border-strong px-4 py-3 flex items-center justify-between gap-2 text-xs text-nh-muted-dark">
            <span>
              Vista interactiva · Conecta{' '}
              <code className="font-mono text-nh-primary">.env.local</code> con
              Supabase
            </span>
            <Link
              href="/login"
              className="font-semibold text-nh-primary underline underline-offset-2 shrink-0"
            >
              Auth UI →
            </Link>
          </div>
        )}

        {/* 1 y 2. Hero en Vivo + Canción del Día Persistente (Lado a lado en Laptop, apilados en Móvil) */}
        <div
          className={
            activeTab === 'home'
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start'
              : ''
          }
        >
          {activeTab === 'home' && (
            <div className="lg:col-span-7">
              <LiveTimeCounters
                relationshipId={context.relationship.id}
                relationshipTitle={context.relationship.title}
                meetingDate={context.relationship.meeting_date}
                anniversaryDate={context.relationship.anniversary_date}
                specialDates={context.specialDates}
                myName={myName}
                partnerName={partnerName}
                initialNowIso={initialNowIso}
              />
            </div>
          )}

          <div className={activeTab === 'home' ? 'lg:col-span-5' : ''}>
            <DailySongModule
              relationshipId={context.relationship.id}
              currentUserId={context.currentUser.id}
              currentUserName={myName}
              initialSongs={context.dailySongs}
              initialNowIso={initialNowIso}
              compactFloatingOnly={activeTab !== 'home'}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="tab-home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="space-y-5 lg:space-y-6"
            >
              {/* Motor "Un Día Como Hoy" (Flashback Engine) */}
              <FlashbackEngineBanner flashbacks={context.flashbacks} />

              {/* Bento Responsivo: Sintonía Emocional + Adviento & Check-in Semanal */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                <div className="lg:col-span-7">
                  <EmotionalMoodWidget
                    currentUser={context.currentUser}
                    partnerUser={context.partnerUser}
                  />
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5">
                  {/* Tarjeta Destacada: Calendario de Adviento Dinámico */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.1,
                      type: 'spring',
                      stiffness: 280,
                      damping: 26,
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => setActiveTab('advent')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveTab('advent')}
                    className="cursor-pointer rounded-[28px] bg-[#F7F3EA] border border-[#DDD5C6] p-5 shadow-[0_10px_30px_-14px_rgba(43,76,62,0.18)] space-y-3.5 transition-shadow hover:shadow-md flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2B4C3E] text-[#F7F3EA] text-[10px] font-bold uppercase tracking-wider">
                          <Gift className="w-3.5 h-3.5 text-rose-200" />
                          <span>Calendario de Sorpresas</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A9383B]">
                          <Lock className="w-3 h-3" />
                          Candado diario
                        </span>
                      </div>

                      <div>
                        <p
                          suppressHydrationWarning
                          className="text-base sm:text-lg font-serif font-semibold text-[#2B4C3E]"
                        >
                          Sorpresa del Día {todayDayNumber} lista para abrir
                        </p>
                        <p className="text-xs text-[#5F6B62] mt-1 leading-relaxed">
                          Regalos, cartas, cajas y puertas personalizables por
                          temporada con audios, fotos, videos y PDFs.
                        </p>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#2B4C3E]/80">
                        Para {partnerName} y para ti
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#A9383B] text-white text-xs font-semibold shadow-xs">
                        <span>Abrir Calendario</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </motion.div>

                  {/* Tarjeta Espaciosa de Check-in Semanal */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.18,
                      type: 'spring',
                      stiffness: 280,
                      damping: 26,
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => setActiveTab('checkin')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && setActiveTab('checkin')
                    }
                    className="cursor-pointer rounded-[28px] bg-white p-5 border border-nh-border shadow-[0_8px_28px_-12px_rgba(35,25,23,0.08)] space-y-3 transition-colors hover:border-nh-primary/35 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-nh-primary bg-nh-surface px-3 py-1 rounded-full">
                          Pregunta Semanal · {context.totalPromptsCount}{' '}
                          disponibles
                        </span>
                        <MessageCircleHeart className="w-4 h-4 text-nh-primary shrink-0" />
                      </div>

                      <p className="text-sm sm:text-base font-serif font-semibold text-nh-ink leading-relaxed">
                        “{context.currentPrompt.prompt_text}”
                      </p>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-xs">
                      <span className="text-nh-muted">
                        Respondan y voten el tema siguiente
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-nh-primary text-white font-semibold shadow-xs">
                        <span>Conectar</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Feed Inicial de Línea del Tiempo */}
              <TimelineMemoriesModule
                relationshipId={context.relationship.id}
                currentUserId={context.currentUser.id}
                currentUserName={myName}
                initialMemories={context.memories}
                initialMySavedPlaces={
                  context.currentUser.preferences?.saved_places || []
                }
                partnerSavedPlaces={
                  context.partnerUser?.preferences?.saved_places || []
                }
                entryComments={entryComments}
                onCommentAdded={handleCommentAdded}
                onCommentDeleted={handleCommentDeleted}
                compactFeedMode
                onViewAll={() => setActiveTab('memories')}
              />
            </motion.div>
          )}

          {activeTab === 'advent' && (
            <motion.div
              key="tab-advent"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <AdventCalendarModule
                initialMyCalendar={context.myAdventCalendar}
                initialPartnerCalendar={context.partnerAdventCalendar}
                myName={myName}
                partnerName={partnerName}
                initialNowIso={initialNowIso}
                isDemoMode={!context.isConfigured}
              />
            </motion.div>
          )}

          {activeTab === 'calendar' && (
            <motion.div
              key="tab-calendar"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <CalendarDatesModule
                relationshipId={context.relationship.id}
                currentUserId={context.currentUser.id}
                currentUserName={myName}
                initialDatesMet={context.datesMet}
                memories={context.memories}
                entryComments={entryComments}
                onCommentAdded={handleCommentAdded}
                onCommentDeleted={handleCommentDeleted}
                initialNowIso={initialNowIso}
              />
            </motion.div>
          )}

          {activeTab === 'memories' && (
            <motion.div
              key="tab-memories"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <TimelineMemoriesModule
                relationshipId={context.relationship.id}
                currentUserId={context.currentUser.id}
                currentUserName={myName}
                initialMemories={context.memories}
                initialMySavedPlaces={
                  context.currentUser.preferences?.saved_places || []
                }
                partnerSavedPlaces={
                  context.partnerUser?.preferences?.saved_places || []
                }
                entryComments={entryComments}
                onCommentAdded={handleCommentAdded}
                onCommentDeleted={handleCommentDeleted}
              />
            </motion.div>
          )}

          {activeTab === 'dossier' && (
            <motion.div
              key="tab-dossier"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <CoupleDossierModule
                relationshipId={context.relationship.id}
                currentUser={context.currentUser}
                partnerUser={context.partnerUser}
              />
            </motion.div>
          )}

          {activeTab === 'checkin' && (
            <motion.div
              key="tab-checkin"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <WeeklyCheckinModule
                relationshipId={context.relationship.id}
                currentPrompt={context.currentPrompt}
                totalPromptsCount={context.totalPromptsCount}
                currentWeekWinningCategory={context.currentWeekWinningCategory}
                initialNextWeekVotes={context.nextWeekVotes}
                currentUser={context.currentUser}
                partnerUser={context.partnerUser}
                initialMyCheckin={context.myCheckin}
                initialPartnerCheckin={context.partnerCheckin}
                initialPartnerHasAnswered={context.partnerHasAnswered}
                pastCheckins={context.pastCheckins}
                initialNowIso={initialNowIso}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Menú Inferior Flotante Tipo Cápsula (Floating Glassmorphic Dock) */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-4 inset-x-0 z-40 px-3 sm:px-6 pb-[env(safe-area-inset-bottom)] pointer-events-none"
      >
        <motion.div
          initial={{ y: 36, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="pointer-events-auto max-w-md md:max-w-xl mx-auto p-1.5 rounded-[28px] bg-white/88 backdrop-blur-xl border border-nh-border/90 shadow-[0_18px_45px_-8px_rgba(var(--nh-glow-rgb),0.24)] ring-1 ring-white/80 grid grid-cols-6 gap-1"
        >
          {(
            [
              ['home', 'Inicio', Heart],
              ['advent', 'Adviento', Gift],
              ['calendar', 'Citas', CalendarHeart],
              ['memories', 'Memorias', Sparkles],
              ['dossier', 'Dossier', BookHeart],
              ['checkin', 'Conectar', MessageCircleHeart],
            ] as [
              ActiveModuleTab,
              string,
              React.ComponentType<{ className?: string }>
            ][]
          ).map(([tabKey, label, Icon]) => {
            const isActive = activeTab === tabKey;
            const isAdvent = tabKey === 'advent';

            return (
              <motion.button
                key={tabKey}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setActiveTab(tabKey)}
                className={`relative py-2 px-1 rounded-[22px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-white font-semibold'
                    : 'text-nh-muted hover:text-nh-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="floating-dock-pill"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 32,
                    }}
                    className={`absolute inset-0 rounded-[22px] shadow-sm ${
                      isAdvent ? 'bg-[#2B4C3E]' : 'bg-nh-primary'
                    }`}
                  />
                )}

                <motion.span
                  animate={
                    isActive ? { y: -1, scale: 1.08 } : { y: 0, scale: 1 }
                  }
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="relative z-10"
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'
                    }`}
                  />
                </motion.span>
                <span className="relative z-10 text-[10px] leading-none tracking-tight">
                  {label}
                </span>
              </motion.button>
            );
          })}
        </motion.div>
      </nav>
    </div>
  );
}
