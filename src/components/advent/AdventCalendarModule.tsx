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
  Palette,
  Package,
  DoorOpen,
} from 'lucide-react';
import {
  ADVENT_THEME_PALETTES,
  evaluateAdventDoorLock,
  resolveAdventTheme,
  resolveCapsuleShape,
  type SingleCapsuleShape,
} from '@/lib/advent-utils';
import {
  openAdventDaySurpriseAction,
  saveAdventDaySurpriseAction,
  updateAdventThemeAction,
} from '@/app/actions/couple-actions';
import { NoelliSurpriseEditorSheet } from './NoelliSurpriseEditorSheet';
import { AdventSurpriseRevealModal } from './AdventSurpriseRevealModal';
import type {
  AdventCalendar,
  AdventColorPalette,
  AdventDay,
  AdventDoorStyle,
} from '@/types/database';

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

const PALETTE_SWATCHES: {
  id: AdventColorPalette;
  label: string;
  hex: string;
}[] = [
  { id: 'auto', label: 'Automático', hex: 'linear-gradient(135deg,#2B4C3E,#B83244)' },
  { id: 'green', label: 'Verde', hex: ADVENT_THEME_PALETTES.green.swatchHex },
  { id: 'red', label: 'Rojo', hex: ADVENT_THEME_PALETTES.red.swatchHex },
  { id: 'wine', label: 'Vino', hex: ADVENT_THEME_PALETTES.wine.swatchHex },
  { id: 'blue', label: 'Azul', hex: ADVENT_THEME_PALETTES.blue.swatchHex },
  { id: 'yellow', label: 'Amarillo', hex: ADVENT_THEME_PALETTES.yellow.swatchHex },
];

