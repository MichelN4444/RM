'use client';

import React, { useEffect, useState, useMemo, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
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
  ImagePlus,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Calendar,
  Pencil,
  Play,
  Film,
  Globe,
  LayoutGrid,
  Star,
  CalendarHeart,
} from 'lucide-react';
import {
  createMemoryAction,
  deleteMemoryAction,
  reverseGeocodeAction,
  toggleMemoryFavoriteAction,
  updateMemoryAction,
  updateSavedPlacesAction,
} from '@/app/actions/couple-actions';
import {
  extractGpsFromPhotoFile,
  findMatchingSavedPlace,
} from '@/lib/exif-gps';
import {
  isVideoFile,
  isVideoMediaUrl,
  uploadCoupleMedia,
} from '@/lib/media-upload';
import { MutualCommentsSection } from './MutualCommentsSection';
import type {
  EntryComment,
  Memory,
  MemoryEntryType,
  SavedPlaceLabel,
} from '@/types/database';

const Memories3DMap = dynamic(
  () => import('./Memories3DMap').then((mod) => mod.Memories3DMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[460px] rounded-[28px] bg-white border border-nh-border flex items-center justify-center text-xs text-nh-muted">
        Cargando Mapa 3D de Recuerdos...
      </div>
    ),
  }
);

const LocationPicker3D = dynamic(
  () => import('./LocationPicker3D').then((mod) => mod.LocationPicker3D),
  {
    ssr: false,
    loading: () => (
      <div className="h-24 rounded-2xl bg-nh-bg border border-nh-border-strong flex items-center justify-center text-xs text-nh-muted">
        Preparando selector de ubicación 3D...
      </div>
    ),
  }
);

interface TimelineMemoriesModuleProps {
  relationshipId: string;
  currentUserId: string;
  currentUserName: string;
  initialMemories: Memory[];
  initialMySavedPlaces?: SavedPlaceLabel[];
  partnerSavedPlaces?: SavedPlaceLabel[];
  entryComments: EntryComment[];
  onCommentAdded: (cmt: EntryComment) => void;
  onCommentDeleted: (id: string) => void;
  compactFeedMode?: boolean;
  onViewAll?: () => void;
}

const FILTER_TAGS = ['todos', 'citas', 'viajes', 'aniversarios', 'crecimiento'];
const SELECTABLE_TAGS = [
  'citas',
  'viajes',
  'aniversarios',
  'crecimiento',
  'favoritos',
];

