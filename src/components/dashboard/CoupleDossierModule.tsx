'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Gift,
  Utensils,
  Flower2,
  Ruler,
  MapPin,
  Coffee,
  Ban,
  Pencil,
  X,
  Plus,
  Check,
  Heart,
} from 'lucide-react';
import {
  formatDisplayName,
  generateSmartRecommendations,
  getFirstName,
} from '@/lib/utils';
import { updateProfileDossierAction } from '@/app/actions/couple-actions';
import type { Profile, ProfilePreferences } from '@/types/database';

interface CoupleDossierModuleProps {
  relationshipId: string;
  currentUser: Profile;
  partnerUser: Profile | null;
}

const LOVE_LANGUAGES_CATALOG = [
  'Tiempo de calidad',
  'Palabras de afirmación',
  'Contacto físico',
  'Actos de servicio',
  'Detalles espontáneos',
];

function inferZodiacFromDate(dateYmd: string): string {
  if (!dateYmd || dateYmd.length < 10) return '';
  const [, mStr, dStr] = dateYmd.split('-');
  const m = Number(mStr);
  const d = Number(dStr);
  if (!m || !d) return '';

  if ((m === 3 && d >= 21) || (m === 4 && d <= 19)) return 'Aries';
  if ((m === 4 && d >= 20) || (m === 5 && d <= 20)) return 'Tauro';
  if ((m === 5 && d >= 21) || (m === 6 && d <= 20)) return 'Géminis';
  if ((m === 6 && d >= 21) || (m === 7 && d <= 22)) return 'Cáncer';
  if ((m === 7 && d >= 23) || (m === 8 && d <= 22)) return 'Leo';
  if ((m === 8 && d >= 23) || (m === 9 && d <= 22)) return 'Virgo';
  if ((m === 9 && d >= 23) || (m === 10 && d <= 22)) return 'Libra';
  if ((m === 10 && d >= 23) || (m === 11 && d <= 21)) return 'Escorpio';
  if ((m === 11 && d >= 22) || (m === 12 && d <= 21)) return 'Sagitario';
  if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) return 'Capricornio';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 18)) return 'Acuario';
  return 'Piscis';
}

function normalizePreferences(raw?: Partial<ProfilePreferences>): ProfilePreferences {
  return {
    zodiac_sign: raw?.zodiac_sign || '',
    love_languages: raw?.love_languages || [],
    likes: raw?.likes || [],
    dislikes: raw?.dislikes || [],
    favorites: {
      foods: raw?.favorites?.foods || [],
      flowers: raw?.favorites?.flowers || [],
      colors: raw?.favorites?.colors || [],
      coffee_or_tea: raw?.favorites?.coffee_or_tea || '',
      music_artists: raw?.favorites?.music_artists || [],
      perfume: raw?.favorites?.perfume || '',
    },
    sizes: {
      shirt: raw?.sizes?.shirt || '',
      pants: raw?.sizes?.pants || '',
      shoes: raw?.sizes?.shoes || '',
      ring: raw?.sizes?.ring || '',
    },
    wishlist_places: raw?.wishlist_places || [],
    gift_wishlist: raw?.gift_wishlist || [],
  };
}

interface ChipFieldEditorProps {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
}