const DOOR_STYLE_OPTIONS: { id: AdventDoorStyle; label: string }[] = [
  { id: 'mixed', label: 'Mixto Dinámico' },
  { id: 'gifts', label: 'Regalos' },
  { id: 'envelopes', label: 'Cartas' },
  { id: 'boxes', label: 'Cajas' },
  { id: 'doors', label: 'Puertas' },
];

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
  const [showThemePanel, setShowThemePanel] = useState(false);

  const [myCalendar, setMyCalendar] =
    useState<AdventCalendar>(initialMyCalendar);
  const [partnerCalendar, setPartnerCalendar] = useState<AdventCalendar>(
    initialPartnerCalendar
  );

  useEffect(() => {
    if (!isDemoMode) {
      setMyCalendar(initialMyCalendar);
      setPartnerCalendar(initialPartnerCalendar);
    }
  }, [initialMyCalendar, initialPartnerCalendar, isDemoMode]);

  const [editingDay, setEditingDay] = useState<AdventDay | null>(null);

  // Estado de animación teatral de apertura antes de mostrar el modal
  const [openingCeremony, setOpeningCeremony] = useState<{
    day: AdventDay;
    senderName: string;
    shape: SingleCapsuleShape;
  } | null>(null);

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
  }, [isDemoMode]);

  const activeCalendar =
    perspective === 'recipient' ? partnerCalendar : myCalendar;

  const selectedPalette: AdventColorPalette =
    activeCalendar.color_palette || 'auto';
  const selectedDoorStyle: AdventDoorStyle =
    activeCalendar.door_style || 'mixed';
  const theme = resolveAdventTheme(selectedPalette, now);

  const isViewerRestrictedByDate =
    perspective === 'recipient' || simulatePartnerLockInCreator;

  const readyCountMyCal = myCalendar.days.filter((d) => d.is_ready).length;
  const unlockedCountPartnerCal = partnerCalendar.days.filter(
    (d) =>
      !evaluateAdventDoorLock(d.unlock_date, now, false, true)
        .isLockedForRecipient
  ).length;

  const handleUpdateTheme = (
    nextPalette: AdventColorPalette,
    nextStyle: AdventDoorStyle
  ) => {
    // Solo el creador del calendario puede elegir y guardar su diseño
    if (perspective !== 'creator') return;

    const updated: AdventCalendar = {
      ...myCalendar,
      color_palette: nextPalette,
      door_style: nextStyle,
    };
    setMyCalendar(updated);
    startTransition(async () => {
      await updateAdventThemeAction({
        calendarId: updated.id,
        colorPalette: nextPalette,
        doorStyle: nextStyle,
      });
    });
  };

  const handleDoorTap = (day: AdventDay, shape: SingleCapsuleShape) => {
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

    // 3. MODO RECEPTOR: Reproducir animación teatral de apertura según forma (Regalo, Carta, Caja o Puerta)
    const sender = perspective === 'recipient' ? partnerName : myName;
    setOpeningCeremony({ day, senderName: sender, shape });

    setTimeout(() => {
      setOpeningCeremony(null);
      setRevealingDay({ day, senderName: sender });
    }, 900);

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
        // Ignorar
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
            setShowThemePanel(false);
            setLockedAttemptNotice(null);
          }}
          className={`relative py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            perspective === 'recipient' ? 'text-white' : 'text-[#4E5C52]'
          }`}
        >
          {perspective === 'recipient' && (
            <motion.span
              layoutId="advent-perspective-pill"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className={`absolute inset-0 rounded-xl ${theme.primaryBg} shadow-xs`}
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
              className={`absolute inset-0 rounded-xl ${theme.accentBg} shadow-xs`}
            />
          )}
          <PenLine className="w-3.5 h-3.5 relative z-10 shrink-0" />
          <span className="relative z-10 truncate">
            Crear para {partnerName}
          </span>
        </button>
      </div>

      {/* Tablero Principal Dinámico según Paleta / Temporada */}
      <section
        className={`rounded-[30px] ${theme.boardBg} border ${theme.boardBorder} p-5 transition-colors duration-300 shadow-xs space-y-4`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/75 border ${theme.boardBorder} ${theme.primaryText} text-[10px] font-bold uppercase tracking-wider`}
            >
              <Sparkles className="w-3 h-3" />
              {selectedPalette === 'auto'
                ? `Auto · ${theme.seasonBadge}`
                : `${theme.name} · ${theme.seasonBadge}`}
            </span>
            <h2
              className={`text-xl font-serif font-semibold ${theme.primaryText} mt-1.5`}
            >
              {activeCalendar.title}
            </h2>
            <p className={`text-xs ${theme.mutedText} mt-0.5 leading-relaxed`}>
              {perspective === 'recipient'
                ? `Puedes abrir hasta hoy (${unlockedCountPartnerCal} de 24 desbloqueados). El resto permanece con candado.`
                : `Prepara sus 24 sorpresas y personaliza la paleta de temporada o la forma de cada cápsula.`}
            </p>
          </div>

          {perspective === 'creator' ? (
            <button
              type="button"
              onClick={() => setShowThemePanel((v) => !v)}
              title="Elegir paleta y estilo de puertas para tu pareja"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/85 border ${theme.boardBorder} ${theme.primaryText} text-xs font-semibold shrink-0 shadow-2xs`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Tema</span>
            </button>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-white/75 border ${theme.boardBorder} ${theme.mutedText} text-[10px] font-semibold shrink-0`}
            >
              <Palette className="w-3 h-3" />
              <span>Diseño de {partnerName}</span>
            </span>
          )}
        </div>

        {/* Panel Personalizador de Paleta y Formas (solo visible para el creador) */}
        <AnimatePresence>
          {perspective === 'creator' && showThemePanel && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="p-4 rounded-2xl bg-white/85 border border-black/8 space-y-3.5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E3B] block mb-2">
                    Paleta de color / temporada
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {PALETTE_SWATCHES.map((sw) => {
                      const active = selectedPalette === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() =>
                            handleUpdateTheme(sw.id, selectedDoorStyle)
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                            active
                              ? 'bg-[#231917] text-white border-[#231917] shadow-xs'
                              : 'bg-white text-[#4A3E3B] border-[#DFD8CA]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                            style={{ background: sw.hex }}
                          />
                          <span>{sw.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3E3B] block mb-2">
                    Presentación de los días
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DOOR_STYLE_OPTIONS.map((st) => {
                      const active = selectedDoorStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            handleUpdateTheme(selectedPalette, st.id)
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                            active
                              ? `${theme.primaryBg} text-white border-transparent`
                              : 'bg-white text-[#4A3E3B] border-[#DFD8CA]'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Barra de Estado o Simulador de Candado */}
        {perspective === 'creator' ? (
          <div
            className={`pt-3 border-t ${theme.boardBorder} flex flex-wrap items-center justify-between gap-2`}
          >
            <span className={`text-xs font-semibold ${theme.primaryText}`}>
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
                  ? `${theme.primaryBg} text-white border-transparent`
                  : `bg-white ${theme.primaryText} ${theme.boardBorder}`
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
          <div
            className={`pt-3 border-t ${theme.boardBorder} flex items-center justify-between text-[11px] ${theme.mutedText}`}
          >
            <span className="inline-flex items-center gap-1 font-medium">
              <Lock className="w-3.5 h-3.5" />
              Días futuros bloqueados hasta su medianoche
            </span>
            <span className={`font-semibold ${theme.primaryText}`}>
              {unlockedCountPartnerCal}/24 abiertos
            </span>
          </div>
        )}

        {/* Aviso Dinámico cuando intenta tocar un Día Futuro Bloqueado */}
        <AnimatePresence>
          {lockedAttemptNotice && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              className={`rounded-2xl ${theme.primaryBg} text-white px-4 py-3.5 shadow-md flex items-center justify-between gap-3`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl ${theme.accentBg} text-white flex items-center justify-center shrink-0`}
                >
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">
                    ¡Aún no puedes abrir el Día {lockedAttemptNotice.dayNumber}!
                    🔒
                  </p>
                  <p className="text-[11px] text-white/85">
                    Disponible el {lockedAttemptNotice.formattedDate} ·{' '}
                    <strong>{lockedAttemptNotice.countdownLabel}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedAttemptNotice(null)}
                className="text-[11px] underline text-white/90 shrink-0"
              >
                Cerrar
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Cuadrícula Dinámica de los 24 Días (3 cols móvil, 4 tablet, 6 laptop) */}
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-3.5 pt-1">
          {activeCalendar.days.map((day, idx) => {
            const lockEval = evaluateAdventDoorLock(
              day.unlock_date,
              now,
              !isViewerRestrictedByDate,
              activeCalendar.strict_date_lock
            );

            const isLocked = !lockEval.canViewContent;
            const isShaking = shakenDay === day.day_number;
            const shape = resolveCapsuleShape(day, selectedDoorStyle);
            const isTodayHighlight =
              !isLocked && lockEval.isTodayDoor && perspective === 'recipient';

            const hasAudio = day.attachments.some((a) => a.type === 'audio');
            const hasMusic = day.attachments.some((a) => a.type === 'music');
            const hasPhoto = day.attachments.some((a) => a.type === 'photo');
            const hasVideo = day.attachments.some((a) => a.type === 'video');
            const hasDoc = day.attachments.some((a) => a.type === 'doc');
            const hasLetter = day.attachments.some((a) => a.type === 'letter');

            const shapeBorderRadius =
              shape === 'door'
                ? 'rounded-t-[30px] rounded-b-xl'
                : shape === 'envelope'
                ? 'rounded-xl'
                : 'rounded-2xl';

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
                  duration: 0.28,
                  delay: Math.min(idx * 0.012, 0.22),
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => handleDoorTap(day, shape)}
                className={`relative aspect-square overflow-hidden ${shapeBorderRadius} p-3 flex flex-col justify-between text-left border transition-all ${
                  isLocked
                    ? `${theme.lockedBg} ${theme.lockedBorder} text-[#7A756C]`
                    : isTodayHighlight
                    ? `${theme.accentBg} border-transparent text-white shadow-md ring-2 ring-black/10`
                    : day.is_ready
                    ? `${theme.readyCardBg} ${theme.readyCardBorder} ${theme.primaryText} shadow-2xs hover:shadow-sm`
                    : `bg-white/75 border-dashed ${theme.boardBorder} ${theme.mutedText}`
                }`}
              >
                {/* Ornamentos Sutiles según Forma (Regalo, Sobre, Caja o Puerta) */}
                {shape === 'gift' && (
                  <>
                    <span className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 bg-current opacity-[0.06]" />
                    <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 bg-current opacity-[0.06]" />
                  </>
                )}

                {shape === 'envelope' && (
                  <svg
                    viewBox="0 0 100 42"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-x-0 top-0 h-7 w-full opacity-18 stroke-current fill-none"
                  >
                    <path d="M0,0 L50,34 L100,0" strokeWidth="2.5" />
                  </svg>
                )}

                {shape === 'box' && (
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-current opacity-[0.08] border-b border-current/15" />
                )}

                {shape === 'door' && (
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-current opacity-35" />
                )}

                {/* Esquina superior: Número de Día + Icono */}
                <div className="relative z-10 flex items-start justify-between w-full">
                  <span className="font-serif text-xl font-bold leading-none">
                    {day.day_number}
                  </span>

                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5 opacity-70" />
                  ) : day.opened_at ? (
                    <CheckCircle2 className="w-3.5 h-3.5 opacity-90" />
                  ) : shape === 'gift' ? (
                    <Gift className="w-3.5 h-3.5 opacity-85" />
                  ) : shape === 'envelope' ? (
                    <Mail className="w-3.5 h-3.5 opacity-85" />
                  ) : shape === 'box' ? (
                    <Package className="w-3.5 h-3.5 opacity-85" />
                  ) : (
                    <DoorOpen className="w-3.5 h-3.5 opacity-85" />
                  )}
                </div>

                {/* Pie de cada Cápsula */}
                <div className="relative z-10">
                  {isLocked ? (
                    <>
                      <span className="text-[9px] uppercase tracking-wider font-semibold block opacity-75">
                        Bloqueado
                      </span>
                      <span className="text-[10px] font-medium">
                        {lockEval.formattedUnlockDate}
                      </span>
                    </>
                  ) : perspective === 'creator' &&
                    !simulatePartnerLockInCreator ? (
                    day.is_ready ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1 opacity-85">
                          {hasPhoto && <ImageIcon className="w-2.5 h-2.5" />}
                          {hasVideo && <Video className="w-2.5 h-2.5" />}
                          {hasAudio && <Mic className="w-2.5 h-2.5" />}
                          {hasMusic && <Music className="w-2.5 h-2.5" />}
                          {hasLetter && <Mail className="w-2.5 h-2.5" />}
                          {hasDoc && <FileText className="w-2.5 h-2.5" />}
                        </div>
                        <span className="text-[10px] font-semibold block truncate">
                          Lista ✓
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] opacity-75 block">
                        + Preparar
                      </span>
                    )
                  ) : (
                    <span className="text-[10px] font-semibold block">
                      {isTodayHighlight && !day.opened_at
                        ? '¡Abrir hoy! ✨'
                        : day.opened_at
                        ? 'Abierta'
                        : 'Disponible'}
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Coreografía Animada de Apertura (Regalo, Carta, Caja o Puerta) */}
      <AnimatePresence>
        {openingCeremony && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              const current = openingCeremony;
              setOpeningCeremony(null);
              setRevealingDay({
                day: current.day,
                senderName: current.senderName,
              });
            }}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.6, rotate: -6 }}
              animate={
                openingCeremony.shape === 'door'
                  ? {
                      scale: [0.85, 1.08, 1.15],
                      rotateY: [0, -75, -110],
                    }
                  : openingCeremony.shape === 'envelope'
                  ? {
                      scale: [0.8, 1.1, 1.05],
                      y: [0, -14, -6],
                    }
                  : {
                      scale: [0.8, 1.12, 1.05],
                      rotate: [0, -8, 8, -5, 5, 0],
                    }
              }
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className={`w-36 h-36 rounded-[32px] ${theme.accentBg} text-white shadow-2xl flex flex-col items-center justify-center gap-2 relative`}
            >
              <motion.div
                animate={{ scale: [1, 1.4, 1.8], opacity: [0.9, 0.6, 0] }}
                transition={{ duration: 0.85 }}
                className="absolute inset-0 rounded-[32px] border-2 border-white"
              />
              {openingCeremony.shape === 'envelope' ? (
                <Mail className="w-12 h-12" />
              ) : openingCeremony.shape === 'door' ? (
                <DoorOpen className="w-12 h-12" />
              ) : openingCeremony.shape === 'box' ? (
                <Package className="w-12 h-12" />
              ) : (
                <Gift className="w-12 h-12" />
              )}
              <span className="font-serif text-lg font-semibold">
                Día {openingCeremony.day.day_number}
              </span>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-5 text-sm font-serif text-white flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-amber-200 animate-spin" />
              <span>Abriendo sorpresa de {openingCeremony.senderName}...</span>
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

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
