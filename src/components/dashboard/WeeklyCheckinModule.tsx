'use client';

import React, { useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Unlock,
  Send,
  Sparkles,
  Heart,
  History,
  CheckCircle2,
} from 'lucide-react';
import { submitWeeklyCheckinAction } from '@/app/actions/couple-actions';
import { getISOWeekAndYear } from '@/lib/utils';
import type {
  Profile,
  WeeklyCheckin,
  WeeklyPrompt,
} from '@/types/database';

interface WeeklyCheckinModuleProps {
  relationshipId: string;
  currentPrompt: WeeklyPrompt;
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
  currentUser,
  partnerUser,
  initialMyCheckin,
  initialPartnerCheckin,
  initialPartnerHasAnswered,
  pastCheckins,
  initialNowIso,
}: WeeklyCheckinModuleProps) {
  const { weekNumber, year } = getISOWeekAndYear(new Date(initialNowIso));
  const [myCheckin, setMyCheckin] = useState<WeeklyCheckin | null>(
    initialMyCheckin
  );
  const [answerText, setAnswerText] = useState('');
  const [moodRating, setMoodRating] = useState<number>(5);
  const [isPending, startTransition] = useTransition();

  const partnerName = partnerUser?.full_name || 'Tu pareja';
  const bothAnswered = Boolean(myCheckin) && initialPartnerHasAnswered;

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

  return (
    <div className="space-y-4">
      {/* Tarjeta de la Pregunta Semanal Activa */}
      <section className="rounded-3xl bg-gradient-to-br from-[#8C4A52] to-[#562930] text-[#FAF7F5] p-5 shadow-md space-y-3">
        <div className="flex items-center justify-between text-xs text-rose-100/85">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Semana {weekNumber} · Categoría: {currentPrompt.category}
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

        <h2 className="text-lg font-serif leading-snug">
          “{currentPrompt.prompt_text}”
        </h2>

        <p className="text-xs text-rose-100/80">
          Dinámica de revelación: la respuesta de {partnerName} solo se
          desbloquea cuando ambos hayan enviado su reflexión de esta semana.
        </p>
      </section>

      {/* Estado de Respuesta de la Pareja (Candado vs Revelado) */}
      <div className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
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
              <p className="text-[11px] text-[#7D6C67] max-w-xs mx-auto">
                Envía tu respuesta abajo para desbloquear simultáneamente lo que
                escribió {partnerName} (protegido con política RLS en Supabase).
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Formulario o Mi Respuesta Enviada */}
        {myCheckin ? (
          <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/70 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#8C4A52] font-semibold">
              <span>Tu respuesta ({currentUser.full_name}):</span>
              <span>Ánimo: {myCheckin.mood_rating}/5 ♥</span>
            </div>
            <p className="text-sm text-[#231917] leading-relaxed">
              “{myCheckin.answer_text}”
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 pt-2">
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
                    className={`py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 transition-all ${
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
                className="w-full px-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs focus:outline-none focus:border-[#8C4A52]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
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

      {/* Registro Histórico de Semanas Anteriores */}
      <section className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs space-y-3">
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
                  {currentUser.full_name}:
                </strong>
                <span className="text-[#3D2F2C]">
                  {item.myAnswer.answer_text}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-[#EFE6E2]">
                <strong className="text-[#8C4A52] block text-[11px]">
                  {partnerName}:
                </strong>
                <span className="text-[#3D2F2C]">
                  {item.partnerAnswer.answer_text}
                </span>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
