'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Heart,
  MapPin,
  Tag,
  Plus,
  UploadCloud,
  Award,
  HeartHandshake,
  Camera,
} from 'lucide-react';
import type { Memory, MemoryEntryType } from '@/types/database';

interface TimelineMemoriesModuleProps {
  initialMemories: Memory[];
  compactFeedMode?: boolean;
  onViewAll?: () => void;
}

const AVAILABLE_TAGS = ['todos', 'viajes', 'citas', 'aniversarios', 'crecimiento'];

export function TimelineMemoriesModule({
  initialMemories,
  compactFeedMode = false,
  onViewAll,
}: TimelineMemoriesModuleProps) {
  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  const [selectedTag, setSelectedTag] = useState<string>('todos');
  const [selectedYear, setSelectedYear] = useState<string>('todos');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [showUploader, setShowUploader] = useState<boolean>(false);

  // Estado del formulario con barra de progreso optimizada para móvil
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [entryType, setEntryType] = useState<MemoryEntryType>('memory');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const years = useMemo(() => {
    const set = new Set<string>();
    memories.forEach((m) => set.add(m.memory_date.slice(0, 4)));
    return ['todos', ...Array.from(set).sort((a, b) => Number(b) - Number(a))];
  }, [memories]);

  const filteredMemories = useMemo(() => {
    const list = memories.filter((m) => {
      if (onlyFavorites && !m.is_favorite) return false;
      if (selectedYear !== 'todos' && !m.memory_date.startsWith(selectedYear)) {
        return false;
      }
      if (selectedTag !== 'todos' && !m.tags.includes(selectedTag)) {
        return false;
      }
      return true;
    });
    return compactFeedMode ? list.slice(0, 3) : list;
  }, [memories, onlyFavorites, selectedYear, selectedTag, compactFeedMode]);

  const toggleFavorite = (id: string) => {
    setMemories((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, is_favorite: !m.is_favorite } : m
      )
    );
  };

  const handleSimulatedUpload = (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);
    setUploadProgress(15);

    const step1 = setTimeout(() => setUploadProgress(55), 250);
    const step2 = setTimeout(() => setUploadProgress(88), 500);
    const step3 = setTimeout(() => {
      setUploadProgress(100);
      const newMemory: Memory = {
        id: `mem-${Date.now()}`,
        relationship_id: 'rel-demo-8f92a1',
        title: title.trim() || 'Nuevo recuerdo en nuestra historia',
        description: description.trim(),
        memory_date: new Date().toISOString().slice(0, 10),
        media_urls: [],
        tags: [entryType === 'resilience' ? 'crecimiento' : 'citas'],
        location: location.trim() || null,
        entry_type: entryType,
        is_favorite: true,
        created_by: null,
        created_at: new Date().toISOString(),
      };
      setMemories((prev) => [newMemory, ...prev]);
      setIsUploading(false);
      setUploadProgress(0);
      setShowUploader(false);
      setTitle('');
      setDescription('');
      setLocation('');
    }, 800);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
    };
  };

  return (
    <section className="space-y-4">
      {/* Cabecera de Línea del Tiempo */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-serif font-semibold text-[#231917]">
            {compactFeedMode
              ? 'Línea del Tiempo Reciente'
              : 'Galería de Memorias y Línea del Tiempo'}
          </h2>
          <p className="text-xs text-[#7D6C67]">
            Recuerdos, hitos alcanzados y días difíciles superados en equipo
          </p>
        </div>

        {compactFeedMode && onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-semibold text-[#8C4A52] hover:underline"
          >
            Ver todo →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowUploader((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#8C4A52] text-white text-xs font-medium shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva memoria</span>
          </button>
        )}
      </div>

      {/* Formulario de Subida con Barra de Progreso Optimizada */}
      <AnimatePresence>
        {showUploader && !compactFeedMode && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSimulatedUpload}
            className="rounded-3xl bg-white p-5 border border-[#EFE6E2] shadow-xs space-y-3.5 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#8C4A52] flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                Agregar a Nuestra Línea del Tiempo
              </span>
              <div className="flex gap-1">
                {(
                  [
                    ['memory', 'Recuerdo'],
                    ['milestone', 'Hito'],
                    ['resilience', 'Superación'],
                  ] as [MemoryEntryType, string][]
                ).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setEntryType(type)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-medium ${
                      entryType === type
                        ? 'bg-[#8C4A52] text-white'
                        : 'bg-[#FAF7F5] text-[#6E5D59]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="Título del momento o hito..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs"
            />

            <textarea
              rows={2}
              required
              placeholder="Escribe la historia detrás de este momento..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs"
            />

            <input
              type="text"
              placeholder="Lugar (ej. Oaxaca, Café Botánico)..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-xs"
            />

            {isUploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#8C4A52] font-medium">
                  <span>Optimizando multimedia desde teléfono...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#F2EAE6] overflow-hidden">
                  <div
                    className="h-full bg-[#8C4A52] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploading}
              className="w-full py-3 rounded-2xl bg-[#8C4A52] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <UploadCloud className="w-4 h-4" />
              <span>
                {isUploading ? 'Guardando...' : 'Publicar en Línea del Tiempo'}
              </span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filtros por etiquetas, año y favoritos (solo en vista completa) */}
      {!compactFeedMode && (
        <div className="flex flex-wrap items-center gap-1.5">
          {AVAILABLE_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedTag === tag
                  ? 'bg-[#8C4A52] text-white'
                  : 'bg-white text-[#5C4B47] border border-[#E6DAD5]'
              }`}
            >
              {tag === 'todos' ? 'Todos' : `#${tag}`}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1 border ${
              onlyFavorites
                ? 'bg-rose-50 text-[#8C4A52] border-[#8C4A52]'
                : 'bg-white text-[#5C4B47] border-[#E6DAD5]'
            }`}
          >
            <Heart
              className={`w-3 h-3 ${
                onlyFavorites ? 'fill-[#8C4A52] text-[#8C4A52]' : ''
              }`}
            />
            <span>Favoritos</span>
          </button>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filtrar por año"
            className="ml-auto px-2.5 py-1.5 rounded-full text-xs bg-white border border-[#E6DAD5] text-[#5C4B47]"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === 'todos' ? 'Todos los años' : `Año ${y}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Línea del Tiempo Continua */}
      <div className="relative pl-5 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E5D3CB] space-y-4">
        {filteredMemories.map((item) => {
          const isResilience = item.entry_type === 'resilience';
          const isMilestone = item.entry_type === 'milestone';

          return (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-3xl bg-white p-4 border border-[#EFE6E2] shadow-xs"
            >
              {/* Nodo circular en la línea del tiempo */}
              <span
                className={`absolute -left-[19px] top-5 w-3.5 h-3.5 rounded-full border-2 border-[#FAF7F5] ${
                  isResilience
                    ? 'bg-amber-600'
                    : isMilestone
                    ? 'bg-emerald-600'
                    : 'bg-[#8C4A52]'
                }`}
              />

              <div className="flex items-center justify-between gap-2 text-[11px] text-[#7D6C67]">
                <div className="flex items-center gap-1.5">
                  {isResilience ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-medium">
                      <HeartHandshake className="w-3 h-3" />
                      Día difícil superado
                    </span>
                  ) : isMilestone ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-medium">
                      <Award className="w-3 h-3" />
                      Hito de pareja
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5EFEA] text-[#8C4A52] font-medium">
                      <Sparkles className="w-3 h-3" />
                      Memoria
                    </span>
                  )}
                  <span>{item.memory_date}</span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorite(item.id)}
                  aria-label="Marcar como favorito"
                  className="text-[#8C4A52] p-1"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      item.is_favorite ? 'fill-[#8C4A52]' : 'text-[#BDA8A2]'
                    }`}
                  />
                </button>
              </div>

              <h3 className="text-sm font-serif font-semibold text-[#231917] mt-1.5">
                {item.title}
              </h3>

              {item.description && (
                <p className="text-xs text-[#5C4B47] mt-1 leading-relaxed">
                  {item.description}
                </p>
              )}

              {item.media_urls && item.media_urls.length > 0 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {item.media_urls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={item.title}
                      className="h-36 w-full max-w-[240px] object-cover rounded-2xl border border-[#EFE6E2] shrink-0"
                    />
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#F5EFEA] text-[11px] text-[#7D6C67]">
                {item.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#8C4A52]" />
                    {item.location}
                  </span>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-1.5">
                  {item.tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-0.5 text-[#8C4A52] font-medium"
                    >
                      <Tag className="w-2.5 h-2.5" />
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
