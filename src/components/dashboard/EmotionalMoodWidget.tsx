'use client';

import React, { useState, useTransition } from 'react';
import { motion } from 'framer-motion';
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
import type { EmotionalMood, Profile } from '@/types/database';

interface MoodConfig {
  id: EmotionalMood;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeColor: string;
}

export const MOOD_OPTIONS: MoodConfig[] = [
  {
    id: 'radiant',
    label: 'Radiante',
    shortDesc: 'Con mucha energía hoy',
    icon: Sun,
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'loved',
    label: 'Enamorado/a',
    shortDesc: 'Extrañándote bonito',
    icon: Heart,
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    id: 'peaceful',
    label: 'En paz',
    shortDesc: 'Tranquilo/a y agradecido/a',
    icon: CloudSun,
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    id: 'nostalgic',
    label: 'Nostálgico/a',
    shortDesc: 'Recordando momentos juntos',
    icon: Sparkles,
    badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    id: 'tired',
    label: 'Agotado/a',
    shortDesc: 'Día pesado de trabajo',
    icon: Moon,
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  {
    id: 'need_hugs',
    label: 'Necesito mimos',
    shortDesc: 'Guárdame un abrazo largo',
    icon: HandHeart,
    badgeColor: 'bg-pink-50 text-pink-800 border-pink-200',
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
    MOOD_OPTIONS[0];

  const handleOneClickMood = (mood: EmotionalMood) => {
    setSelectedMood(mood);
    setJustUpdated(true);
    setTimeout(() => setJustUpdated(false), 2000);

    startTransition(async () => {
      await updateEmotionalMoodAction(mood);
    });
  };

  const MyIcon = myMoodObj.icon;
  const PartnerIcon = partnerMoodObj.icon;

  return (
    <section className="rounded-3xl bg-white p-4 border border-[#EFE6E2] shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-serif font-semibold text-[#231917]">
             Sintonía Emocional de Hoy
          </h2>
          <p className="text-xs text-[#7D6C67]">
            Toca un estado en 1 click para avisarle a tu pareja cómo te sientes
          </p>
        </div>
        {justUpdated && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200">
            <Check className="w-3 h-3" />
            Sincronizado
          </span>
        )}
      </div>

      {/* Estado actual de ambos (Android + iOS) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#8C4A52] text-white flex items-center justify-center shrink-0">
            <MyIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-[#7D6C67] block">
              Tú ({currentUser.full_name})
            </span>
            <p className="text-xs font-semibold text-[#231917] truncate">
              {myMoodObj.label}
            </p>
            <p className="text-[11px] text-[#6E5D59] truncate">
              {myMoodObj.shortDesc}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D9A7AE]/35 text-[#8C4A52] flex items-center justify-center shrink-0">
            <PartnerIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-[#7D6C67] block">
              {partnerUser ? partnerUser.full_name : 'Tu Pareja'}
            </span>
            <p className="text-xs font-semibold text-[#231917] truncate">
              {partnerUser ? partnerMoodObj.label : 'Esperando vínculo'}
            </p>
            <p className="text-[11px] text-[#6E5D59] truncate">
              {partnerUser?.mood_note || partnerMoodObj.shortDesc}
            </p>
          </div>
        </div>
      </div>

      {/* Selector 1-Click */}
      <div className="grid grid-cols-3 gap-2">
        {MOOD_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedMood === option.id;
          return (
            <motion.button
              key={option.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={isPending}
              onClick={() => handleOneClickMood(option.id)}
              className={`p-2.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#8C4A52] text-white border-[#8C4A52] shadow-sm'
                  : 'bg-[#FAF7F5] text-[#3D2F2C] border-[#E6DAD5] hover:border-[#8C4A52]/40'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <Icon
                  className={`w-4 h-4 ${
                    isSelected ? 'text-rose-100' : 'text-[#8C4A52]'
                  }`}
                />
                {isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-200" />
                )}
              </div>
              <div className="mt-2">
                <p className="text-xs font-semibold leading-tight">
                  {option.label}
                </p>
                <p
                  className={`text-[10px] mt-0.5 line-clamp-1 ${
                    isSelected ? 'text-rose-100/85' : 'text-[#7D6C67]'
                  }`}
                >
                  {option.shortDesc}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