function ChipFieldEditor({
  label,
  placeholder,
  items,
  onChange,
}: ChipFieldEditorProps) {
  const [draft, setDraft] = useState('');

  const addDraft = () => {
    const parts = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const unique = Array.from(new Set([...items, ...parts]));
    onChange(unique);
    setDraft('');
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-nh-muted-dark">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addDraft();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
        />
        <button
          type="button"
          onClick={addDraft}
          className="px-3.5 py-2.5 rounded-2xl bg-nh-primary/12 text-nh-primary text-xs font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-nh-primary/20"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Añadir</span>
        </button>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-nh-surface text-nh-ink text-xs border border-nh-border-strong"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                className="text-nh-primary hover:text-rose-800"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function CoupleDossierModule({
  relationshipId,
  currentUser,
  partnerUser,
}: CoupleDossierModuleProps) {
  const [meState, setMeState] = useState<Profile>(currentUser);
  const [partnerState, setPartnerState] = useState<Profile | null>(partnerUser);

  useEffect(() => {
    setMeState(currentUser);
    setPartnerState(partnerUser);
  }, [currentUser, partnerUser]);
  const [selectedPerson, setSelectedPerson] = useState<'partner' | 'me'>(
    partnerUser ? 'partner' : 'me'
  );

  const activeProfile =
    selectedPerson === 'partner' && partnerState ? partnerState : meState;
  const prefs = normalizePreferences(activeProfile.preferences);
  const smartRecommendations = generateSmartRecommendations(
    partnerState || meState
  );

  const partnerFirstName = partnerState
    ? getFirstName(partnerState.full_name)
    : 'Pareja';
  const myFirstName = getFirstName(meState.full_name);

  // Estado del modal de edición del Dossier activo
  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editBirthdate, setEditBirthdate] = useState('');
  const [editPrefs, setEditPrefs] = useState<ProfilePreferences>(() =>
    normalizePreferences(activeProfile.preferences)
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const openDossierEditor = () => {
    setEditFullName(activeProfile.full_name || '');
    setEditBirthdate(activeProfile.birthdate || '');
    setEditPrefs(normalizePreferences(activeProfile.preferences));
    setSaveError(null);
    setIsEditing(true);
  };

  const toggleLoveLanguage = (lang: string) => {
    setEditPrefs((prev) => {
      const exists = prev.love_languages.includes(lang);
      return {
        ...prev,
        love_languages: exists
          ? prev.love_languages.filter((l) => l !== lang)
          : [...prev.love_languages, lang],
      };
    });
  };

  const handleBirthdateChange = (ymd: string) => {
    setEditBirthdate(ymd);
    const inferred = inferZodiacFromDate(ymd);
    if (inferred) {
      setEditPrefs((prev) => ({ ...prev, zodiac_sign: inferred }));
    }
  };

  const handleSaveDossier = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    startTransition(async () => {
      const res = await updateProfileDossierAction({
        targetProfileId: activeProfile.id,
        relationshipId,
        fullName: editFullName,
        birthdate: editBirthdate || null,
        preferences: editPrefs,
      });

      if (!res.ok) {
        setSaveError(res.error || 'No se pudo guardar el Dossier.');
        return;
      }

      const updatedProfile: Profile = res.profile || {
        ...activeProfile,
        full_name: editFullName.trim() || activeProfile.full_name,
        birthdate: editBirthdate || null,
        preferences: editPrefs,
      };

      if (updatedProfile.id === meState.id) {
        setMeState(updatedProfile);
      } else {
        setPartnerState(updatedProfile);
      }

      setIsEditing(false);
    });
  };

  return (
    <>
      <div className="space-y-4">
        {/* Selector de Perfil con Píldora Deslizante */}
        <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-nh-border">
          {(
            [
              ['partner', `Perfil de ${partnerFirstName}`, !partnerState],
              ['me', `Mi Perfil (${myFirstName})`, false],
            ] as const
          ).map(([key, label, disabled]) => {
            const active = selectedPerson === key;
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                onClick={() => setSelectedPerson(key)}
                className={`relative py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors disabled:opacity-45 ${
                  active ? 'text-white' : 'text-nh-muted-dark hover:text-nh-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dossier-person-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-nh-primary shadow-xs"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Contenido Principal del Dossier en 2 columnas en Laptop/Tablet */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Motor de Recomendaciones de Citas y Regalos */}
        {smartRecommendations.length > 0 && (
          <section className="lg:col-span-4 lg:order-2 rounded-[28px] bg-gradient-to-br from-nh-surface to-nh-surface-2 p-5 border border-nh-border-strong space-y-3">
            <div className="flex items-center gap-2 text-nh-primary">
              <Sparkles className="w-4 h-4 shrink-0" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Ideas para sorprender a{' '}
                {formatDisplayName((partnerState || meState).full_name)}
              </h3>
            </div>

            <div className="space-y-2.5">
              {smartRecommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl bg-white/95 p-3.5 border border-white shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-nh-primary/10 text-nh-primary">
                      {rec.tag}
                    </span>
                    <Gift className="w-3.5 h-3.5 text-nh-primary" />
                  </div>
                  <p className="text-sm font-serif font-semibold text-nh-ink mt-1">
                    {rec.title}
                  </p>
                  <p className="text-xs text-nh-muted-dark mt-0.5 leading-relaxed">
                    {rec.reason}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Ficha Principal del Perfil con Botón Editar */}
        <motion.div
          key={activeProfile.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`${
            smartRecommendations.length > 0 ? 'lg:col-span-8 lg:order-1' : 'lg:col-span-12'
          } rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-xs space-y-5`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nh-surface pb-4">
            <div>
              <h3 className="text-lg font-serif font-semibold text-nh-ink">
                {formatDisplayName(activeProfile.full_name)}
              </h3>
              <p className="text-xs text-nh-muted mt-0.5">
                Cumpleaños: {activeProfile.birthdate || 'Por definir'} · Signo:{' '}
                <strong>{prefs.zodiac_sign || 'Por definir'}</strong>
              </p>
              <p className="text-xs text-nh-primary font-medium mt-1">
                {prefs.love_languages.length > 0
                  ? prefs.love_languages.join(' · ')
                  : 'Toca "Editar Dossier" para elegir lenguajes del amor'}
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={openDossierEditor}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-nh-primary text-white text-xs font-semibold shadow-xs shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Dossier</span>
            </motion.button>
          </div>

          {/* Tallas y Medidas para Regalos */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary mb-2.5">
              <Ruler className="w-4 h-4" />
              <span>Tallas y Medidas Clave</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <span className="text-[10px] text-nh-muted block">Prenda</span>
                <strong className="text-xs sm:text-sm text-nh-ink">
                  {prefs.sizes.shirt || '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <span className="text-[10px] text-nh-muted block">
                  Pantalón
                </span>
                <strong className="text-xs sm:text-sm text-nh-ink">
                  {prefs.sizes.pants || '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <span className="text-[10px] text-nh-muted block">Calzado</span>
                <strong className="text-xs sm:text-sm text-nh-ink">
                  {prefs.sizes.shoes || '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <span className="text-[10px] text-nh-muted block">Anillo</span>
                <strong className="text-xs sm:text-sm text-nh-ink">
                  {prefs.sizes.ring || '—'}
                </strong>
              </div>
            </div>
          </div>

          {/* Favoritos: Comida, Flores, Café/Té, Regalos */}
          <div className="grid grid-cols-1 gap-3">
            <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
                <Utensils className="w-3.5 h-3.5" />
                <span>Comidas y antojos favoritos</span>
              </div>
              <p className="text-xs text-nh-ink mt-1 leading-relaxed">
                {prefs.favorites.foods.join(' · ') ||
                  'Aún sin registrar — toca Editar Dossier'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
                  <Flower2 className="w-3.5 h-3.5" />
                  <span>Flores favoritas</span>
                </div>
                <p className="text-xs text-nh-ink mt-1">
                  {prefs.favorites.flowers.join(', ') || 'Por agregar'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
                  <Coffee className="w-3.5 h-3.5" />
                  <span>Pedido de café / té</span>
                </div>
                <p className="text-xs text-nh-ink mt-1">
                  {prefs.favorites.coffee_or_tea || 'Por agregar'}
                </p>
              </div>
            </div>

            {prefs.gift_wishlist.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
                  <Gift className="w-3.5 h-3.5" />
                  <span>Lista de deseos y regalos ideales</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {prefs.gift_wishlist.map((gift) => (
                    <span
                      key={gift}
                      className="px-2.5 py-1 rounded-full bg-white border border-nh-border-strong text-xs text-nh-ink"
                    >
                      {gift}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-nh-bg border border-nh-border-strong">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-nh-primary">
                <MapPin className="w-3.5 h-3.5" />
                <span>Lugares pendientes por visitar juntos</span>
              </div>
              {prefs.wishlist_places.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {prefs.wishlist_places.map((place) => (
                    <span
                      key={place}
                      className="px-2.5 py-1 rounded-full bg-white border border-nh-border-strong text-xs text-nh-ink"
                    >
                      {place}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-nh-muted mt-1">
                  Agreguen cafeterías, ciudades o playas que sueñan conocer
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200/60">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <Ban className="w-3.5 h-3.5" />
                <span>Cosas que le disgustan o alergias (Evitar)</span>
              </div>
              <p className="text-xs text-rose-950 mt-1">
                {prefs.dislikes.join(' · ') || 'Ninguna registrada aún'}
              </p>
            </div>
          </div>
        </motion.div>
        </div>
      </div>

      {/* Modal Completo para Editar el Dossier */}
      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.form
              initial={{ opacity: 0, y: 44 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 44 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onSubmit={handleSaveDossier}
              className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-[32px] sm:rounded-[32px] border border-nh-border shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Encabezado Fijo */}
              <div className="px-5 py-4 border-b border-nh-surface-2 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-base font-serif font-semibold text-nh-ink">
                    Editar Dossier de {formatDisplayName(activeProfile.full_name)}
                  </h3>
                  <p className="text-xs text-nh-muted">
                    Tallas, favoritos, flores, antojos y deseos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-2 rounded-full bg-nh-bg text-nh-muted-dark hover:text-nh-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Cuerpo Desplazable */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                {/* 1. Datos clave */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                      Nombre o apodo
                    </label>
                    <input
                      type="text"
                      required
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                      Fecha de cumpleaños
                    </label>
                    <input
                      type="date"
                      value={editBirthdate}
                      onChange={(e) => handleBirthdateChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                    Signo zodiacal (se calcula solo con tu cumpleaños)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Aries, Libra, Leo..."
                    value={editPrefs.zodiac_sign}
                    onChange={(e) =>
                      setEditPrefs((p) => ({
                        ...p,
                        zodiac_sign: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
                  />
                </div>

                {/* Lenguajes del amor */}
                <div>
                  <label className="block text-xs font-medium text-nh-muted-dark mb-1.5">
                    Lenguajes del amor (toca los que más conecten)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {LOVE_LANGUAGES_CATALOG.map((lang) => {
                      const active = editPrefs.love_languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleLoveLanguage(lang)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                            active
                              ? 'bg-nh-primary text-white border-nh-primary'
                              : 'bg-nh-bg text-nh-muted-dark border-nh-border-strong'
                          }`}
                        >
                          <Heart
                            className={`w-3 h-3 ${active ? 'fill-current' : ''}`}
                          />
                          <span>{lang}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Tallas y Medidas */}
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-nh-primary mb-2">
                    Tallas y Medidas para Sorpresas
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-nh-muted-dark mb-1">
                        Prenda / Blusa
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. S, M"
                        value={editPrefs.sizes.shirt}
                        onChange={(e) =>
                          setEditPrefs((p) => ({
                            ...p,
                            sizes: { ...p.sizes, shirt: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-nh-bg border border-nh-border-strong text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-nh-muted-dark mb-1">
                        Pantalón
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 26, 32"
                        value={editPrefs.sizes.pants}
                        onChange={(e) =>
                          setEditPrefs((p) => ({
                            ...p,
                            sizes: { ...p.sizes, pants: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-nh-bg border border-nh-border-strong text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-nh-muted-dark mb-1">
                        Calzado
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 24 MX"
                        value={editPrefs.sizes.shoes}
                        onChange={(e) =>
                          setEditPrefs((p) => ({
                            ...p,
                            sizes: { ...p.sizes, shoes: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-nh-bg border border-nh-border-strong text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-nh-muted-dark mb-1">
                        Anillo
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 6.5"
                        value={editPrefs.sizes.ring}
                        onChange={(e) =>
                          setEditPrefs((p) => ({
                            ...p,
                            sizes: { ...p.sizes, ring: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-nh-bg border border-nh-border-strong text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Favoritos */}
                <div className="space-y-3.5 pt-1">
                  <span className="block text-xs font-bold uppercase tracking-wider text-nh-primary">
                    Banco de Gustos y Deseos
                  </span>

                  <div>
                    <label className="block text-xs font-medium text-nh-muted-dark mb-1">
                      Pedido exacto de café, matcha o té
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Iced Matcha Latte con leche de avena"
                      value={editPrefs.favorites.coffee_or_tea}
                      onChange={(e) =>
                        setEditPrefs((p) => ({
                          ...p,
                          favorites: {
                            ...p.favorites,
                            coffee_or_tea: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs"
                    />
                  </div>

                  <ChipFieldEditor
                    label="Comidas, postres y antojos favoritos"
                    placeholder="Ej. Pasta al tartufo, Ramen, Tiramisú..."
                    items={editPrefs.favorites.foods}
                    onChange={(foods) =>
                      setEditPrefs((p) => ({
                        ...p,
                        favorites: { ...p.favorites, foods },
                      }))
                    }
                  />

                  <ChipFieldEditor
                    label="Flores o plantas favoritas"
                    placeholder="Ej. Tulipanes blancos, Peonías, Girasoles..."
                    items={editPrefs.favorites.flowers}
                    onChange={(flowers) =>
                      setEditPrefs((p) => ({
                        ...p,
                        favorites: { ...p.favorites, flowers },
                      }))
                    }
                  />

                  <ChipFieldEditor
                    label="Lista de deseos / ideas de regalos"
                    placeholder="Ej. Libro, Vela aromática, Collar dorado..."
                    items={editPrefs.gift_wishlist}
                    onChange={(gift_wishlist) =>
                      setEditPrefs((p) => ({ ...p, gift_wishlist }))
                    }
                  />

                  <ChipFieldEditor
                    label="Lugares pendientes por visitar juntos"
                    placeholder="Ej. Oaxaca, Cabaña en el bosque, Cineteca..."
                    items={editPrefs.wishlist_places}
                    onChange={(wishlist_places) =>
                      setEditPrefs((p) => ({ ...p, wishlist_places }))
                    }
                  />

                  <ChipFieldEditor
                    label="Cosas que le disgustan o alergias (Evitar)"
                    placeholder="Ej. Lugares ruidosos, Picante excesivo..."
                    items={editPrefs.dislikes}
                    onChange={(dislikes) =>
                      setEditPrefs((p) => ({ ...p, dislikes }))
                    }
                  />
                </div>

                {saveError && (
                  <p className="text-xs text-rose-700 bg-rose-50 p-3.5 rounded-2xl border border-rose-200 leading-relaxed">
                    {saveError}
                  </p>
                )}
              </div>

              {/* Pie Fijo con Botón Guardar */}
              <div className="px-5 py-4 border-t border-nh-surface-2 bg-white shrink-0">
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-3.5 rounded-2xl bg-nh-primary hover:bg-nh-primary-hover text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {isPending
                      ? 'Guardando en Supabase...'
                      : 'Guardar cambios del Dossier'}
                  </span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
