'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Heart,
  CloudSun,
  Sparkles,
  Moon,
  HandHeart,
  Check,
  BellRing,
  SmilePlus,
  X,
  Send,
} from 'lucide-react';
import { updateEmotionalMoodAction } from '@/app/actions/couple-actions';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatDisplayName, getFirstName } from '@/lib/utils';
import type {
  CustomMoodState,
  EmotionalMood,
  Profile,
  SavedCustomMood,
} from '@/types/database';

const QUICK_CUSTOM_EMOJIS = [
  '🥰',
  '🥺',
  '🥹',
  '😌',
  '😤',
  '🤒',
  '🎉',
  '☕',
  '🌧️',
  '🔥',
  '😴',
  '🤍',
];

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
  const [myCustomMood, setMyCustomMood] = useState<CustomMoodState | null>(
    currentUser.preferences?.custom_mood || null
  );
  const [savedCustomMoods, setSavedCustomMoods] = useState<SavedCustomMood[]>(
    currentUser.preferences?.saved_custom_moods || []
  );
  const [myNote, setMyNote] = useState<string>(currentUser.mood_note || '');
  const [livePartnerMood, setLivePartnerMood] = useState<EmotionalMood>(
    partnerUser?.current_mood || 'peaceful'
  );
  const [livePartnerCustomMood, setLivePartnerCustomMood] =
    useState<CustomMoodState | null>(
      partnerUser?.preferences?.custom_mood || null
    );
  const [livePartnerNote, setLivePartnerNote] = useState<string | null>(
    partnerUser?.mood_note || null
  );
  const [liveRealtimeBanner, setLiveRealtimeBanner] = useState<string | null>(
    null
  );

  // Compositor de estado emocional personalizado
  const [showCustomComposer, setShowCustomComposer] = useState(false);
  const [customEmoji, setCustomEmoji] = useState('🥰');
  const [customLabel, setCustomLabel] = useState('');

  const [justUpdated, setJustUpdated] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Sincronizar con props frescas cuando router.refresh() trae cambios del servidor
  useEffect(() => {
    setSelectedMood(currentUser.current_mood || 'loved');
    setMyCustomMood(currentUser.preferences?.custom_mood || null);
    setSavedCustomMoods(currentUser.preferences?.saved_custom_moods || []);
    setMyNote(currentUser.mood_note || '');
  }, [
    currentUser.current_mood,
    currentUser.mood_note,
    currentUser.preferences?.custom_mood,
    currentUser.preferences?.saved_custom_moods,
  ]);

  useEffect(() => {
    if (partnerUser?.current_mood) {
      setLivePartnerMood(partnerUser.current_mood);
    }
    setLivePartnerCustomMood(partnerUser?.preferences?.custom_mood || null);
    setLivePartnerNote(partnerUser?.mood_note || null);
  }, [
    partnerUser?.current_mood,
    partnerUser?.mood_note,
    partnerUser?.preferences?.custom_mood,
  ]);

  const partnerDisplayName = partnerUser
    ? formatDisplayName(partnerUser.full_name)
    : 'Tu Pareja';

  // Suscripción en tiempo real a cambios de humor de la pareja (Supabase Realtime)
  useEffect(() => {
    if (!partnerUser?.id || !isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`partner-mood-${partnerUser.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${partnerUser.id}`,
        },
        (payload) => {
          const updated = payload.new as Partial<Profile>;
          const updatedCustom = updated.preferences?.custom_mood || null;
          if (updated.current_mood || updatedCustom) {
            if (updated.current_mood) setLivePartnerMood(updated.current_mood);
            setLivePartnerCustomMood(updatedCustom);
            setLivePartnerNote(updated.mood_note ?? null);
            const moodLabel = updatedCustom
              ? `${updatedCustom.emoji} ${updatedCustom.label}`
              : MOOD_OPTIONS.find((m) => m.id === updated.current_mood)?.label ||
                updated.current_mood ||
                'Nuevo estado';
            const alertText = `${partnerDisplayName} actualizó su estado: ${moodLabel}`;
            setLiveRealtimeBanner(alertText);
            setTimeout(() => setLiveRealtimeBanner(null), 6000);

            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              Notification.permission === 'granted'
            ) {
              new Notification('Nuestra Historia 💌', {
                body: updated.mood_note
                  ? `${alertText} — “${updated.mood_note}”`
                  : alertText,
                icon: '/icons/icon.svg',
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [partnerUser?.id, partnerDisplayName]);

  const myMoodObj =
    MOOD_OPTIONS.find((m) => m.id === selectedMood) || MOOD_OPTIONS[1];
  const partnerMoodObj =
    MOOD_OPTIONS.find((m) => m.id === livePartnerMood) || MOOD_OPTIONS[2];

  const triggerSaveMood = (
    mood: EmotionalMood,
    noteToSave: string,
    customOverride: CustomMoodState | null = null,
    nextSavedList?: SavedCustomMood[]
  ) => {
    setSelectedMood(mood);
    setMyCustomMood(customOverride);
    if (nextSavedList) setSavedCustomMoods(nextSavedList);
    setJustUpdated(true);
    setTimeout(() => setJustUpdated(false), 2400);

    // Solicitar permiso de notificación del navegador de forma amable al interactuar
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }

    startTransition(async () => {
      await updateEmotionalMoodAction(
        mood,
        noteToSave,
        customOverride,
        nextSavedList
      );
    });
  };

  const handlePublishCustomMood = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = customLabel.trim();
    if (!cleanText) return;
    const cleanEmoji = customEmoji.trim() || '✨';

    const newCustom: CustomMoodState = {
      emoji: cleanEmoji,
      label: cleanText,
    };

    const alreadyExists = savedCustomMoods.some(
      (m) =>
        m.label.toLowerCase() === cleanText.toLowerCase() &&
        m.emoji === cleanEmoji
    );
    const nextSaved = alreadyExists
      ? savedCustomMoods
      : [
          {
            id: `cm-${Date.now()}`,
            emoji: cleanEmoji,
            label: cleanText,
          },
          ...savedCustomMoods,
        ].slice(0, 6);

    setCustomLabel('');
    setShowCustomComposer(false);
    triggerSaveMood(selectedMood, myNote, newCustom, nextSaved);
  };

  const handleRemoveSavedCustomMood = (id: string) => {
    const nextSaved = savedCustomMoods.filter((m) => m.id !== id);
    setSavedCustomMoods(nextSaved);
    startTransition(async () => {
      await updateEmotionalMoodAction(
        selectedMood,
        myNote,
        myCustomMood,
        nextSaved
      );
    });
  };

  const MyIcon = myMoodObj.icon;
  const PartnerIcon = partnerMoodObj.icon;
  const myFirstName = getFirstName(currentUser.full_name);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.14, type: 'spring', stiffness: 280, damping: 26 }}
      className="rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-[0_8px_28px_-12px_rgba(35,25,23,0.08)] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-serif font-semibold text-nh-ink">
            Sintonía Emocional de Hoy
          </h2>
          <p className="text-xs text-nh-muted mt-0.5 leading-relaxed">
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
              Notificado
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Aviso en Tiempo Real cuando la pareja cambia de estado */}
      <AnimatePresence>
        {liveRealtimeBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 rounded-2xl bg-nh-primary text-white text-xs font-medium flex items-center gap-2 shadow-xs"
          >
            <BellRing className="w-4 h-4 text-nh-hero-tint shrink-0 animate-bounce" />
            <span>{liveRealtimeBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Estado actual de ambos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-nh-primary text-white flex items-center justify-center shrink-0 shadow-xs">
            {myCustomMood ? (
              <span className="text-lg leading-none">{myCustomMood.emoji}</span>
            ) : (
              <MyIcon className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-nh-primary shrink-0">
                Tú · {myFirstName}
              </span>
              <span className="text-xs font-bold text-nh-ink truncate">
                {myCustomMood ? myCustomMood.label : myMoodObj.label}
              </span>
            </div>
            <p className="text-xs text-nh-muted-dark mt-0.5 truncate">
              {myNote.trim() ||
                (myCustomMood ? 'Estado personalizado' : myMoodObj.shortDesc)}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-nh-accent-soft/35 text-nh-primary flex items-center justify-center shrink-0">
            {partnerUser && livePartnerCustomMood ? (
              <span className="text-lg leading-none">
                {livePartnerCustomMood.emoji}
              </span>
            ) : (
              <PartnerIcon className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-nh-muted shrink-0">
                {partnerDisplayName}
              </span>
              <span className="text-xs font-bold text-nh-ink truncate">
                {partnerUser
                  ? livePartnerCustomMood
                    ? livePartnerCustomMood.label
                    : partnerMoodObj.label
                  : 'Pendiente'}
              </span>
            </div>
            <p className="text-xs text-nh-muted-dark mt-0.5 truncate">
              {partnerUser
                ? livePartnerNote ||
                  (livePartnerCustomMood
                    ? 'Estado personalizado'
                    : partnerMoodObj.shortDesc)
                : 'Esperando vínculo de pareja'}
            </p>
          </div>
        </div>
      </div>

      {/* Nota rápida opcional para acompañar el estado emocional */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={myNote}
          onChange={(e) => setMyNote(e.target.value)}
          placeholder="Nota opcional (ej. Salí tarde hoy, ¿nos vemos en la noche?)"
          className="flex-1 px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
        />
        {myNote.trim() !== (currentUser.mood_note || '') && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => triggerSaveMood(selectedMood, myNote, myCustomMood)}
            className="px-3.5 py-2.5 rounded-2xl bg-nh-primary text-white text-xs font-semibold shrink-0"
          >
            Enviar
          </button>
        )}
      </div>

      {/* Selector 1-Click */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {MOOD_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = !myCustomMood && selectedMood === option.id;
          return (
            <motion.button
              key={option.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              disabled={isPending}
              onClick={() => triggerSaveMood(option.id, myNote, null)}
              className={`relative p-3.5 rounded-2xl border text-left transition-colors overflow-hidden flex flex-col justify-between min-h-[86px] ${
                isSelected
                  ? 'text-white border-nh-primary shadow-md shadow-nh-primary/20'
                  : 'bg-nh-bg text-nh-ink border-nh-border-strong hover:border-nh-primary/40'
              }`}
            >
              {isSelected && (
                <motion.div
                  layoutId="active-mood-card-bg"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="absolute inset-0 bg-nh-primary"
                />
              )}

              <div className="relative z-10 flex items-center justify-between w-full">
                <Icon
                  className={`w-4 h-4 ${
                    isSelected ? 'text-nh-hero-tint' : 'text-nh-primary'
                  }`}
                />
                {isSelected && (
                  <span className="w-2 h-2 rounded-full bg-nh-hero-tint" />
                )}
              </div>

              <div className="relative z-10 mt-2.5">
                <p className="text-xs sm:text-sm font-semibold leading-tight">
                  {option.label}
                </p>
                <p
                  className={`text-[11px] mt-0.5 leading-snug ${
                    isSelected ? 'text-nh-hero-tint/90' : 'text-nh-muted'
                  }`}
                >
                  {option.shortDesc}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Estados Personalizados Guardados + Botón Crear Personalizado */}
      <div className="pt-1 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {savedCustomMoods.map((cm) => {
            const active =
              myCustomMood?.label === cm.label &&
              myCustomMood?.emoji === cm.emoji;
            return (
              <div
                key={cm.id}
                className={`inline-flex items-center rounded-full border text-xs font-medium transition-all overflow-hidden ${
                  active
                    ? 'bg-nh-primary text-white border-nh-primary shadow-xs'
                    : 'bg-nh-bg text-nh-ink border-nh-border-strong hover:border-nh-primary/40'
                }`}
              >
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    triggerSaveMood(selectedMood, myNote, {
                      emoji: cm.emoji,
                      label: cm.label,
                    })
                  }
                  className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5"
                >
                  <span>{cm.emoji}</span>
                  <span>{cm.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveSavedCustomMood(cm.id)}
                  aria-label={`Quitar ${cm.label}`}
                  className={`pr-2 pl-0.5 py-1.5 opacity-70 hover:opacity-100 ${
                    active ? 'text-white' : 'text-nh-muted'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setShowCustomComposer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-dashed transition-colors ${
              showCustomComposer
                ? 'bg-nh-surface text-nh-primary border-nh-primary'
                : 'bg-white text-nh-primary border-nh-border-strong hover:bg-nh-surface'
            }`}
          >
            <SmilePlus className="w-3.5 h-3.5" />
            <span>
              {showCustomComposer ? 'Cerrar' : '+ Personalizado'}
            </span>
          </button>
        </div>

        <AnimatePresence>
          {showCustomComposer && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handlePublishCustomMood}
              className="overflow-hidden"
            >
              <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_CUSTOM_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCustomEmoji(em)}
                      className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition-all border ${
                        customEmoji === em
                          ? 'bg-nh-primary/15 border-nh-primary scale-105'
                          : 'bg-white border-nh-border hover:border-nh-border-strong'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customEmoji}
                    onChange={(e) => setCustomEmoji(e.target.value.slice(0, 4))}
                    aria-label="Emoji personalizado"
                    className="w-11 text-center py-2.5 rounded-xl bg-white border border-nh-border-strong text-base focus:outline-none focus:border-nh-primary shrink-0"
                  />
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Ej. Con antojo de café, Estresado/a, Feliz..."
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-white border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
                  />
                  <button
                    type="submit"
                    disabled={isPending || !customLabel.trim()}
                    className="px-3.5 py-2.5 rounded-xl bg-nh-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Publicar</span>
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
