'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Gift,
  Utensils,
  Flower2,
  Ruler,
  MapPin,
  Heart,
  Coffee,
  Ban,
} from 'lucide-react';
import { generateSmartRecommendations } from '@/lib/utils';
import type { Profile } from '@/types/database';

interface CoupleDossierModuleProps {
  currentUser: Profile;
  partnerUser: Profile | null;
}

export function CoupleDossierModule({
  currentUser,
  partnerUser,
}: CoupleDossierModuleProps) {
  const partner = partnerUser || currentUser;
  const [selectedPerson, setSelectedPerson] = useState<'partner' | 'me'>(
    'partner'
  );

  const activeProfile = selectedPerson === 'partner' ? partner : currentUser;
  const prefs = activeProfile.preferences;
  const smartRecommendations = generateSmartRecommendations(partner);

  return (
    <div className="space-y-4">
      {/* Selector de Perfil (Mi Pareja vs Yo) */}
      <div className="flex items-center justify-between bg-white p-2 rounded-2xl border border-[#EFE6E2]">
        <button
          type="button"
          onClick={() => setSelectedPerson('partner')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all ${
            selectedPerson === 'partner'
              ? 'bg-[#8C4A52] text-white shadow-xs'
              : 'text-[#6E5D59]'
          }`}
        >
          Dossier de {partner.full_name} (iOS)
        </button>
        <button
          type="button"
          onClick={() => setSelectedPerson('me')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all ${
            selectedPerson === 'me'
              ? 'bg-[#8C4A52] text-white shadow-xs'
              : 'text-[#6E5D59]'
          }`}
        >
          Mi Dossier ({currentUser.full_name} · Android)
        </button>
      </div>

      {/* Motor de Recomendaciones de Citas y Regalos */}
      <section className="rounded-3xl bg-gradient-to-br from-[#F7EDE8] to-[#EFE0DA] p-4 border border-[#E2CFC7] space-y-3">
        <div className="flex items-center gap-2 text-[#8C4A52]">
          <Sparkles className="w-4 h-4" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Motor de Recomendaciones para sorprender a {partner.full_name}
          </h3>
        </div>

        <div className="space-y-2.5">
          {smartRecommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl bg-white/95 p-3.5 border border-white shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#8C4A52]/10 text-[#8C4A52]">
                  {rec.tag}
                </span>
                <Gift className="w-3.5 h-3.5 text-[#8C4A52]" />
              </div>
              <p className="text-sm font-serif font-semibold text-[#231917] mt-1">
                {rec.title}
              </p>
              <p className="text-xs text-[#5C4B47] mt-0.5 leading-relaxed">
                {rec.reason}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Ficha Principal del Perfil */}
      <motion.div
        key={activeProfile.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#F5EFEA] pb-3.5">
          <div>
            <h3 className="text-lg font-serif font-semibold text-[#231917]">
              {activeProfile.full_name}
            </h3>
            <p className="text-xs text-[#7D6C67]">
              Cumpleaños: {activeProfile.birthdate || 'Por definir'} · Signo:{' '}
              <strong>{prefs.zodiac_sign}</strong>
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-[#8C4A52] font-semibold block">
              Lenguajes del amor
            </span>
            <p className="text-xs text-[#3D2F2C] font-medium">
              {prefs.love_languages.join(' · ')}
            </p>
          </div>
        </div>

        {/* Tallas y Medidas para Regalos */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C4A52] mb-2">
            <Ruler className="w-4 h-4" />
            <span>Tallas y Medidas Clave</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5]">
              <span className="text-[10px] text-[#7D6C67] block">Prenda</span>
              <strong className="text-xs text-[#231917]">
                {prefs.sizes.shirt}
              </strong>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5]">
              <span className="text-[10px] text-[#7D6C67] block">Pantalón</span>
              <strong className="text-xs text-[#231917]">
                {prefs.sizes.pants}
              </strong>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5]">
              <span className="text-[10px] text-[#7D6C67] block">Calzado</span>
              <strong className="text-xs text-[#231917]">
                {prefs.sizes.shoes}
              </strong>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5]">
              <span className="text-[10px] text-[#7D6C67] block">Anillo</span>
              <strong className="text-xs text-[#231917]">
                {prefs.sizes.ring}
              </strong>
            </div>
          </div>
        </div>

        {/* Favoritos: Comida, Flores, Café/Té */}
        <div className="grid grid-cols-1 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C4A52]">
              <Utensils className="w-3.5 h-3.5" />
              <span>Comidas y antojos favoritos</span>
            </div>
            <p className="text-xs text-[#231917] mt-1">
              {prefs.favorites.foods.join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C4A52]">
                <Flower2 className="w-3.5 h-3.5" />
                <span>Flores favoritas</span>
              </div>
              <p className="text-xs text-[#231917] mt-1">
                {prefs.favorites.flowers.join(', ')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C4A52]">
                <Coffee className="w-3.5 h-3.5" />
                <span>Pedido de café / té</span>
              </div>
              <p className="text-xs text-[#231917] mt-1">
                {prefs.favorites.coffee_or_tea}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F5] border border-[#E9DFDA]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C4A52]">
              <MapPin className="w-3.5 h-3.5" />
              <span>Lugares pendientes por visitar juntos</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {prefs.wishlist_places.map((place) => (
                <span
                  key={place}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#E2D4CE] text-xs text-[#3D2F2C]"
                >
                  {place}
                </span>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
              <Ban className="w-3.5 h-3.5" />
              <span>Cosas que le disgustan (Evitar)</span>
            </div>
            <p className="text-xs text-rose-950 mt-1">
              {prefs.dislikes.join(' · ')}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
