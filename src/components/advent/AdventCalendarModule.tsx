'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Sparkles,
  Gift,
  PenLine,
  CheckCircle2,
  Eye,
  Music,
  Mic,
  FileText,
  Mail,
  Image as ImageIcon,
  Video,
  ShieldAlert,
} from 'lucide-react';
import { evaluateAdventDoorLock } from '@/lib/advent-utils';
import {
  openAdventDaySurpriseAction,
  saveAdventDaySurpriseAction,
} from '@/app/actions/couple-actions';
import { NoelliSurpriseEditorSheet } from './NoelliSurpriseEditorSheet';
import { AdventSurpriseRevealModal } from './AdventSurpriseRevealModal';
import type { AdventCalendar, AdventDay } from '@/types/database';

interface AdventCalendarModuleProps {
  initialMyCalendar: AdventCalendar;
  initialPartnerCalendar: AdventCalendar;
  myName: string;
  partnerName: string;
  initialNowIso: string;
  isDemoMode?: boolean;
}

const STORAGE_KEY_MY_CAL = 'nh_my_advent_calendar_v1';
const STORAGE_KEY_PARTNER_OPENED = 'nh_partner_opened_days_v1';

export function AdventCalendarModule({
  initialMyCalendar,
  initialPartnerCalendar,
  myName,
  partnerName,
  initialNowIso,
  isDemoMode = false,
}: AdventCalendarModuleProps) {
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));
  const [perspective, setPerspective] = useState<'recipient' | 'creator'>(
    'recipient'
  );
  const [simulatePartnerLockInCreator, setSimulatePartnerLockInCreator] =
    useState(false);

  const [myCalendar, setMyCalendar] =
    useState<AdventCalendar>(initialMyCalendar);
  const [partnerCalendar, setPartnerCalendar] = useState<AdventCalendar>(
    initialPartnerCalendar
  );

  const [editingDay, setEditingDay] = useState<AdventDay | null>(null);
  const [revealingDay, setRevealingDay] = useState<{
    day: AdventDay;
    senderName: string;
  } | null>(null);

  const [lockedAttemptNotice, setLockedAttemptNotice] = useState<{
    dayNumber: number;
    countdownLabel: string;
    formattedDate: string;
  } | null>(null);
  const [shakenDay, setShakenDay] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  // Hidratar sorpresas guardadas localmente solo cuando se está en Modo Demo sin Supabase
  useEffect(() => {
    setNow(new Date());
    if (!isDemoMode) return;
    try {
      const savedMy = localStorage.getItem(STORAGE_KEY_MY_CAL);
      if (savedMy) {
        const parsed = JSON.parse(savedMy) as AdventCalendar;
        if (parsed?.days?.length) {
          setMyCalendar(parsed);
        }
      }

      const savedOpened = localStorage.getItem(STORAGE_KEY_PARTNER_OPENED);
      if (savedOpened) {
        const openedMap = JSON.parse(savedOpened) as Record<number, string>;
        setPartnerCalendar((prev) => ({
          ...prev,
          days: prev.days.map((d) =>
            openedMap[d.day_number]
              ? { ...d, opened_at: openedMap[d.day_number] }
              : d
          ),
        }));
      }
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }, []);

  const activeCalendar =
    perspective === 'recipient' ? partnerCalendar : myCalendar;

  // En modo receptor (o si el creador activa "Simular vista bloqueada"), los días futuros están 100% bloqueados
  const isViewerRestrictedByDate =
    perspective === 'recipient' || simulatePartnerLockInCreator;

  const readyCountMyCal = myCalendar.days.filter((d) => d.is_ready).length;
  const unlockedCountPartnerCal = partnerCalendar.days.filter(
    (d) => !evaluateAdventDoorLock(d.unlock_date, now, false, true).isLockedForRecipient
  ).length;

  const handleDoorTap = (day: AdventDay) => {
    const lockEval = evaluateAdventDoorLock(
      day.unlock_date,
      new Date(),
      !isViewerRestrictedByDate,
      activeCalendar.strict_date_lock
    );

    // 1. BLOQUEO ESTRICTO PARA LA OTRA PERSONA EN DÍAS FUTUROS
    if (!lockEval.canViewContent) {
      setShakenDay(day.day_number);
      setTimeout(() => setShakenDay(null), 550);
      setLockedAttemptNotice({
        dayNumber: day.day_number,
        countdownLabel: lockEval.countdownLabel,
        formattedDate: lockEval.formattedUnlockDate,
      });
      return;
    }

    setLockedAttemptNotice(null);

    // 2. MODO CREADOR: Abrir editor estilo Noelli ("Tu sorpresa")
    if (perspective === 'creator' && !simulatePartnerLockInCreator) {
      setEditingDay(day);
      return;
    }

    // 3. MODO RECEPTOR (DÍA DESBLOQUEADO): Revelar sorpresa y registrar apertura
    const sender = perspective === 'recipient' ? partnerName : myName;
    setRevealingDay({ day, senderName: sender });

    if (perspective === 'recipient' && !day.opened_at) {
      const stamp = new Date().toISOString();
      setPartnerCalendar((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.day_number === day.day_number ? { ...d, opened_at: stamp } : d
        ),
      }));

      if (isDemoMode) {
        try {
          const existing = JSON.parse(
            localStorage.getItem(STORAGE_KEY_PARTNER_OPENED) || '{}'
          );
          existing[day.day_number] = stamp;
          localStorage.setItem(
            STORAGE_KEY_PARTNER_OPENED,
            JSON.stringify(existing)
          );
        } catch {
          // Ignorar
        }
      }

      startTransition(async () => {
        await openAdventDaySurpriseAction(day.id);
      });
    }
  };

  const handleSaveEditedDay = (updatedDay: AdventDay) => {
    const nextCalendar: AdventCalendar = {
      ...myCalendar,
      days: myCalendar.days.map((d) =>
        d.day_number === updatedDay.day_number ? updatedDay : d
      ),
    };

    setMyCalendar(nextCalendar);
    setEditingDay(null);

    if (isDemoMode) {
      try {
        localStorage.setItem(STORAGE_KEY_MY_CAL, JSON.stringify(nextCalendar));
      } catch {
        // Ignorar cuota excedida si hay archivos muy grandes en memoria
      }
    }

    startTransition(async () => {
      await saveAdventDaySurpriseAction({
        calendarId: myCalendar.id,
        relationshipId: myCalendar.relationship_id,
        dayNumber: updatedDay.day_number,
        unlockDate: updatedDay.unlock_date,
        title: updatedDay.title || '',
        message: updatedDay.message || '',
        attachments: updatedDay.attachments.map((att) => ({
          calendar_id: myCalendar.id,
          relationship_id: myCalendar.relationship_id,
          type: att.type,
          title: att.title,
          content_text: att.content_text,
          media_url: att.media_url,
          external_url: att.external_url,
          music_provider: att.music_provider,
          file_name: att.file_name,
          file_size_bytes: att.file_size_bytes,
          mime_type: att.mime_type,
          duration_seconds: att.duration_seconds,
          sort_order: att.sort_order,
        })),
      });
    });
  };

  return (
    <div className="space-y-4">
      {/* Selector Principal con Píldora Animada */}
      <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EAE5DA] border border-[#DDD6C7]">
        <button
          type="button"
          onClick={() => {
            setPerspective('recipient');
            setLockedAttemptNotice(null);
          }}
          className={`relative py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            perspective === 'recipient' ? 'text-[#F7F3EA]' : 'text-[#4E5C52]'
          }`}
        >
          {perspective === 'recipient' && (
            <motion.span
              layoutId="advent-perspective-pill"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="absolute inset-0 rounded-xl bg-[#2B4C3E] shadow-xs"
            />
          )}
          <Gift className="w-3.5 h-3.5 relative z-10 shrink-0" />
          <span className="relative z-10 truncate">De {partnerName}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPerspective('creator');
            setSimulatePartnerLockInCreator(false);
            setLockedAttemptNotice(null);
          }}
          className={`relative py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            perspective === 'creator' ? 'text-white' : 'text-[#4E5C52]'
          }`}
        >
          {perspective === 'creator' && (
            <motion.span
              layoutId="advent-perspective-pill"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="absolute inset-0 rounded-xl bg-[#A9383B] shadow-xs"
            />
          )}
          <PenLine className="w-3.5 h-3.5 relative z-10 shrink-0" />
          <span className="relative z-10 truncate">Crear para {partnerName}</span>
        </button>
      </div>

      {/* Tarjeta Hero Estilo Noelli (Crema, Pino Profundo y Carmesí) */}
      <section className="rounded-3xl bg-[#F7F3EA] border border-[#DFD8CA] p-5 shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2B4C3E]/10 text-[#2B4C3E] text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-[#A9383B]" />
              {perspective === 'recipient'
                ? 'Modo Receptor · Candado por Fecha Activo'
                : 'Estudio Noelli · Prepara sus 24 Días'}
            </span>
            <h2 className="text-xl font-serif font-semibold text-[#2B4C3E] mt-1.5">
              {activeCalendar.title}
            </h2>
            <p className="text-xs text-[#616D64] mt-0.5 leading-relaxed">
              {perspective === 'recipient'
                ? `Puedes abrir hasta el día de hoy (${unlockedCountPartnerCal} de 24 desbloqueados). Los demás días están bloqueados con candado hasta su fecha.`
                : `Toca cualquier número (Día 1 al 24) para añadir fotos, vídeos, notas de voz, canciones de Spotify o iMusic, cartas y documentos PDF.`}
            </p>
          </div>
        </div>

        {/* Barra de Progreso o Simulador de Bloqueo para el Creador */}
        {perspective === 'creator' ? (
          <div className="pt-2 border-t border-[#E6DFD2] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2B4C3E]">
              Sorpresas listas: <strong>{readyCountMyCal} / 24 días</strong>
            </span>

            <button
              type="button"
              onClick={() => {
                setSimulatePartnerLockInCreator((v) => !v);
                setLockedAttemptNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${
                simulatePartnerLockInCreator
                  ? 'bg-[#2B4C3E] text-[#F7F3EA] border-[#2B4C3E]'
                  : 'bg-white text-[#2B4C3E] border-[#D5CEC0]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {simulatePartnerLockInCreator
                  ? `Viendo como ${partnerName} (Bloqueado 🔒)`
                  : `Probar candado de ${partnerName}`}
              </span>
            </button>
          </div>
        ) : (
          <div className="pt-2 border-t border-[#E6DFD2] flex items-center justify-between text-[11px] text-[#5B685E]">
            <span className="inline-flex items-center gap-1 font-medium">
              <Lock className="w-3.5 h-3.5 text-[#A9383B]" />
              Protegido por RLS · Cero spoilers antes de medianoche
            </span>
            <span className="font-semibold text-[#2B4C3E]">
              {unlockedCountPartnerCal}/24 abiertos
            </span>
          </div>
        )}
      </section>

      {/* Aviso Dinámico cuando la Pareja intenta tocar un Día Futuro Bloqueado */}
      <AnimatePresence>
        {lockedAttemptNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-2xl bg-[#2B4C3E] text-[#F7F3EA] px-4 py-3.5 shadow-md flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#A9383B] text-white flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold">
                  ¡Aún no puedes espiar el Día {lockedAttemptNotice.dayNumber}! 🔒
                </p>
                <p className="text-[11px] text-[#D7E2DA]">
                  Bloqueado hasta el {lockedAttemptNotice.formattedDate} ·{' '}
                  <strong>{lockedAttemptNotice.countdownLabel}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLockedAttemptNotice(null)}
              className="text-[11px] underline text-rose-200 shrink-0"
            >
              Entendido
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cuadrícula Responsiva de las 24 Puertas (3x8 en móvil compacto, 4x6 en pantallas amplias) */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {activeCalendar.days.map((day, idx) => {
          const lockEval = evaluateAdventDoorLock(
            day.unlock_date,
            now,
            !isViewerRestrictedByDate,
            activeCalendar.strict_date_lock
          );

          const isLocked = !lockEval.canViewContent;
          const isShaking = shakenDay === day.day_number;
          const hasAudio = day.attachments.some((a) => a.type === 'audio');
          const hasMusic = day.attachments.some((a) => a.type === 'music');
          const hasPhoto = day.attachments.some((a) => a.type === 'photo');
          const hasVideo = day.attachments.some((a) => a.type === 'video');
          const hasDoc = day.attachments.some((a) => a.type === 'doc');
          const hasLetter = day.attachments.some((a) => a.type === 'letter');

          return (
            <motion.button
              key={day.id}
              type="button"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={
                isShaking
                  ? { opacity: 1, scale: 1, x: [0, -6, 6, -5, 5, 0] }
                  : { opacity: 1, scale: 1, x: 0 }
              }
              transition={{
                duration: 0.3,
                delay: Math.min(idx * 0.015, 0.25),
              }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleDoorTap(day)}
              className={`relative aspect-square rounded-2xl p-3 flex flex-col justify-between text-left border transition-colors ${
                isLocked
                  ? 'bg-[#ECE8DE]/90 border-[#DDD6C7] text-[#7D857D]'
                  : lockEval.isTodayDoor && perspective === 'recipient'
                  ? 'bg-[#A9383B] border-[#A9383B] text-[#F7F3EA] shadow-md shadow-[#A9383B]/25 ring-2 ring-[#A9383B]/30'
                  : day.is_ready
                  ? 'bg-[#F7F3EA] border-[#C5D1C4] text-[#2B4C3E] shadow-2xs hover:border-[#2B4C3E]'
                  : 'bg-white/80 border-dashed border-[#DDD6C7] text-[#6B7065] hover:border-[#A9383B]'
              }`}
            >
              {/* Esquina superior: Número de Día + Icono de Estado */}
              <div className="flex items-start justify-between w-full">
                <span className="font-serif text-xl font-bold leading-none">
                  {day.day_number}
                </span>

                {isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#9A8F80]" />
                ) : day.opened_at ? (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      lockEval.isTodayDoor && perspective === 'recipient'
                        ? 'text-rose-100'
                        : 'text-[#2B4C3E]'
                    }`}
                  />
                ) : day.is_ready ? (
                  <Sparkles
                    className={`w-3.5 h-3.5 ${
                      lockEval.isTodayDoor && perspective === 'recipient'
                        ? 'text-amber-200 animate-pulse'
                        : 'text-[#A9383B]'
                    }`}
                  />
                ) : null}
              </div>

              {/* Pie de cada Puerta: Fecha de bloqueo o mini-iconos de contenido (solo si NO está bloqueado) */}
              {isLocked ? (
                <div>
                  <span className="text-[9px] uppercase tracking-wider font-semibold block text-[#8D8679]">
                    Bloqueado
                  </span>
                  <span className="text-[10px] font-medium text-[#6B7065]">
                    {lockEval.formattedUnlockDate}
                  </span>
                </div>
              ) : perspective === 'creator' && !simulatePartnerLockInCreator ? (
                <div className="space-y-1">
                  {day.is_ready ? (
                    <>
                      <div className="flex items-center gap-1 text-[#2B4C3E]">
                        {hasPhoto && <ImageIcon className="w-2.5 h-2.5" />}
                        {hasVideo && <Video className="w-2.5 h-2.5" />}
                        {hasAudio && <Mic className="w-2.5 h-2.5" />}
                        {hasMusic && <Music className="w-2.5 h-2.5" />}
                        {hasLetter && <Mail className="w-2.5 h-2.5" />}
                        {hasDoc && <FileText className="w-2.5 h-2.5" />}
                      </div>
                      <span className="text-[10px] font-semibold text-[#2B4C3E] block truncate">
                        Lista ✓
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] text-[#8E897E] block">
                      + Añadir
                    </span>
                  )}
                </div>
              ) : (
                <div>
                  <span
                    className={`text-[10px] font-semibold block ${
                      lockEval.isTodayDoor
                        ? 'text-rose-100'
                        : day.opened_at
                        ? 'text-[#5A6B60]'
                        : 'text-[#A9383B]'
                    }`}
                  >
                    {lockEval.isTodayDoor && !day.opened_at
                      ? '¡Abrir hoy!'
                      : day.opened_at
                      ? 'Abierta'
                      : 'Disponible'}
                  </span>
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Sheet Editor Estilo Noelli ("Tu sorpresa") */}
      <AnimatePresence>
        {editingDay && (
          <NoelliSurpriseEditorSheet
            day={editingDay}
            partnerName={partnerName}
            myName={myName}
            onSave={handleSaveEditedDay}
            onClose={() => setEditingDay(null)}
          />
        )}
      </AnimatePresence>

      {/* Modal para Revelar un Día Desbloqueado */}
      <AnimatePresence>
        {revealingDay && (
          <AdventSurpriseRevealModal
            day={revealingDay.day}
            senderName={revealingDay.senderName}
            onClose={() => setRevealingDay(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
