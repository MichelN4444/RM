'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Unlock,
  Send,
  Sparkles,
  Heart,
  History,
  CheckCircle2,
  Vote,
  BookOpenCheck,
} from 'lucide-react';
import {
  submitWeeklyCheckinAction,
  voteNextWeekTopicAction,
} from '@/app/actions/couple-actions';
import { formatDisplayName, getFirstName, getISOWeekAndYear } from '@/lib/utils';
import type {
  Profile,
  PromptCategory,
  WeeklyCheckin,
  WeeklyPrompt,
  WeeklyTopicVote,
} from '@/types/database';

const TOPIC_OPTIONS: {
  id: PromptCategory;
  label: string;
  desc: string;
}[] = [
  { id: 'gratitud', label: 'Gratitud', desc: 'Valorar lo bonito del día a día' },
  {
    id: 'comunicacion',
    label: 'Comunicación',
    desc: 'Escucharnos con confianza',
  },
  { id: 'intimidad', label: 'Intimidad', desc: 'Cercanía emocional y afecto' },
  { id: 'recuerdos', label: 'Recuerdos', desc: 'Revivir momentos especiales' },
  { id: 'futuro', label: 'Futuro y Sueños', desc: 'Planes y citas por cumplir' },
  { id: 'crecimiento', label: 'Equipo', desc: 'Crecer y apoyarnos juntos' },
];

interface WeeklyCheckinModuleProps {
  relationshipId: string;
  currentPrompt: WeeklyPrompt;
  totalPromptsCount: number;
  currentWeekWinningCategory: PromptCategory | null;
  initialNextWeekVotes: WeeklyTopicVote[];
  currentUser: Profile;
  partnerUser: Profile | null;
  initialMyCheckin: WeeklyCheckin | null;
  initialPartnerCheckin: WeeklyCheckin | null;
  initialPartnerHasAnswered: boolean;
  pastCheckins: {
    week_number: number;
    year: number;
    prompt: WeeklyPrompt;
    myAnswer: WeeklyCheckin;
    partnerAnswer: WeeklyCheckin;
  }[];
  initialNowIso: string;
}

