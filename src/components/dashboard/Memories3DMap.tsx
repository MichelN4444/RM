'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Box,
  Compass,
  Maximize2,
  Pencil,
  X,
  Film,
  Sparkles,
  Calendar,
  Images,
} from 'lucide-react';
import { isVideoMediaUrl } from '@/lib/media-upload';
import type { Memory } from '@/types/database';

// Estilo vectorial 100% gratuito con edificios 3D extruidos (OpenFreeMap Liberty)
const OPENFREEMAP_3D_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DEFAULT_CENTER: [number, number] = [-99.1676, 19.4126]; // Roma / Condesa, CDMX

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.js');
}

interface Memories3DMapProps {
  memories: Memory[];
  focusedMemoryId?: string | null;
  onSelectEdit: (mem: Memory) => void;
  onOpenLightbox: (urls: string[], index: number, title: string) => void;
}

export function Memories3DMap({
  memories,
  focusedMemoryId = null,
  onSelectEdit,
  onOpenLightbox,
}: Memories3DMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLDivElement }>>(
    new Map()
  );

  const [is3DMode, setIs3DMode] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  const pinnedMemories = useMemo(
    () =>
      memories.filter(
        (m) =>
          typeof m.latitude === 'number' &&
          typeof m.longitude === 'number' &&
          Number.isFinite(m.latitude) &&
          Number.isFinite(m.longitude)
      ),
    [memories]
  );

  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(
    focusedMemoryId || pinnedMemories[0]?.id || null
  );

  const selectedMemory = useMemo(
    () => pinnedMemories.find((m) => m.id === selectedMemoryId) || null,
    [pinnedMemories, selectedMemoryId]
  );

  // Sincronizar si el usuario hizo clic en la ubicación de una tarjeta específica
  useEffect(() => {
    if (focusedMemoryId) {
      setSelectedMemoryId(focusedMemoryId);
    }
  }, [focusedMemoryId]);

  const flyToMemory = (mem: Memory, use3D = is3DMode) => {
    const map = mapRef.current;
    if (!map || typeof mem.longitude !== 'number' || typeof mem.latitude !== 'number') {
      return;
    }
    map.flyTo({
      center: [mem.longitude, mem.latitude],
      zoom: 16.4,
      pitch: use3D ? 58 : 0,
      bearing: use3D ? -18 : 0,
      duration: 1250,
      essential: true,
    });
  };

  const fitAllPinnedMemories = () => {
    const map = mapRef.current;
    if (!map || pinnedMemories.length === 0) return;

    if (pinnedMemories.length === 1) {
      flyToMemory(pinnedMemories[0], is3DMode);
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const m of pinnedMemories) {
      if (typeof m.longitude === 'number' && typeof m.latitude === 'number') {
        bounds.extend([m.longitude, m.latitude]);
      }
    }
    map.fitBounds(bounds, {
      padding: { top: 80, bottom: 130, left: 55, right: 55 },
      maxZoom: 16,
      pitch: is3DMode ? 50 : 0,
      bearing: is3DMode ? -12 : 0,
      duration: 1100,
    });
  };

  // Inicializar instancia de MapLibre GL 3D
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialTarget =
      pinnedMemories.find((m) => m.id === focusedMemoryId) || pinnedMemories[0];

    const startCenter: [number, number] =
      initialTarget &&
      typeof initialTarget.longitude === 'number' &&
      typeof initialTarget.latitude === 'number'
        ? [initialTarget.longitude, initialTarget.latitude]
        : DEFAULT_CENTER;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OPENFREEMAP_3D_STYLE,
      center: startCenter,
      zoom: initialTarget ? 15.8 : 14.8,
      pitch: 55,
      bearing: -16,
      maxPitch: 70,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      'top-right'
    );

    map.on('load', () => {
      // Añadir cielo atmosférico suave si el estilo lo soporta
      try {
        map.setSky({
          'sky-color': '#cfe4f7',
          'sky-horizon-blend': 0.55,
          'horizon-color': '#faf5ef',
          'horizon-fog-blend': 0.65,
          'fog-color': '#f5efe9',
          'fog-ground-blend': 0.5,
        });
      } catch {
        // Ignorar si la GPU no soporta sky layer
      }

      // Mejorar contraste de los edificios 3D extruidos del estilo Liberty
      try {
        const layers = map.getStyle().layers || [];
        for (const layer of layers) {
          if (layer.type === 'fill-extrusion') {
            map.setPaintProperty(layer.id, 'fill-extrusion-opacity', 0.88);
          }
        }
      } catch {
        // Ignorar
      }

      map.resize();
      setMapReady(true);
    });

    const containerEl = mapContainerRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    if (ro && containerEl) ro.observe(containerEl);

    mapRef.current = map;

    return () => {
      ro?.disconnect();
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Renderizar pines fotográficos circulares 3D en el mapa
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    for (const mem of pinnedMemories) {
      if (typeof mem.longitude !== 'number' || typeof mem.latitude !== 'number') {
        continue;
      }

      const firstMedia = mem.media_urls?.[0] || null;
      const firstIsVideo = firstMedia ? isVideoMediaUrl(firstMedia) : false;

      const pinEl = document.createElement('div');
      pinEl.className = `nh-map-pin ${
        mem.id === selectedMemoryId ? 'is-active' : ''
      }`;
      pinEl.setAttribute('role', 'button');
      pinEl.setAttribute('aria-label', mem.title);

      const innerEl = document.createElement('div');
      innerEl.className = 'nh-map-pin-inner';

      const frameEl = document.createElement('div');
      frameEl.className = 'nh-map-pin-frame';

      if (firstMedia && !firstIsVideo) {
        const img = document.createElement('img');
        img.src = firstMedia;
        img.alt = mem.title;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        frameEl.appendChild(img);
      } else if (firstMedia && firstIsVideo) {
        const vid = document.createElement('video');
        vid.src = `${firstMedia}#t=0.001`;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'metadata';
        vid.style.width = '100%';
        vid.style.height = '100%';
        vid.style.objectFit = 'cover';
        frameEl.appendChild(vid);
      } else {
        const iconSpan = document.createElement('span');
        iconSpan.textContent = '♥';
        iconSpan.style.color = '#ffffff';
        iconSpan.style.fontSize = '20px';
        frameEl.appendChild(iconSpan);
      }

      const tailEl = document.createElement('div');
      tailEl.className = 'nh-map-pin-tail';

      const labelEl = document.createElement('span');
      labelEl.className = 'nh-map-pin-label';
      labelEl.textContent = mem.location || mem.title;

      innerEl.appendChild(frameEl);
      innerEl.appendChild(tailEl);
      innerEl.appendChild(labelEl);
      pinEl.appendChild(innerEl);

      pinEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedMemoryId(mem.id);
        flyToMemory(mem, is3DMode);
      });

      const marker = new maplibregl.Marker({
        element: pinEl,
        anchor: 'bottom',
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport',
      })
        .setLngLat([mem.longitude, mem.latitude])
        .addTo(map);

      markersRef.current.set(mem.id, { marker, el: pinEl });
    }

    if (focusedMemoryId) {
      const target = pinnedMemories.find((m) => m.id === focusedMemoryId);
      if (target) flyToMemory(target, is3DMode);
    } else if (pinnedMemories.length > 1) {
      fitAllPinnedMemories();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, pinnedMemories]);

  // Actualizar clase activa cuando cambia el recuerdo seleccionado
  useEffect(() => {
    markersRef.current.forEach(({ el }, id) => {
      if (id === selectedMemoryId) {
        el.classList.add('is-active');
      } else {
        el.classList.remove('is-active');
      }
    });
  }, [selectedMemoryId]);

  const toggle3DView = () => {
    const next = !is3DMode;
    setIs3DMode(next);
    const map = mapRef.current;
    if (map) {
      map.easeTo({
        pitch: next ? 56 : 0,
        bearing: next ? -18 : 0,
        duration: 700,
      });
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Tira rápida horizontal para volar en 3D entre todos los lugares visitados */}
      {pinnedMemories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {pinnedMemories.map((mem) => {
            const active = mem.id === selectedMemoryId;
            const thumb = mem.media_urls?.[0];
            const isVid = thumb ? isVideoMediaUrl(thumb) : false;
            return (
              <button
                key={mem.id}
                type="button"
                onClick={() => {
                  setSelectedMemoryId(mem.id);
                  flyToMemory(mem, is3DMode);
                }}
                className={`shrink-0 inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-left transition-all ${
                  active
                    ? 'bg-nh-primary text-white border-nh-primary shadow-sm'
                    : 'bg-white text-nh-ink border-nh-border-strong hover:border-nh-primary/45'
                }`}
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-nh-surface shrink-0 border border-white/60 flex items-center justify-center">
                  {thumb && !isVid ? (
                    <img
                      src={thumb}
                      alt={mem.title}
                      className="w-full h-full object-cover"
                    />
                  ) : isVid ? (
                    <Film className="w-3.5 h-3.5 text-nh-primary" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 text-nh-primary" />
                  )}
                </div>
                <div className="max-w-[130px]">
                  <p className="text-[11px] font-semibold truncate leading-tight">
                    {mem.title}
                  </p>
                  <p
                    className={`text-[10px] truncate leading-tight ${
                      active ? 'text-nh-hero-tint/90' : 'text-nh-muted'
                    }`}
                  >
                    {mem.location || mem.memory_date}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Contenedor Principal del Mapa 3D Interactivo */}
      <div className="relative rounded-[28px] overflow-hidden border border-nh-border-strong shadow-[0_18px_40px_-16px_rgba(var(--nh-glow-rgb),0.28)] bg-[#e9edf2] h-[440px] sm:h-[520px] lg:h-[580px]">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Controles flotantes 3D / Ver todos arriba a la izquierda */}
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={toggle3DView}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-bold backdrop-blur-md border shadow-sm transition-all ${
              is3DMode
                ? 'bg-nh-primary text-white border-nh-primary'
                : 'bg-white/90 text-nh-ink border-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{is3DMode ? 'Vista 3D' : 'Vista 2D'}</span>
          </button>

          {pinnedMemories.length > 1 && (
            <button
              type="button"
              onClick={fitAllPinnedMemories}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/90 hover:bg-white text-nh-ink border border-white text-xs font-semibold backdrop-blur-md shadow-sm transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5 text-nh-primary" />
              <span>Ver todos ({pinnedMemories.length})</span>
            </button>
          )}
        </div>

        {/* Estado informativo si aún no hay recuerdos con coordenadas */}
        {pinnedMemories.length === 0 && (
          <div className="absolute inset-x-4 bottom-4 z-10 rounded-[24px] bg-white/94 backdrop-blur-xl p-4 border border-nh-border shadow-xl flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-nh-primary/12 text-nh-primary flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-serif font-semibold text-nh-ink">
                Su Mapa 3D de Recuerdos está listo
              </p>
              <p className="text-[11px] sm:text-xs text-nh-muted mt-0.5 leading-relaxed">
                Sube una memoria nueva o toca el lápiz en cualquier recuerdo
                anterior para añadir su ubicación (desde la foto, buscador o
                tocando el mapa) y ver sus fotos flotando en 3D.
              </p>
            </div>
          </div>
        )}

        {/* Tarjeta Flotante del Recuerdo Seleccionado */}
        <AnimatePresence>
          {selectedMemory && (
            <motion.div
              key={selectedMemory.id}
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="absolute inset-x-3 sm:inset-x-4 bottom-3 sm:bottom-4 z-20 max-w-md mx-auto rounded-[24px] bg-white/95 backdrop-blur-xl border border-white shadow-2xl p-3.5 flex items-center gap-3.5"
            >
              {/* Miniatura de foto o video */}
              {selectedMemory.media_urls && selectedMemory.media_urls.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox(
                      selectedMemory.media_urls,
                      0,
                      selectedMemory.title
                    )
                  }
                  className="relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 border border-nh-border bg-black/5 group"
                >
                  {isVideoMediaUrl(selectedMemory.media_urls[0]) ? (
                    <>
                      <video
                        src={`${selectedMemory.media_urls[0]}#t=0.001`}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-semibold inline-flex items-center gap-0.5">
                        <Film className="w-2.5 h-2.5" />
                        Video
                      </span>
                    </>
                  ) : (
                    <img
                      src={selectedMemory.media_urls[0]}
                      alt={selectedMemory.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  )}
                  {selectedMemory.media_urls.length > 1 && (
                    <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-black/65 text-white text-[9px] font-bold">
                      +{selectedMemory.media_urls.length - 1}
                    </span>
                  )}
                </button>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-nh-surface text-nh-primary flex items-center justify-center shrink-0">
                  <Sparkles className="w-6 h-6" />
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-nh-primary">
                    <Calendar className="w-3 h-3" />
                    {selectedMemory.memory_date}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMemoryId(null)}
                    aria-label="Cerrar tarjeta"
                    className="p-1 rounded-full bg-nh-surface text-nh-muted hover:text-nh-ink"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <h4 className="text-sm font-serif font-semibold text-nh-ink truncate">
                  {selectedMemory.title}
                </h4>

                {selectedMemory.location && (
                  <p className="text-[11px] text-nh-muted-dark inline-flex items-center gap-1 truncate max-w-full">
                    <MapPin className="w-3 h-3 text-nh-primary shrink-0" />
                    <span className="truncate">{selectedMemory.location}</span>
                  </p>
                )}

                <div className="flex items-center gap-1.5 pt-0.5">
                  {selectedMemory.media_urls &&
                    selectedMemory.media_urls.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(
                            selectedMemory.media_urls,
                            0,
                            selectedMemory.title
                          )
                        }
                        className="px-2.5 py-1 rounded-xl bg-nh-primary text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Images className="w-3 h-3" />
                        <span>Ver galería</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => onSelectEdit(selectedMemory)}
                    className="px-2.5 py-1 rounded-xl bg-nh-surface text-nh-primary text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-nh-surface-2"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Editar</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