interface SelectedPhotoDraft {
  id: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

export function TimelineMemoriesModule({
  relationshipId,
  currentUserId,
  currentUserName,
  initialMemories,
  initialMySavedPlaces = [],
  partnerSavedPlaces = [],
  entryComments,
  onCommentAdded,
  onCommentDeleted,
  compactFeedMode = false,
  onViewAll,
}: TimelineMemoriesModuleProps) {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  useEffect(() => {
    setMemories(initialMemories);
  }, [initialMemories]);

  const [mySavedPlaces, setMySavedPlaces] =
    useState<SavedPlaceLabel[]>(initialMySavedPlaces);
  useEffect(() => {
    setMySavedPlaces(initialMySavedPlaces);
  }, [initialMySavedPlaces]);

  // Combinar lugares guardados propios + de la pareja (ej. "Casa de Michel" y "Casa de Renata")
  const allSavedPlaces = useMemo(() => {
    const combined: SavedPlaceLabel[] = [...mySavedPlaces];
    for (const p of partnerSavedPlaces) {
      if (
        !combined.some(
          (existing) =>
            existing.label.toLowerCase() === p.label.toLowerCase()
        )
      ) {
        combined.push(p);
      }
    }
    return combined;
  }, [mySavedPlaces, partnerSavedPlaces]);

  const ownSavedPlaceIds = useMemo(
    () => new Set(mySavedPlaces.map((p) => p.id)),
    [mySavedPlaces]
  );

  const handleSavePlaceLabel = (newPlace: SavedPlaceLabel) => {
    const nextList = [
      newPlace,
      ...mySavedPlaces.filter(
        (p) => p.label.toLowerCase() !== newPlace.label.toLowerCase()
      ),
    ].slice(0, 20);
    setMySavedPlaces(nextList);
    startTransition(async () => {
      await updateSavedPlacesAction(nextList);
    });
  };

  const handleDeletePlaceLabel = (placeId: string) => {
    const nextList = mySavedPlaces.filter((p) => p.id !== placeId);
    setMySavedPlaces(nextList);
    startTransition(async () => {
      await updateSavedPlacesAction(nextList);
    });
  };
  const [selectedTag, setSelectedTag] = useState<string>('todos');
  const [selectedYear, setSelectedYear] = useState<string>('todos');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [memoriesView, setMemoriesView] = useState<'album' | 'map'>('album');
  const [focusedMapMemoryId, setFocusedMapMemoryId] = useState<string | null>(
    null
  );

  // Modo edición colaborativa (si tiene ID edita una existente, si es null crea nueva)
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [existingMediaUrls, setExistingMediaUrls] = useState<string[]>([]);

  // Campos del formulario
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [exifDetectedNotice, setExifDetectedNotice] = useState<string | null>(
    null
  );
  const [memoryDate, setMemoryDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [entryType, setEntryType] = useState<MemoryEntryType>('memory');
  const [chosenTags, setChosenTags] = useState<string[]>(['citas']);
  const [photoDrafts, setPhotoDrafts] = useState<SelectedPhotoDraft[]>([]);
  // Foto seleccionada como portada (ej. "existing:<url>" o "draft:<id>")
  const [selectedCoverKey, setSelectedCoverKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatusText, setUploadStatusText] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Visor Lightbox a pantalla completa
  const [lightbox, setLightbox] = useState<{
    urls: string[];
    index: number;
    title: string;
  } | null>(null);

  const [, startTransition] = useTransition();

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

  const pinnedMemoriesCount = useMemo(
    () =>
      memories.filter(
        (m) =>
          typeof m.latitude === 'number' &&
          typeof m.longitude === 'number' &&
          Number.isFinite(m.latitude) &&
          Number.isFinite(m.longitude)
      ).length,
    [memories]
  );

  const resetForm = () => {
    photoDrafts.forEach((d) => URL.revokeObjectURL(d.previewUrl));
    setEditingMemoryId(null);
    setExistingMediaUrls([]);
    setPhotoDrafts([]);
    setSelectedCoverKey(null);
    setTitle('');
    setDescription('');
    setLocation('');
    setLatitude(null);
    setLongitude(null);
    setExifDetectedNotice(null);
    setMemoryDate(new Date().toISOString().slice(0, 10));
    setEntryType('memory');
    setChosenTags(['citas']);
    setFormError(null);
    setShowUploader(false);
  };

  const startCreatingNew = () => {
    if (showUploader && !editingMemoryId) {
      resetForm();
      return;
    }
    resetForm();
    setShowUploader(true);
  };

  const startEditingMemory = (mem: Memory) => {
    photoDrafts.forEach((d) => URL.revokeObjectURL(d.previewUrl));
    setEditingMemoryId(mem.id);
    setExistingMediaUrls(mem.media_urls || []);
    setPhotoDrafts([]);
    const firstImg = (mem.media_urls || []).find((u) => !isVideoMediaUrl(u));
    setSelectedCoverKey(firstImg ? `existing:${firstImg}` : null);
    setTitle(mem.title);
    setDescription(mem.description || '');
    setLocation(mem.location || '');
    setLatitude(typeof mem.latitude === 'number' ? mem.latitude : null);
    setLongitude(typeof mem.longitude === 'number' ? mem.longitude : null);
    setExifDetectedNotice(null);
    setMemoryDate(mem.memory_date);
    setEntryType(mem.entry_type);
    setChosenTags(mem.tags?.length ? mem.tags : ['citas']);
    setFormError(null);
    setShowUploader(true);
  };

  const totalSelectedPhotosCount =
    existingMediaUrls.length + photoDrafts.length;

  // Resolver la portada activa (si no eligieron una o se borró, toma la primera foto)
  const effectiveCoverKey = useMemo(() => {
    const validKeys = [
      ...existingMediaUrls
        .filter((u) => !isVideoMediaUrl(u))
        .map((u) => `existing:${u}`),
      ...photoDrafts.filter((d) => !d.isVideo).map((d) => `draft:${d.id}`),
    ];
    if (validKeys.length === 0) return null;
    if (selectedCoverKey && validKeys.includes(selectedCoverKey)) {
      return selectedCoverKey;
    }
    return validKeys[0];
  }, [existingMediaUrls, photoDrafts, selectedCoverKey]);

  const totalImageCount =
    existingMediaUrls.filter((u) => !isVideoMediaUrl(u)).length +
    photoDrafts.filter((d) => !d.isVideo).length;

  const handlePhotosPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const remainingSlots = Math.max(0, 6 - totalSelectedPhotosCount);
    const sliced = files.slice(0, remainingSlots);
    const accepted = sliced.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo: isVideoFile(file),
    }));

    setPhotoDrafts((prev) => [...prev, ...accepted]);
    e.target.value = '';

    // Forma 1: Extraer coordenadas GPS (EXIF) automáticamente de las fotos originales antes de comprimirlas
    if (latitude === null || longitude === null) {
      for (const file of sliced) {
        if (isVideoFile(file)) continue;
        const gps = await extractGpsFromPhotoFile(file);
        if (gps) {
          setLatitude(gps.latitude);
          setLongitude(gps.longitude);

          // Si coincide con una etiqueta guardada (ej. "Casa de Michel"), usarla en lugar de la calle y número
          const knownPlace = findMatchingSavedPlace(
            gps.latitude,
            gps.longitude,
            allSavedPlaces
          );
          if (knownPlace) {
            setLocation(knownPlace.label);
            setExifDetectedNotice(
              `Foto reconocida automáticamente en "${knownPlace.label}"`
            );
          } else {
            setExifDetectedNotice(
              `Ubicación detectada automáticamente desde "${file.name}"`
            );
            if (!location.trim()) {
              const rev = await reverseGeocodeAction(
                gps.latitude,
                gps.longitude
              );
              if (rev.placeName) {
                setLocation(rev.placeName);
              }
            }
          }
          break;
        }
      }
    }
  };

  const removeDraftPhoto = (id: string) => {
    setPhotoDrafts((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const removeExistingPhoto = (urlToRemove: string) => {
    setExistingMediaUrls((prev) => prev.filter((u) => u !== urlToRemove));
  };

  const toggleChosenTag = (tag: string) => {
    setChosenTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePublishOrUpdateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsUploading(true);
    setUploadProgress(12);

    const newlyUploadedUrls: string[] = [];
    const uploadedByDraftId = new Map<string, string>();

    if (photoDrafts.length > 0) {
      for (let i = 0; i < photoDrafts.length; i++) {
        const currentDraft = photoDrafts[i];
        setUploadStatusText(
          currentDraft.isVideo
            ? `Subiendo video ${i + 1} de ${photoDrafts.length}...`
            : `Optimizando y subiendo foto ${i + 1} de ${photoDrafts.length}...`
        );
        const res = await uploadCoupleMedia({
          file: currentDraft.file,
          relationshipId,
          folder: 'memories',
        });

        if (!res.ok || !res.url) {
          setFormError(
            res.error ||
              'No se pudo subir una de las imágenes. Intenta de nuevo.'
          );
          setIsUploading(false);
          setUploadProgress(0);
          return;
        }

        newlyUploadedUrls.push(res.url);
        uploadedByDraftId.set(currentDraft.id, res.url);
        setUploadProgress(
          Math.round(15 + ((i + 1) / photoDrafts.length) * 70)
        );
      }
    } else {
      setUploadProgress(65);
    }

    // Determinar foto portada elegida y colocarla primero para álbum, Mapa 3D y calendario de Citas
    let resolvedCoverUrl: string | null = null;
    if (effectiveCoverKey?.startsWith('existing:')) {
      resolvedCoverUrl = effectiveCoverKey.slice('existing:'.length);
    } else if (effectiveCoverKey?.startsWith('draft:')) {
      const draftId = effectiveCoverKey.slice('draft:'.length);
      resolvedCoverUrl = uploadedByDraftId.get(draftId) || null;
    }

    const combinedUrls = [...existingMediaUrls, ...newlyUploadedUrls];
    const finalMediaUrls =
      resolvedCoverUrl && combinedUrls.includes(resolvedCoverUrl)
        ? [
            resolvedCoverUrl,
            ...combinedUrls.filter((u) => u !== resolvedCoverUrl),
          ]
        : combinedUrls;
    const finalTags = chosenTags.length > 0 ? chosenTags : ['citas'];

    if (editingMemoryId) {
      setUploadStatusText('Actualizando recuerdo compartido...');
      const updateRes = await updateMemoryAction({
        memoryId: editingMemoryId,
        title,
        description,
        memoryDate,
        mediaUrls: finalMediaUrls,
        coverPhotoUrl: resolvedCoverUrl,
        tags: finalTags,
        location,
        latitude,
        longitude,
        entryType,
      });

      if (!updateRes.ok) {
        setFormError(updateRes.error || 'Error al actualizar el recuerdo.');
        setIsUploading(false);
        setUploadProgress(0);
        return;
      }

      const updatedObj: Memory = updateRes.memory || {
        ...(memories.find((m) => m.id === editingMemoryId) as Memory),
        title: title.trim(),
        description: description.trim() || null,
        memory_date: memoryDate,
        media_urls: finalMediaUrls,
        tags: finalTags,
        location: location.trim() || null,
        latitude,
        longitude,
        entry_type: entryType,
      };

      setMemories((prev) =>
        prev.map((m) => (m.id === editingMemoryId ? updatedObj : m))
      );
      if (updateRes.syncedToCita) {
        router.refresh();
      }
    } else {
      setUploadStatusText('Guardando en su línea del tiempo...');
      const saveRes = await createMemoryAction({
        relationshipId,
        title,
        description,
        memoryDate,
        mediaUrls: finalMediaUrls,
        coverPhotoUrl: resolvedCoverUrl,
        tags: finalTags,
        location,
        latitude,
        longitude,
        entryType,
        isFavorite: true,
      });

      if (!saveRes.ok || !saveRes.memory) {
        setFormError(saveRes.error || 'Error al guardar la memoria.');
        setIsUploading(false);
        setUploadProgress(0);
        return;
      }

      setMemories((prev) => [saveRes.memory!, ...prev]);
      if (saveRes.syncedToCita) {
        router.refresh();
      }
    }

    setUploadProgress(100);
    setIsUploading(false);
    setUploadProgress(0);
    setUploadStatusText('');
    resetForm();
  };

  const handleToggleFavorite = (item: Memory) => {
    const nextFav = !item.is_favorite;
    setMemories((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, is_favorite: nextFav } : m))
    );

    startTransition(async () => {
      await toggleMemoryFavoriteAction(item.id, nextFav);
    });
  };

  const handleDeleteMemory = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    startTransition(async () => {
      await deleteMemoryAction(id);
    });
  };

  return (
    <section className="space-y-4">
      {/* Cabecera de Línea del Tiempo + Selector Álbum / Mapa 3D */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-serif font-semibold text-nh-ink">
            {compactFeedMode
              ? 'Línea del Tiempo Reciente'
              : 'Álbum de Memorias y Mapa 3D'}
          </h2>
          <p className="text-xs text-nh-muted mt-0.5 leading-relaxed">
            Recuerdos con fotos, videos, comentarios y pines en 3D de donde han
            estado
          </p>
        </div>

        {compactFeedMode && onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-semibold text-nh-primary hover:underline shrink-0 pt-1"
          >
            Ver álbum →
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <div className="inline-flex p-1 rounded-2xl bg-white border border-nh-border-strong shadow-2xs">
              <button
                type="button"
                onClick={() => setMemoriesView('album')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  memoriesView === 'album'
                    ? 'bg-nh-primary text-white shadow-2xs'
                    : 'text-nh-muted-dark hover:text-nh-ink'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Álbum</span>
              </button>
              <button
                type="button"
                onClick={() => setMemoriesView('map')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  memoriesView === 'map'
                    ? 'bg-nh-primary text-white shadow-2xs'
                    : 'text-nh-muted-dark hover:text-nh-ink'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Mapa 3D ({pinnedMemoriesCount})</span>
              </button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={startCreatingNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-nh-primary text-white text-xs font-semibold shadow-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Subir memoria</span>
            </motion.button>
          </div>
        )}
      </div>

      {/* Formulario para Crear o Editar Colaborativamente una Memoria */}
      <AnimatePresence>
        {showUploader && (
          <motion.form
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            onSubmit={handlePublishOrUpdateMemory}
            className="rounded-[28px] bg-white p-5 sm:p-6 border border-nh-border shadow-sm space-y-4 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-nh-primary flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                {editingMemoryId
                  ? 'Editar / Complementar recuerdo entre ambos'
                  : 'Nueva memoria ilustrada'}
              </span>

              <div className="flex items-center gap-1.5">
                <div className="flex flex-wrap gap-1">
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
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                        entryType === type
                          ? 'bg-nh-primary text-white'
                          : 'bg-nh-bg text-nh-muted-dark'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={resetForm}
                  aria-label="Cerrar editor"
                  className="p-1.5 rounded-full bg-nh-bg text-nh-muted-dark"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Fotografías y videos existentes + nuevos seleccionados */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-nh-muted-dark">
                  Fotos y videos del momento (hasta 6 archivos)
                </label>
                <span className="text-[11px] text-nh-primary font-medium">
                  {totalSelectedPhotosCount}/6 archivos
                </span>
              </div>

              {totalSelectedPhotosCount > 0 ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {existingMediaUrls.map((url) => {
                    const isVid = isVideoMediaUrl(url);
                    const key = `existing:${url}`;
                    const isCover = !isVid && effectiveCoverKey === key;
                    return (
                      <div
                        key={url}
                        className={`relative aspect-square rounded-2xl overflow-hidden border bg-black/5 ${
                          isCover
                            ? 'border-nh-primary ring-2 ring-nh-primary/40'
                            : 'border-nh-border-strong'
                        }`}
                      >
                        {isVid ? (
                          <>
                            <video
                              src={`${url}#t=0.001`}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[9px] font-semibold inline-flex items-center gap-0.5">
                              <Film className="w-2.5 h-2.5" />
                              Video
                            </span>
                          </>
                        ) : (
                          <>
                            <img
                              src={url}
                              alt="Foto guardada"
                              className="w-full h-full object-cover"
                            />
                            {totalImageCount >= 1 && (
                              <button
                                type="button"
                                onClick={() => setSelectedCoverKey(key)}
                                className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold inline-flex items-center gap-0.5 transition-colors ${
                                  isCover
                                    ? 'bg-nh-primary text-white shadow-xs'
                                    : 'bg-black/60 text-white/90 hover:bg-black/80'
                                }`}
                              >
                                <Star
                                  className={`w-2.5 h-2.5 ${
                                    isCover ? 'fill-amber-300 text-amber-300' : ''
                                  }`}
                                />
                                <span>{isCover ? 'Portada' : 'Usar portada'}</span>
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => removeExistingPhoto(url)}
                          aria-label="Quitar archivo"
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {photoDrafts.map((draft) => {
                    const key = `draft:${draft.id}`;
                    const isCover = !draft.isVideo && effectiveCoverKey === key;
                    return (
                    <div
                      key={draft.id}
                      className={`relative aspect-square rounded-2xl overflow-hidden border bg-black/5 ${
                        isCover
                          ? 'border-nh-primary ring-2 ring-nh-primary/40'
                          : 'border-nh-border-strong'
                      }`}
                    >
                      {draft.isVideo ? (
                        <>
                          <video
                            src={`${draft.previewUrl}#t=0.001`}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[9px] font-semibold inline-flex items-center gap-0.5">
                            <Film className="w-2.5 h-2.5" />
                            Video
                          </span>
                        </>
                      ) : (
                        <>
                          <img
                            src={draft.previewUrl}
                            alt="Nueva foto"
                            className="w-full h-full object-cover"
                          />
                          {totalImageCount >= 1 && (
                            <button
                              type="button"
                              onClick={() => setSelectedCoverKey(key)}
                              className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold inline-flex items-center gap-0.5 transition-colors ${
                                isCover
                                  ? 'bg-nh-primary text-white shadow-xs'
                                  : 'bg-black/60 text-white/90 hover:bg-black/80'
                              }`}
                            >
                              <Star
                                className={`w-2.5 h-2.5 ${
                                  isCover ? 'fill-amber-300 text-amber-300' : ''
                                }`}
                              />
                              <span>{isCover ? 'Portada' : 'Usar portada'}</span>
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeDraftPhoto(draft.id)}
                        aria-label="Quitar archivo"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                  })}

                  {totalSelectedPhotosCount < 6 && (
                    <label className="cursor-pointer aspect-square rounded-2xl border-2 border-dashed border-nh-border-strong bg-nh-bg hover:bg-[#F3EAE6] flex flex-col items-center justify-center gap-1 text-nh-primary transition-colors">
                      <Plus className="w-5 h-5" />
                      <span className="text-[10px] font-semibold">
                        Añadir más
                      </span>
                      <input
                        type="file"
                        accept="image/*,video/mp4,video/quicktime,video/webm,video/*"
                        multiple
                        onChange={handlePhotosPicked}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              ) : (
                <label className="cursor-pointer w-full py-6 px-4 rounded-2xl border-2 border-dashed border-nh-border-strong bg-nh-bg hover:bg-[#F5ECE8] transition-colors flex flex-col items-center justify-center gap-1.5 text-center">
                  <div className="w-10 h-10 rounded-2xl bg-nh-primary/10 text-nh-primary flex items-center justify-center">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-nh-primary">
                    Toca para elegir fotos o videos de tu galería
                  </span>
                  <span className="text-[11px] text-nh-muted">
                    Soporta fotos HD y clips de video (.mp4 / .mov)
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/quicktime,video/webm,video/*"
                    multiple
                    onChange={handlePhotosPicked}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <input
              type="text"
              required
              placeholder="Título del recuerdo..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs sm:text-sm focus:outline-none focus:border-nh-primary"
            />

            <textarea
              rows={3}
              placeholder="Historia del momento (ambos pueden complementarla)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs sm:text-sm focus:outline-none focus:border-nh-primary"
            />

            <div className="relative">
              <Calendar className="w-4 h-4 text-nh-primary absolute left-3.5 top-3" />
              <input
                type="date"
                required
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
              />
            </div>

            {/* Selector 3-en-1 de Ubicación: EXIF de foto + Etiquetas guardadas + Buscador + Mini-Mapa 3D */}
            <LocationPicker3D
              locationName={location}
              latitude={latitude}
              longitude={longitude}
              exifDetectedNotice={exifDetectedNotice}
              savedPlaces={allSavedPlaces}
              ownSavedPlaceIds={ownSavedPlaceIds}
              onSavePlaceLabel={handleSavePlaceLabel}
              onDeletePlaceLabel={handleDeletePlaceLabel}
              onChange={({ locationName: nextName, latitude: nextLat, longitude: nextLng }) => {
                setLocation(nextName);
                setLatitude(nextLat);
                setLongitude(nextLng);
                if (nextLat === null && nextLng === null) {
                  setExifDetectedNotice(null);
                }
              }}
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {SELECTABLE_TAGS.map((tag) => {
                  const active = chosenTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleChosenTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-nh-primary/12 text-nh-primary border-nh-primary'
                          : 'bg-nh-bg text-nh-muted-dark border-nh-border-strong'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>

              {chosenTags.includes('citas') && (
                <div className="px-3 py-2 rounded-xl bg-nh-surface border border-nh-border-strong text-[11px] text-nh-primary font-medium flex items-center gap-1.5">
                  <CalendarHeart className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Al guardar con <strong>#citas</strong> se agregará
                    automáticamente al calendario de Citas con su portada, lugar
                    y notas.
                  </span>
                </div>
              )}
            </div>

            {formError && (
              <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                {formError}
              </p>
            )}

            {isUploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-nh-primary font-medium">
                  <span>{uploadStatusText || 'Procesando...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-nh-surface-2 overflow-hidden">
                  <div
                    className="h-full bg-nh-primary transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploading}
              className="w-full py-3.5 rounded-2xl bg-nh-primary hover:bg-nh-primary-hover text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
            >
              <UploadCloud className="w-4 h-4" />
              <span>
                {isUploading
                  ? 'Guardando...'
                  : editingMemoryId
                  ? 'Guardar cambios del recuerdo'
                  : 'Guardar en Nuestra Línea del Tiempo'}
              </span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filtros por etiquetas, año y favoritos */}
      {!compactFeedMode && memories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedTag === tag
                  ? 'bg-nh-primary text-white shadow-2xs'
                  : 'bg-white text-nh-muted-dark border border-nh-border-strong'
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
                ? 'bg-rose-50 text-nh-primary border-nh-primary'
                : 'bg-white text-nh-muted-dark border-nh-border-strong'
            }`}
          >
            <Heart
              className={`w-3 h-3 ${
                onlyFavorites ? 'fill-nh-primary text-nh-primary' : ''
              }`}
            />
            <span>Favoritos</span>
          </button>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filtrar por año"
            className="ml-auto px-3 py-1.5 rounded-full text-xs bg-white border border-nh-border-strong text-nh-muted-dark"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === 'todos' ? 'Todos los años' : `Año ${y}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Vista Mapa 3D Interactivo vs Álbum / Línea del Tiempo */}
      {!compactFeedMode && memoriesView === 'map' ? (
        <Memories3DMap
          memories={filteredMemories}
          focusedMemoryId={focusedMapMemoryId}
          onSelectEdit={(mem) => {
            startEditingMemory(mem);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenLightbox={(urls, index, memTitle) =>
            setLightbox({ urls, index, title: memTitle })
          }
        />
      ) : filteredMemories.length === 0 ? (
        <div className="rounded-[28px] bg-white p-6 border border-nh-border text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-nh-primary/10 text-nh-primary flex items-center justify-center mx-auto">
            <ImagePlus className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-serif font-semibold text-nh-ink">
              Comiencen su álbum ilustrado juntos
            </p>
            <p className="text-xs text-nh-muted mt-1 max-w-xs mx-auto leading-relaxed">
              Suban las fotos de sus salidas y comenten ambos cómo se sintieron
              en cada fecha especial.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (compactFeedMode && onViewAll) {
                onViewAll();
              } else {
                startCreatingNew();
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-nh-primary text-white text-xs font-semibold shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Subir nuestra primera foto</span>
          </button>
        </div>
      ) : (
        /* Línea del Tiempo Continua en Móvil y Cuadrícula Editorial en Tablet/Laptop */
        <div
          className={
            compactFeedMode
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start'
              : "relative pl-5 lg:pl-0 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-nh-border-strong lg:before:hidden space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start"
          }
        >
          {filteredMemories.map((item) => {
            const isResilience = item.entry_type === 'resilience';
            const isMilestone = item.entry_type === 'milestone';
            const photos = item.media_urls || [];
            const itemComments = entryComments.filter(
              (c) => c.target_type === 'memory' && c.target_id === item.id
            );

            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative rounded-[26px] bg-white p-4 sm:p-5 border border-nh-border shadow-[0_8px_26px_-14px_rgba(35,25,23,0.1)]"
              >
                {!compactFeedMode && (
                  <span
                    className={`lg:hidden absolute -left-[19px] top-6 w-3.5 h-3.5 rounded-full border-2 border-nh-bg ${
                      isResilience
                        ? 'bg-amber-600'
                        : isMilestone
                        ? 'bg-emerald-600'
                        : 'bg-nh-primary'
                    }`}
                  />
                )}

                <div className="flex items-center justify-between gap-2 text-[11px] text-nh-muted">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isResilience ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-medium">
                        <HeartHandshake className="w-3 h-3" />
                        Superación
                      </span>
                    ) : isMilestone ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-medium">
                        <Award className="w-3 h-3" />
                        Hito
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-nh-surface text-nh-primary font-medium">
                        <Sparkles className="w-3 h-3" />
                        Memoria
                      </span>
                    )}
                    <span>{item.memory_date}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditingMemory(item)}
                      title="Editar o complementar recuerdo"
                      aria-label="Editar recuerdo"
                      className="text-nh-primary p-1.5 rounded-full hover:bg-nh-bg"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(item)}
                      aria-label="Marcar como favorito"
                      className="text-nh-primary p-1.5 rounded-full hover:bg-nh-bg"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          item.is_favorite ? 'fill-nh-primary' : 'text-[#BDA8A2]'
                        }`}
                      />
                    </button>
                    {!compactFeedMode && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMemory(item.id)}
                        aria-label="Eliminar memoria"
                        className="text-nh-muted hover:text-rose-700 p-1.5 rounded-full hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Galería Visual Adaptativa (Soporta Fotos y Videos combinados) */}
                {photos.length === 1 && (
                  <div className="mt-3 rounded-2xl overflow-hidden border border-nh-border">
                    {isVideoMediaUrl(photos[0]) ? (
                      <video
                        src={`${photos[0]}#t=0.001`}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-80 rounded-2xl bg-black"
                      />
                    ) : (
                      <img
                        src={photos[0]}
                        alt={item.title}
                        onClick={() =>
                          setLightbox({
                            urls: photos,
                            index: 0,
                            title: item.title,
                          })
                        }
                        className="cursor-pointer w-full max-h-72 object-cover hover:scale-[1.02] transition-transform duration-300"
                      />
                    )}
                  </div>
                )}

                {photos.length === 2 && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {photos.map((url, idx) => {
                      const isVid = isVideoMediaUrl(url);
                      return (
                        <div
                          key={idx}
                          onClick={() =>
                            setLightbox({
                              urls: photos,
                              index: idx,
                              title: item.title,
                            })
                          }
                          className="cursor-pointer relative aspect-square rounded-2xl overflow-hidden border border-nh-border bg-black/5"
                        >
                          {isVid ? (
                            <>
                              <video
                                src={`${url}#t=0.001`}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                                <span className="w-10 h-10 rounded-full bg-black/65 text-white flex items-center justify-center">
                                  <Play className="w-4 h-4 fill-current ml-0.5" />
                                </span>
                              </span>
                            </>
                          ) : (
                            <img
                              src={url}
                              alt={`${item.title} ${idx + 1}`}
                              className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {photos.length >= 3 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div
                      onClick={() =>
                        setLightbox({
                          urls: photos,
                          index: 0,
                          title: item.title,
                        })
                      }
                      className="cursor-pointer relative col-span-2 row-span-2 rounded-2xl overflow-hidden border border-nh-border bg-black/5"
                    >
                      {isVideoMediaUrl(photos[0]) ? (
                        <>
                          <video
                            src={`${photos[0]}#t=0.001`}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full max-h-64 object-cover"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                            <span className="w-11 h-11 rounded-full bg-black/65 text-white flex items-center justify-center">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </>
                      ) : (
                        <img
                          src={photos[0]}
                          alt={item.title}
                          className="w-full h-full max-h-64 object-cover hover:scale-[1.02] transition-transform duration-300"
                        />
                      )}
                    </div>
                    {photos.slice(1, 3).map((url, idx) => {
                      const realIdx = idx + 1;
                      const extraCount = photos.length - 3;
                      const isVid = isVideoMediaUrl(url);
                      return (
                        <div
                          key={realIdx}
                          onClick={() =>
                            setLightbox({
                              urls: photos,
                              index: realIdx,
                              title: item.title,
                            })
                          }
                          className="cursor-pointer relative aspect-square rounded-2xl overflow-hidden border border-nh-border bg-black/5"
                        >
                          {isVid ? (
                            <>
                              <video
                                src={`${url}#t=0.001`}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                                <Play className="w-5 h-5 text-white fill-current" />
                              </span>
                            </>
                          ) : (
                            <img
                              src={url}
                              alt={`${item.title} ${realIdx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          )}
                          {idx === 1 && extraCount > 0 && (
                            <div className="absolute inset-0 bg-black/55 text-white font-semibold text-sm flex items-center justify-center">
                              +{extraCount}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <h3 className="text-sm sm:text-base font-serif font-semibold text-nh-ink mt-3">
                  {item.title}
                </h3>

                {item.description && (
                  <p className="text-xs sm:text-sm text-nh-muted-dark mt-1 leading-relaxed whitespace-pre-line">
                    {item.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-nh-muted">
                  {item.location || (item.latitude != null && item.longitude != null) ? (
                    item.latitude != null && item.longitude != null && !compactFeedMode ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFocusedMapMemoryId(item.id);
                          setMemoriesView('map');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-nh-surface text-nh-primary font-semibold hover:bg-nh-surface-2 transition-colors"
                      >
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{item.location || 'Ver en Mapa 3D'}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-nh-primary" />
                        {item.location || 'Ubicación guardada'}
                      </span>
                    )
                  ) : (
                    <span />
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(item.tags || []).map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-0.5 text-nh-primary font-medium"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Sección de Comentarios Mutuos ("¿Cómo nos sentimos ese día?") */}
                <MutualCommentsSection
                  relationshipId={relationshipId}
                  targetType="memory"
                  targetId={item.id}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  comments={itemComments}
                  onCommentAdded={onCommentAdded}
                  onCommentDeleted={onCommentDeleted}
                />
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Visor Lightbox a Pantalla Completa */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          >
            <div className="w-full max-w-lg flex items-center justify-between text-white mb-3">
              <span className="text-xs font-serif truncate pr-3">
                {lightbox.title} ({lightbox.index + 1}/{lightbox.urls.length})
              </span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-2 rounded-full bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg flex items-center justify-center"
            >
              {isVideoMediaUrl(lightbox.urls[lightbox.index]) ? (
                <video
                  key={lightbox.urls[lightbox.index]}
                  src={lightbox.urls[lightbox.index]}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[76dvh] w-full rounded-2xl bg-black shadow-2xl"
                />
              ) : (
                <img
                  src={lightbox.urls[lightbox.index]}
                  alt={lightbox.title}
                  className="max-h-[76dvh] w-auto rounded-2xl object-contain shadow-2xl"
                />
              )}

              {lightbox.urls.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index:
                                (prev.index - 1 + prev.urls.length) %
                                prev.urls.length,
                            }
                          : null
                      )
                    }
                    className="absolute left-2 p-2.5 rounded-full bg-black/55 text-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index + 1) % prev.urls.length,
                            }
                          : null
                      )
                    }
                    className="absolute right-2 p-2.5 rounded-full bg-black/55 text-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
