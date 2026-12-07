'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, MapPin, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { FlashbackItem } from '@/types/database';

interface FlashbackEngineBannerProps {
  flashbacks: FlashbackItem[];
}

export function FlashbackEngineBanner({
  flashbacks,
}: FlashbackEngineBannerProps) {
  const [index, setIndex] = useState(0);

  if (!flashbacks || flashbacks.length === 0) {
    return null;
  }

  const active = flashbacks[index];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % flashbacks.length);
  };

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + flashbacks.length) % flashbacks.length);
  };

  return (
    <section className="rounded-3xl bg-gradient-to-r from-nh-surface via-nh-bg to-nh-surface-2 p-4 border border-nh-border-strong shadow-xs">
      <div className="flex items-center justify-between mb-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
          <History className="w-4 h-4" />
          <span>
            Un Día Como Hoy · Esto estaban haciendo hace {active.years_ago}{' '}
            {active.years_ago === 1 ? 'año' : 'años'}
          </span>
        </div>

        {flashbacks.length > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Recuerdo anterior"
              className="w-6 h-6 rounded-full bg-white/80 hover:bg-white text-nh-muted-dark flex items-center justify-center border border-nh-border-strong"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-nh-muted-dark px-1">
              {index + 1}/{flashbacks.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Siguiente recuerdo"
              className="w-6 h-6 rounded-full bg-white/80 hover:bg-white text-nh-muted-dark flex items-center justify-center border border-nh-border-strong"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={active.item_id}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.22 }}
          className="bg-white/90 backdrop-blur-xs rounded-2xl p-3.5 border border-white flex gap-3.5 items-center"
        >
          {active.media_url ? (
            <img
              src={active.media_url}
              alt={active.title}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-nh-border"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-nh-primary/10 text-nh-primary flex flex-col items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">
                -{active.years_ago}a
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-nh-primary font-medium">
              <span>
                {active.source_type === 'memory'
                  ? 'Memoria guardada'
                  : 'Cita registrada'}
              </span>
              {active.location && (
                <span className="inline-flex items-center gap-0.5 text-nh-muted truncate">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {active.location}
                </span>
              )}
            </div>

            <h3 className="text-sm font-serif font-semibold text-nh-ink truncate mt-0.5">
              {active.title}
            </h3>

            {active.description && (
              <p className="text-xs text-nh-muted-dark line-clamp-2 mt-1 leading-relaxed">
                {active.description}
              </p>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
