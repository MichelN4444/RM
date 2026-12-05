'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  CalendarHeart,
  Sparkles,
  BookHeart,
  MessageCircleHeart,
  KeyRound,
  ShieldCheck,
  Copy,
  Check,
  Gift,
  Lock,
} from 'lucide-react';
import { LiveTimeCounters } from './LiveTimeCounters';
import { FlashbackEngineBanner } from './FlashbackEngineBanner';
import { EmotionalMoodWidget } from './EmotionalMoodWidget';
import { CalendarDatesModule } from './CalendarDatesModule';
import { TimelineMemoriesModule } from './TimelineMemoriesModule';
import { CoupleDossierModule } from './CoupleDossierModule';
import { WeeklyCheckinModule } from './WeeklyCheckinModule';
import { AdventCalendarModule } from '@/components/advent/AdventCalendarModule';
import type { CoupleSpaceContext } from '@/types/database';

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
  const [activeTab, setActiveTab] = useState<ActiveModuleTab>('home');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));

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

  const partnerName = context.partnerUser?.full_name || 'Tu Pareja';
  const myName = context.currentUser.full_name;
  const todayDayNumber = Math.min(24, now.getDate());

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(context.relationship.code_invite);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F5] text-[#231917] pb-28">
      {/* Top App Bar Móvil-First */}
      <header className="sticky top-0 z-30 bg-[#FAF7F5]/90 backdrop-blur-md border-b border-[#EFE6E2]">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#8C4A52] text-[#FAF7F5] flex items-center justify-center shadow-xs">
              <Heart className="w-4 h-4 fill-current" />
            </div>
            <div>
              <h1 className="text-base font-serif font-semibold leading-tight text-[#231917]">
                {context.relationship.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-[#7D6C67]">
                <ShieldCheck className="w-3 h-3 text-[#8C4A52]" />
                <span>
                  Tenant ID: {context.relationship.id.slice(0, 8)} · RLS Activo
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Copiar código de invitación de pareja"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#E6DAD5] text-xs font-mono font-semibold text-[#8C4A52] shadow-2xs"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{context.relationship.code_invite}</span>
                  <Copy className="w-3 h-3 text-[#9A8883]" />
                </>
              )}
            </button>

            <Link
              href="/onboarding"
              className="px-2.5 py-1.5 rounded-xl bg-[#F2EAE6] text-[#5C4B47] text-xs font-medium hover:bg-[#E8DCD6]"
            >
              Vínculo
            </Link>
          </div>
        </div>
      </header>

      {/* Contenedor Principal Mobile-First */}
      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        {!context.isConfigured && (
          <div className="rounded-2xl bg-[#F5EFEA] border border-[#E2D4CE] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#5C4B47]">
            <span>
              Vista interactiva activa · Conecta{' '}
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

        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="tab-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* 1. Contadores de Tiempo en Vivo + Próximo Hito */}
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

              {/* 2. Acceso Destacado al Calendario de Adviento Estilo Noelli */}
              <div
                onClick={() => setActiveTab('advent')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab('advent')}
                className="cursor-pointer rounded-3xl bg-[#F7F3EA] border border-[#DDD5C6] p-4 shadow-xs flex items-center justify-between gap-3 hover:border-[#2B4C3E]/50 transition-all"
              >
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2B4C3E] text-[#F7F3EA] text-[10px] font-bold uppercase tracking-wider">
                    <Gift className="w-3 h-3 text-rose-200" />
                    <span>Calendario de Adviento</span>
                  </div>
                  <p
                    suppressHydrationWarning
                    className="text-sm font-serif font-semibold text-[#2B4C3E] pt-0.5"
                  >
                    Sorpresa del Día {todayDayNumber} lista para abrir
                  </p>
                  <p className="text-[11px] text-[#5F6B62] flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#A9383B]" />
                    <span>
                      Fotos, audios, videos, cartas, PDF y Spotify/iMusic · Días futuros bloqueados
                    </span>
                  </p>
                </div>

                <span className="px-3.5 py-2.5 rounded-2xl bg-[#A9383B] text-white text-xs font-semibold shrink-0 shadow-xs">
                  Ver días
                </span>
              </div>

              {/* 3. Motor "Un Día Como Hoy" (Flashback Engine) */}
              <FlashbackEngineBanner flashbacks={context.flashbacks} />

              {/* 4. Widget de Estado Emocional en 1 Click */}
              <EmotionalMoodWidget
                currentUser={context.currentUser}
                partnerUser={context.partnerUser}
              />

              {/* 5. Acceso Rápido al Check-in Semanal */}
              <div
                onClick={() => setActiveTab('checkin')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab('checkin')}
                className="cursor-pointer rounded-3xl bg-white p-4 border border-[#EFE6E2] shadow-xs flex items-center justify-between gap-3 hover:border-[#8C4A52]/40 transition-all"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A52] bg-[#F5EFEA] px-2.5 py-0.5 rounded-full">
                    Pregunta Semanal para Conectar
                  </span>
                  <p className="text-xs font-serif font-semibold text-[#231917] line-clamp-2 pt-0.5">
                    “{context.currentPrompt.prompt_text}”
                  </p>
                </div>
                <span className="px-3 py-2 rounded-xl bg-[#8C4A52] text-white text-xs font-semibold shrink-0">
                  Responder
                </span>
              </div>

              {/* 6. Feed Inicial de Línea del Tiempo */}
              <TimelineMemoriesModule
                initialMemories={context.memories}
                compactFeedMode
                onViewAll={() => setActiveTab('memories')}
              />
            </motion.div>
          )}

          {activeTab === 'advent' && (
            <motion.div
              key="tab-advent"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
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
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <CalendarDatesModule
                relationshipId={context.relationship.id}
                initialDatesMet={context.datesMet}
                initialNowIso={initialNowIso}
              />
            </motion.div>
          )}

          {activeTab === 'memories' && (
            <motion.div
              key="tab-memories"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <TimelineMemoriesModule initialMemories={context.memories} />
            </motion.div>
          )}

          {activeTab === 'dossier' && (
            <motion.div
              key="tab-dossier"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <CoupleDossierModule
                currentUser={context.currentUser}
                partnerUser={context.partnerUser}
              />
            </motion.div>
          )}

          {activeTab === 'checkin' && (
            <motion.div
              key="tab-checkin"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <WeeklyCheckinModule
                relationshipId={context.relationship.id}
                currentPrompt={context.currentPrompt}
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

      {/* Barra de Navegación Inferior Táctil (PWA Standalone Dock con Adviento) */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFE6E2] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-md mx-auto px-2 py-2 grid grid-cols-6 gap-0.5">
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
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
                  isActive
                    ? isAdvent
                      ? 'text-[#2B4C3E] font-semibold bg-[#2B4C3E]/10'
                      : 'text-[#8C4A52] font-semibold bg-[#8C4A52]/8'
                    : 'text-[#7D6C67] hover:text-[#3D2F2C]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    isActive
                      ? isAdvent
                        ? 'text-[#A9383B] stroke-[2.4]'
                        : 'text-[#8C4A52] stroke-[2.4]'
                      : ''
                  }`}
                />
                <span className="text-[10px] leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
