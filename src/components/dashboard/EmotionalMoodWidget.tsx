'use client';

import React, { useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Heart,
  CloudSun,
  Sparkles,
  Moon,
  HandHeart,
  Check,
} from 'lucide-react';
import { updateEmotionalMoodAction } from '@/app/actions/couple-actions';
import { formatDisplayName, getFirstName } from '@/lib/utils';
import type { EmotionalMood, Profile } from '@/types/database';

interface MoodConfig {
  id: EmotionalMood;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const MOOD_OPTIONS: MoodConfig[] = [
  {
    id: 'radiant',
    label: 'Radiante',
    shortDesc: 'Con mucha energía hoy',
    icon: Sun,
  },
  {
    id: 'loved',
    label: 'Enamorado/a',
    shortDesc: 'Extrañándote bonito',
    icon: Heart,
  },
  {
    id: 'peaceful',
    label: 'En paz',
    shortDesc: 'Tranquilo/a y agradecido/a',
    icon: CloudSun,
  },
  {
    id: 'nostalgic',
    label: 'Nostálgico/a',
    shortDesc: 'Recordando momentos juntos',
    icon: Sparkles,
  },
  {
    id: 'tired',
    label: 'Agotado/a',
    shortDesc: 'Día pesado, necesito calma',
    icon: Moon,
  },
  {
    id: 'need_hugs',
    label: 'Necesito mimos',
    shortDesc: 'Guárdame un abrazo largo',
    icon: HandHeart,
  },
];

interface EmotionalMoodWidgetProps {
  currentUser: Profile;
  partnerUser: Profile | null;
}

export function EmotionalMoodWidget({
  currentUser,
  partnerUser,
}: EmotionalMoodWidgetProps) {
  const [selectedMood, setSelectedMood] = useState<EmotionalMood>(
    currentUser.current_mood || 'loved'
  );
  const [justUpdated, setJustUpdated] = useState(false);
  const [isPending, startTransition] = useTransition();

  const myMoodObj =
    MOOD_OPTIONS.find((m) => m.id === selectedMood) || MOOD_OPTIONS[1];
  const partnerMoodObj =
    MOOD_OPTIONS.find((m) => m.id === partnerUser?.current_mood) ||
    MOOD_OPTIONS[2];

  const handleOneClickMood = (mood: EmotionalMood) => {
    setSelectedMood(mood);
    setJustUpdated(true);
    setTimeout(() => setJustUpdated(false), 2200);

    startTransition(async () => {
      await updateEmotionalMoodAction(mood);
    });
  };

  const MyIcon = myMoodObj.icon;
  const PartnerIcon = partnerMoodObj.icon;
  const myFirstName = getFirstName(currentUser.full_name);
  const partnerDisplayName = partnerUser
    ? formatDisplayName(partnerUser.full_name)
    : 'Tu Pareja';

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.14, type: 'spring', stiffness: 280, damping: 26 }}
      className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-[0_8px_28px_-12px_rgba(35,25,23,0.08)] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-serif font-semibold text-[#231917]">
            Sintonía Emocional de Hoy
          </h2>
          <p className="text-xs text-[#7D6C67] mt-0.5 leading-relaxed">
            Toca un estado en 1 click para avisarle cómo te sientes hoy
          </p>
        </div>

        <AnimatePresence>
          {justUpdated && (
            <motion.span
              initial={{ opacity: 0, scale: 0.85, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200 shrink-0"
            >
              <Check className="w-3 h-3" />
              Enviado
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Estado actual de ambos: 1 columna amplia en móvil pequeño, 2 en pantallas medianas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA] flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#8C4A52] text-white flex items-center justify-center shrink-0 shadow-xs">
            <MyIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8C4A52]">
                Tú · {myFirstName}
              </span>
              <span className="text-xs font-bold text-[#231917]">
                {myMoodObj.label}
              </span>
            </div>
            <p className="text-xs text-[#6E5D59] mt-0.5">
              {myMoodObj.shortDesc}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA] flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#D9A7AE]/35 text-[#8C4A52] flex items-center justify-center shrink-0">
            <PartnerIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[#7D6C67]">
                {partnerDisplayName}
              </span>
              <span className="text-xs font-bold text-[#231917]">
                {partnerUser ? partnerMoodObj.label : 'Pendiente'}
              </span>
            </div>
            <p className="text-xs text-[#6E5D59] mt-0.5">
              {partnerUser
                ? partnerUser.mood_note || partnerMoodObj.shortDesc
                : 'Esperando vínculo de pareja'}
            </p>
          </div>
        </div>
      </div>

      {/* Selector 1-Click: 2 columnas espaciosas en móvil, 3 en pantallas amplias + Fondo animado */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {MOOD_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedMood === option.id;
          return (
            <motion.button
              key={option.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              disabled={isPending}
              onClick={() => handleOneClickMood(option.id)}
              className={`relative p-3.5 rounded-2xl border text-left transition-colors overflow-hidden flex flex-col justify-between min-h-[86px] ${
                isSelected
                  ? 'text-white border-[#8C4A52] shadow-md shadow-[#8C4A52]/20'
                  : 'bg-[#FAF7F5] text-[#3D2F2C] border-[#E6DAD5] hover:border-[#8C4A52]/40'
              }`}
            >
              {isSelected && (
                <motion.div
                  layoutId="active-mood-card-bg"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="absolute inset-0 bg-[#8C4A52]"
                />
              )}

              <div className="relative z-10 flex items-center justify-between w-full">
                <Icon
                  className={`w-4 h-4 ${
                    isSelected ? 'text-rose-100' : 'text-[#8C4A52]'
                  }`}
                />
                {isSelected && (
                  <span className="w-2 h-2 rounded-full bg-rose-200" />
                )}
              </div>

              <div className="relative z-10 mt-2.5">
                <p className="text-xs sm:text-sm font-semibold leading-tight">
                  {option.label}
                </p>
                <p
                  className={`text-[11px] mt-0.5 leading-snug ${
                    isSelected ? 'text-rose-100/90' : 'text-[#7D6C67]'
                  }`}
                >
                  {option.shortDesc}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.section>
  );
}