export function WeeklyCheckinModule({
  relationshipId,
  currentPrompt,
  totalPromptsCount,
  currentWeekWinningCategory,
  initialNextWeekVotes,
  currentUser,
  partnerUser,
  initialMyCheckin,
  initialPartnerCheckin,
  initialPartnerHasAnswered,
  pastCheckins,
  initialNowIso,
}: WeeklyCheckinModuleProps) {
  const baseDate = new Date(initialNowIso);
  const { weekNumber, year } = getISOWeekAndYear(baseDate);
  const { weekNumber: nextWeekNumber, year: nextWeekYear } = getISOWeekAndYear(
    new Date(baseDate.getTime() + 7 * 86400000)
  );

  const [myCheckin, setMyCheckin] = useState<WeeklyCheckin | null>(
    initialMyCheckin
  );
  const [answerText, setAnswerText] = useState('');
  const [moodRating, setMoodRating] = useState<number>(5);
  const [votes, setVotes] = useState<WeeklyTopicVote[]>(initialNextWeekVotes);

  useEffect(() => {
    setMyCheckin(initialMyCheckin);
  }, [initialMyCheckin]);

  useEffect(() => {
    setVotes(initialNextWeekVotes);
  }, [initialNextWeekVotes]);
  const [isPending, startTransition] = useTransition();
  const [isVoting, startVoteTransition] = useTransition();

  const partnerName = partnerUser
    ? formatDisplayName(partnerUser.full_name)
    : 'Tu pareja';
  const partnerShort = partnerUser
    ? getFirstName(partnerUser.full_name)
    : 'Pareja';
  const myDisplayName = formatDisplayName(currentUser.full_name);

  const bothAnswered = Boolean(myCheckin) && initialPartnerHasAnswered;

  const myVote = votes.find((v) => v.user_id === currentUser.id)?.category;
  const partnerVote = votes.find((v) => v.user_id !== currentUser.id)?.category;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerText.trim()) return;

    const newCheckin: WeeklyCheckin = {
      id: `local-chk-${Date.now()}`,
      relationship_id: relationshipId,
      prompt_id: currentPrompt.id,
      user_id: currentUser.id,
      week_number: weekNumber,
      year,
      answer_text: answerText.trim(),
      mood_rating: moodRating,
      answered_at: new Date().toISOString(),
    };

    setMyCheckin(newCheckin);

    startTransition(async () => {
      await submitWeeklyCheckinAction({
        relationshipId,
        promptId: currentPrompt.id,
        weekNumber,
        year,
        answerText: newCheckin.answer_text,
        moodRating,
      });
    });
  };

  const handleCastVote = (category: PromptCategory) => {
    const optimisticVote: WeeklyTopicVote = {
      id: `vote-${currentUser.id}`,
      relationship_id: relationshipId,
      user_id: currentUser.id,
      week_number: nextWeekNumber,
      year: nextWeekYear,
      category,
      voted_at: new Date().toISOString(),
    };

    setVotes((prev) => [
      ...prev.filter((v) => v.user_id !== currentUser.id),
      optimisticVote,
    ]);

    startVoteTransition(async () => {
      await voteNextWeekTopicAction({
        relationshipId,
        weekNumber: nextWeekNumber,
        year: nextWeekYear,
        category,
      });
    });
  };

  return (
    <div className="space-y-5">
      {/* Tarjeta de la Pregunta Semanal Activa */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#8C4A52] to-[#562930] text-[#FAF7F5] p-5 sm:p-6 shadow-md space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100/85">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 font-medium capitalize">
            <Sparkles className="w-3.5 h-3.5" />
            Semana {weekNumber} · {currentPrompt.category}
            {currentWeekWinningCategory ? ' (Elegida por voto)' : ''}
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            {bothAnswered ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                <span>Revelado</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-200" />
                <span>Cofre cerrado</span>
              </>
            )}
          </span>
        </div>

        <h2 className="text-lg sm:text-xl font-serif leading-snug">
          “{currentPrompt.prompt_text}”
        </h2>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-100/80 border-t border-white/12">
          <span>
            La respuesta de {partnerName} se revela cuando ambos contesten
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-rose-100">
            <BookOpenCheck className="w-3.5 h-3.5" />
            Banco activo: {totalPromptsCount} preguntas sin repetir
          </span>
        </div>
      </section>

      {/* Estado de Respuesta de la Pareja (Candado vs Revelado) */}
      <div className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#5C4B47]">
            Respuesta de {partnerName}
          </span>
          {initialPartnerHasAnswered ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Ya respondió esta semana
            </span>
          ) : (
            <span className="text-xs text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
              Pendiente de responder
            </span>
          )}
        </div>

        <AnimatePresence mode="wait">
          {bothAnswered && initialPartnerCheckin ? (
            <motion.div
              key="partner-revealed"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 rounded-2xl bg-[#FAF7F5] border border-[#E5D3CB] space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#8C4A52] font-semibold">
                <span>{partnerName} escribió:</span>
                <span>Ánimo: {initialPartnerCheckin.mood_rating}/5 ♥</span>
              </div>
              <p className="text-sm text-[#231917] leading-relaxed italic">
                “{initialPartnerCheckin.answer_text}”
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="partner-locked"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-5 rounded-2xl bg-[#FAF7F5] border border-dashed border-[#D8C3BC] text-center space-y-2"
            >
              <div className="w-10 h-10 rounded-2xl bg-[#8C4A52]/10 text-[#8C4A52] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#231917]">
                {initialPartnerHasAnswered
                  ? `${partnerName} ya dejó su respuesta lista para ti`
                  : `Esperando también la respuesta de ${partnerName}`}
              </p>
              <p className="text-[11px] text-[#7D6C67] max-w-xs mx-auto leading-relaxed">
                Envía tu respuesta abajo para desbloquear simultáneamente lo que
                escribió {partnerName}.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Formulario o Mi Respuesta Enviada */}
        {myCheckin ? (
          <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/70 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#8C4A52] font-semibold">
              <span>Tu respuesta ({myDisplayName}):</span>
              <span>Ánimo: {myCheckin.mood_rating}/5 ♥</span>
            </div>
            <p className="text-sm text-[#231917] leading-relaxed">
              “{myCheckin.answer_text}”
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-2">
            <div>
              <label className="block text-xs font-semibold text-[#5C4B47] mb-1.5">
                ¿Cómo te sientes en nuestra conexión esta semana? (1 a 5)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => setMoodRating(rating)}
                    className={`py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 transition-all ${
                      moodRating === rating
                        ? 'bg-[#8C4A52] text-white border-[#8C4A52]'
                        : 'bg-[#FAF7F5] text-[#5C4B47] border-[#E6DAD5]'
                    }`}
                  >
                    <span>{rating}</span>
                    <Heart className="w-3 h-3 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C4B47] mb-1.5">
                Tu respuesta sincera para {partnerName}
              </label>
              <textarea
                rows={3}
                required
                placeholder="Escribe desde el corazón... Al enviar se revelará la respuesta de tu pareja."
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs sm:text-sm focus:outline-none focus:border-[#8C4A52]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isPending
                  ? 'Sincronizando...'
                  : 'Enviar mi respuesta y revelar la suya'}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Votación Semanal de Categoría para la Próxima Semana */}
      <section className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C4A52]">
              <Vote className="w-4 h-4" />
              <span>Voten el tema de la Semana {nextWeekNumber}</span>
            </div>
            <p className="text-xs text-[#7D6C67] mt-0.5 leading-relaxed">
              Elijan de qué categoría quieren que sea la próxima pregunta (sin
              repetir anteriores).
            </p>
          </div>
        </div>

        {myVote && partnerVote && myVote === partnerVote && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              ¡Coincidieron ambos en <strong className="capitalize">{myVote}</strong>!
              Ese será el tema de la próxima semana.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {TOPIC_OPTIONS.map((topic) => {
            const isMyPick = myVote === topic.id;
            const isPartnerPick = partnerVote === topic.id;

            return (
              <motion.button
                key={topic.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={isVoting}
                onClick={() => handleCastVote(topic.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 ${
                  isMyPick
                    ? 'bg-[#8C4A52] text-white border-[#8C4A52] shadow-sm'
                    : 'bg-[#FAF7F5] text-[#2F2422] border-[#E6DAD5] hover:border-[#8C4A52]/40'
                }`}
              >
                <div>
                  <p className="text-xs sm:text-sm font-semibold">
                    {topic.label}
                  </p>
                  <p
                    className={`text-[11px] mt-0.5 leading-snug ${
                      isMyPick ? 'text-rose-100/90' : 'text-[#7D6C67]'
                    }`}
                  >
                    {topic.desc}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 pt-1">
                  {isMyPick && (
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-semibold">
                      Tu voto ✓
                    </span>
                  )}
                  {isPartnerPick && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isMyPick
                          ? 'bg-rose-200 text-[#743941]'
                          : 'bg-[#8C4A52]/12 text-[#8C4A52]'
                      }`}
                    >
                      {partnerShort} ♥
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Registro Histórico de Semanas Anteriores */}
      {pastCheckins.length > 0 && (
        <section className="rounded-[28px] bg-white p-5 sm:p-6 border border-[#EFE6E2] shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8C4A52]">
            <History className="w-4 h-4" />
            <span>Archivo Histórico de Conexión Semanal</span>
          </div>

          {pastCheckins.map((item) => (
            <div
              key={`${item.year}-${item.week_number}`}
              className="p-4 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA] space-y-2.5"
            >
              <div className="flex items-center justify-between text-[11px] text-[#7D6C67]">
                <span className="font-semibold text-[#8C4A52]">
                  Semana {item.week_number} · {item.year}
                </span>
                <span className="capitalize">{item.prompt.category}</span>
              </div>
              <p className="text-xs font-serif font-semibold text-[#231917]">
                “{item.prompt.prompt_text}”
              </p>
              <div className="grid grid-cols-1 gap-2 pt-1 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-[#EFE6E2]">
                  <strong className="text-[#8C4A52] block text-[11px]">
                    {myDisplayName}:
                  </strong>
                  <span className="text-[#3D2F22]">
                    {item.myAnswer.answer_text}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#EFE6E2]">
                  <strong className="text-[#8C4A52] block text-[11px]">
                    {partnerName}:
                  </strong>
                  <span className="text-[#3D2F22]">
                    {item.partnerAnswer.answer_text}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
