'use client';

import React, { useEffect, useRef, useState } from 'react';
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
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatDisplayName } from '@/lib/utils';
import type { CoupleSpaceContext, EntryComment } from '@/types/database';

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
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  return (
    <div className="min-h-dvh bg-[#FAF7F5] text-[#231917] pb-32">
      {/* Top App Bar Limpia y Responsiva */}
      <header className="sticky top-0 z-30 bg-[#FAF7F5]/88 backdrop-blur-xl border-b border-[#EFE6E2]/80">
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <motion.div
              whileTap={{ scale: 0.92 }}
              onClick={() => setActiveTab('home')}
              className="cursor-pointer w-10 h-10 shrink-0 rounded-2xl bg-[#8C4A52] text-[#FAF7F5] flex items-center justify-center shadow-sm shadow-[#8C4A52]/25"
            >
              <Heart className="w-4 h-4 fill-current" />
            </motion.div>

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-serif font-semibold leading-snug text-[#231917] truncate">
                {context.relationship.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-[#7D6C67] mt-0.5">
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

          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleCopyInvite}
              title="Copiar código de pareja"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#E6DAD5] text-[11px] font-mono font-semibold text-[#8C4A52] shadow-2xs whitespace-nowrap"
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
                  <Copy className="w-3 h-3 text-[#9A8883] hidden sm:inline shrink-0" />
                </>
              )}
            </motion.button>

            {!isCoupleLinked && (
              <Link
                href="/onboarding"
                title="Vincular pareja"
                className="p-2 rounded-xl bg-[#F2EAE6] text-[#5C4B47] hover:bg-[#E8DCD6] transition-colors shrink-0"
              >
                <UserPlus className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Contenedor Principal Espacioso y Responsivo */}
      <main className="max-w-lg mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {!context.isConfigured && (
          <div className="rounded-2xl bg-[#F5EFEA] border border-[#E2D4CE] px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#5C4B47]">
            <span>
              Vista interactiva · Conecta{' '}
              <code className="font-mono text-[#8C4A52]">.env.local</code> con
              Supabase
            </span>
            <Link
              href="/login"
              className="font-semibold text-[#8C4A52] underline underline-offset-2 shrink-0"
            >
              Auth UI →
            </Link>
          </div>
        )}

        {/* 1. Contadores en Vivo (solo en Inicio) */}
        {activeTab === 'home' && (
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
        )}

        {/* 2. Canción del Día Persistente (suena al abrir la app y no se corta al cambiar pestaña) */}
        <DailySongModule
          relationshipId={context.relationship.id}
          currentUserId={context.currentUser.id}
          currentUserName={myName}
          initialSongs={context.dailySongs}
          initialNowIso={initialNowIso}
          compactFloatingOnly={activeTab !== 'home'}
        />

        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="tab-home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="space-y-5"
            >
              {/* 3. Tarjeta Destacada: Calendario de Adviento Dinámico */}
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
                className="cursor-pointer rounded-[28px] bg-[#F7F3EA] border border-[#DDD5C6] p-5 shadow-[0_10px_30px_-14px_rgba(43,76,62,0.18)] space-y-3.5 transition-shadow hover:shadow-md"
              >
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

              {/* 4. Motor "Un Día Como Hoy" (Flashback Engine) */}
              <FlashbackEngineBanner flashbacks={context.flashbacks} />

              {/* 5. Widget de Estado Emocional en 1 Click con Realtime + Correo */}
              <EmotionalMoodWidget
                currentUser={context.currentUser}
                partnerUser={context.partnerUser}
              />

              {/* 6. Tarjeta Espaciosa de Check-in Semanal */}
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
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab('checkin')}
                className="cursor-pointer rounded-[28px] bg-white p-5 border border-[#EFE6E2] shadow-[0_8px_28px_-12px_rgba(35,25,23,0.08)] space-y-3 transition-colors hover:border-[#8C4A52]/35"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A52] bg-[#F5EFEA] px-3 py-1 rounded-full">
                    Pregunta Semanal · {context.totalPromptsCount} disponibles
                  </span>
                  <MessageCircleHeart className="w-4 h-4 text-[#8C4A52]" />
                </div>

                <p className="text-sm sm:text-base font-serif font-semibold text-[#231917] leading-relaxed">
                  “{context.currentPrompt.prompt_text}”
                </p>

                <div className="pt-1 flex items-center justify-between text-xs">
                  <span className="text-[#7D6C67]">
                    Respondan y voten el tema siguiente
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#8C4A52] text-white font-semibold shadow-xs">
                    <span>Conectar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>

              {/* 7. Feed Inicial de Línea del Tiempo */}
              <TimelineMemoriesModule
                relationshipId={context.relationship.id}
                currentUserId={context.currentUser.id}
                currentUserName={myName}
                initialMemories={context.memories}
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
          className="pointer-events-auto max-w-md mx-auto p-1.5 rounded-[28px] bg-white/88 backdrop-blur-xl border border-[#E5D8D2]/90 shadow-[0_18px_45px_-8px_rgba(58,28,33,0.24)] ring-1 ring-white/80 grid grid-cols-6 gap-1"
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
                    : 'text-[#74635E] hover:text-[#231917]'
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
                      isAdvent ? 'bg-[#2B4C3E]' : 'bg-[#8C4A52]'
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
