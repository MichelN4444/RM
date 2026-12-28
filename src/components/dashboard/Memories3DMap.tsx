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
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { distanceMetersBetween } from '@/lib/exif-gps';
import { isVideoMediaUrl } from '@/lib/media-upload';
import type { Memory } from '@/types/database';

// Estilo vectorial 100% gratuito con edificios 3D extruidos (OpenFreeMap Liberty)
const OPENFREEMAP_3D_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DEFAULT_CENTER: [number, number] = [-99.1676, 19.4126]; // Roma / Condesa, CDMX
const CLUSTER_SOURCE_ID = 'memories-clustered';
const CLUSTER_TRACKER_LAYER_ID = 'memories-clustered-tracker';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.js');
}

interface Memories3DMapProps {
  memories: Memory[];
  focusedMemoryId?: string | null;
  onSelectEdit: (mem: Memory) => void;
  onOpenLightbox: (urls: string[], index: number, title: string) => void;
}

function populatePinMedia(frameEl: HTMLDivElement, mem: Memory | undefined) {
  frameEl.innerHTML = '';
  const firstMedia = mem?.media_urls?.[0] || null;
  const firstIsVideo = firstMedia ? isVideoMediaUrl(firstMedia) : false;

  if (firstMedia && !firstIsVideo) {
    const img = document.createElement('img');
    img.src = firstMedia;
    img.alt = mem?.title || 'Recuerdo';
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
}

export function Memories3DMap({
  memories,
  focusedMemoryId = null,
  onSelectEdit,
  onOpenLightbox,
}: Memories3DMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const activeMarkersRef = useRef<
    Map<string, { marker: maplibregl.Marker; el: HTMLDivElement }>
  >(new Map());

  const [is3DMode, setIs3DMode] = useState(true);
  const is3DModeRef = useRef(true);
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

  const memoriesById = useMemo(() => {
    const map = new Map<string, Memory>();
    for (const m of pinnedMemories) map.set(m.id, m);
    return map;
  }, [pinnedMemories]);

  const memoriesByIdRef = useRef<Map<string, Memory>>(memoriesById);
  useEffect(() => {
    memoriesByIdRef.current = memoriesById;
  }, [memoriesById]);

  useEffect(() => {
    is3DModeRef.current = is3DMode;
  }, [is3DMode]);

  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(
    focusedMemoryId || pinnedMemories[0]?.id || null
  );
  const selectedMemoryIdRef = useRef<string | null>(selectedMemoryId);
  useEffect(() => {
    selectedMemoryIdRef.current = selectedMemoryId;
  }, [selectedMemoryId]);

  // Cuando varios recuerdos están exactamente en el mismo lugar (ej. "Casa de Michel"),
  // permitimos navegar entre todos ellos directamente desde la tarjeta flotante.
  const [sameSpotStack, setSameSpotStack] = useState<Memory[]>([]);

  const selectedMemory = useMemo(
    () => pinnedMemories.find((m) => m.id === selectedMemoryId) || null,
    [pinnedMemories, selectedMemoryId]
  );

  const geojsonData = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: pinnedMemories.map((m) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [m.longitude as number, m.latitude as number] as [
            number,
            number
          ],
        },
        properties: {
          memoryId: m.id,
        },
      })),
    }),
    [pinnedMemories]
  );

  useEffect(() => {
    if (focusedMemoryId) {
      setSelectedMemoryId(focusedMemoryId);
      setSameSpotStack([]);
    }
  }, [focusedMemoryId]);

  const flyToMemory = (mem: Memory, use3D = is3DModeRef.current) => {
    const map = mapRef.current;
    if (
      !map ||
      typeof mem.longitude !== 'number' ||
      typeof mem.latitude !== 'number'
    ) {
      return;
    }
    map.flyTo({
      center: [mem.longitude, mem.latitude],
      zoom: 16.4,
      pitch: use3D ? 56 : 0,
      bearing: use3D ? -16 : 0,
      duration: 1150,
      essential: true,
    });
  };

  const fitAllPinnedMemories = () => {
    const map = mapRef.current;
    if (!map || pinnedMemories.length === 0) return;

    if (pinnedMemories.length === 1) {
      flyToMemory(pinnedMemories[0], is3DModeRef.current);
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
      maxZoom: 15.5,
      pitch: is3DModeRef.current ? 46 : 0,
      bearing: is3DModeRef.current ? -10 : 0,
      duration: 1050,
    });
  };

  // Reconciliar pines individuales y clusters jerárquicos sin parpadeo
  const syncClusteredMarkers = () => {
    const map = mapRef.current;
    if (!map || !map.getSource(CLUSTER_SOURCE_ID) || !map.isSourceLoaded(CLUSTER_SOURCE_ID)) {
      return;
    }

    const features = map.querySourceFeatures(CLUSTER_SOURCE_ID);
    const seenKeys = new Set<string>();
    const nextMarkers = new Map<
      string,
      { marker: maplibregl.Marker; el: HTMLDivElement }
    >();

    const source = map.getSource(CLUSTER_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    for (const feat of features) {
      if (feat.geometry.type !== 'Point') continue;
      const coords = feat.geometry.coordinates as [number, number];
      const props = (feat.properties || {}) as {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
        memoryId?: string;
      };

      const isCluster = Boolean(props.cluster && props.cluster_id !== undefined);
      const key = isCluster
        ? `cluster-${props.cluster_id}-${props.point_count || 2}`
        : `mem-${props.memoryId}`;

      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);

      const existing = activeMarkersRef.current.get(key);
      if (existing) {
        existing.marker.setLngLat(coords);
        if (!isCluster) {
          if (props.memoryId === selectedMemoryIdRef.current) {
            existing.el.classList.add('is-active');
          } else {
            existing.el.classList.remove('is-active');
          }
        }
        nextMarkers.set(key, existing);
        continue;
      }

      if (isCluster && props.cluster_id !== undefined) {
        const clusterId = props.cluster_id;
        const pointCount = props.point_count || 2;

        const pinEl = document.createElement('div');
        pinEl.className = 'nh-map-pin is-cluster';
        pinEl.setAttribute('role', 'button');
        pinEl.setAttribute('aria-label', `${pointCount} recuerdos agrupados`);

        const innerEl = document.createElement('div');
        innerEl.className = 'nh-map-pin-inner';

        const frameEl = document.createElement('div');
        frameEl.className = 'nh-map-pin-frame';
        populatePinMedia(frameEl, undefined);

        const badgeEl = document.createElement('span');
        badgeEl.className = 'nh-map-cluster-badge';
        badgeEl.textContent = String(pointCount);

        const tailEl = document.createElement('div');
        tailEl.className = 'nh-map-pin-tail';

        const labelEl = document.createElement('span');
        labelEl.className = 'nh-map-pin-label';
        labelEl.textContent = `${pointCount} recuerdos`;

        innerEl.appendChild(badgeEl);
        innerEl.appendChild(frameEl);
        innerEl.appendChild(tailEl);
        innerEl.appendChild(labelEl);
        pinEl.appendChild(innerEl);

        // Cargar portada representativa de uno de los recuerdos del grupo
        if (source) {
          source
            .getClusterLeaves(clusterId, 10, 0)
            .then((leaves) => {
              const leafMems = leaves
                .map((l) =>
                  memoriesByIdRef.current.get(
                    String((l.properties as { memoryId?: string })?.memoryId || '')
                  )
                )
                .filter((m): m is Memory => Boolean(m));

              const withPhoto =
                leafMems.find((m) => m.media_urls && m.media_urls.length > 0) ||
                leafMems[0];
              if (withPhoto) {
                populatePinMedia(frameEl, withPhoto);
                // Si todos los recuerdos del cluster comparten exactamente la misma etiqueta, mostrarla
                const uniqueLabels = Array.from(
                  new Set(
                    leafMems
                      .map((m) => m.location?.trim())
                      .filter((v): v is string => Boolean(v))
                  )
                );
                if (uniqueLabels.length === 1) {
                  labelEl.textContent = `${uniqueLabels[0]} (${pointCount})`;
                }
              }
            })
            .catch(() => {});
        }

        pinEl.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!source) return;

          try {
            const [expansionZoom, leaves] = await Promise.all([
              source.getClusterExpansionZoom(clusterId),
              source.getClusterLeaves(clusterId, 25, 0),
            ]);

            const leafMems = leaves
              .map((l) =>
                memoriesByIdRef.current.get(
                  String((l.properties as { memoryId?: string })?.memoryId || '')
                )
              )
              .filter((m): m is Memory => Boolean(m));

            // Verificar si todos los recuerdos están prácticamente en el mismo punto (ej. misma casa)
            let maxSpreadMeters = 0;
            if (leafMems.length > 1) {
              const first = leafMems[0];
              for (const other of leafMems.slice(1)) {
                if (
                  typeof first.latitude === 'number' &&
                  typeof first.longitude === 'number' &&
                  typeof other.latitude === 'number' &&
                  typeof other.longitude === 'number'
                ) {
                  const d = distanceMetersBetween(
                    first.latitude,
                    first.longitude,
                    other.latitude,
                    other.longitude
                  );
                  if (d > maxSpreadMeters) maxSpreadMeters = d;
                }
              }
            }

            if (leafMems.length > 0 && (maxSpreadMeters < 35 || expansionZoom > 17)) {
              setSameSpotStack(leafMems);
              setSelectedMemoryId(leafMems[0].id);
              map.flyTo({
                center: coords,
                zoom: Math.max(map.getZoom(), 16.4),
                pitch: is3DModeRef.current ? 56 : 0,
                duration: 950,
              });
            } else {
              setSameSpotStack([]);
              map.flyTo({
                center: coords,
                zoom: Math.min(Math.max(expansionZoom + 0.6, map.getZoom() + 2), 16.4),
                pitch: is3DModeRef.current ? 50 : 0,
                duration: 950,
              });
            }
          } catch {
            map.flyTo({
              center: coords,
              zoom: Math.min(map.getZoom() + 2.5, 16),
              duration: 800,
            });
          }
        });

        const marker = new maplibregl.Marker({
          element: pinEl,
          anchor: 'bottom',
          pitchAlignment: 'viewport',
          rotationAlignment: 'viewport',
        })
          .setLngLat(coords)
          .addTo(map);

        nextMarkers.set(key, { marker, el: pinEl });
      } else if (props.memoryId) {
        const mem = memoriesByIdRef.current.get(props.memoryId);
        if (!mem) continue;

        const pinEl = document.createElement('div');
        pinEl.className = `nh-map-pin ${
          mem.id === selectedMemoryIdRef.current ? 'is-active' : ''
        }`;
        pinEl.setAttribute('role', 'button');
        pinEl.setAttribute('aria-label', mem.title);

        const innerEl = document.createElement('div');
        innerEl.className = 'nh-map-pin-inner';

        const frameEl = document.createElement('div');
        frameEl.className = 'nh-map-pin-frame';
        populatePinMedia(frameEl, mem);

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
          setSameSpotStack([]);
          setSelectedMemoryId(mem.id);
          flyToMemory(mem, is3DModeRef.current);
        });

        const marker = new maplibregl.Marker({
          element: pinEl,
          anchor: 'bottom',
          pitchAlignment: 'viewport',
          rotationAlignment: 'viewport',
        })
          .setLngLat([mem.longitude as number, mem.latitude as number])
          .addTo(map);

        nextMarkers.set(key, { marker, el: pinEl });
      }
    }

    // Remover marcadores que salieron de pantalla o se fusionaron en un cluster
    activeMarkersRef.current.forEach(({ marker }, key) => {
      if (!nextMarkers.has(key)) {
        marker.remove();
      }
    });

    activeMarkersRef.current = nextMarkers;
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
      zoom: initialTarget ? 15.6 : 14.2,
      pitch: 54,
      bearing: -16,
      maxPitch: 70,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      'top-right'
    );

    map.on('load', () => {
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
        // Ignorar si GPU no soporta sky
      }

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

      // Fuente GeoJSON con agrupamiento jerárquico nativo (barrio -> ciudad -> estado -> país)
      map.addSource(CLUSTER_SOURCE_ID, {
        type: 'geojson',
        data: geojsonData,
        cluster: true,
        clusterRadius: 62,
        clusterMaxZoom: 15,
      });

      // Capa rastreadora invisible para que MapLibre evalúe clusters en cada zoom/paneo
      map.addLayer({
        id: CLUSTER_TRACKER_LAYER_ID,
        type: 'circle',
        source: CLUSTER_SOURCE_ID,
        paint: {
          'circle-radius': 1,
          'circle-opacity': 0,
        },
      });

      map.on('render', syncClusteredMarkers);
      map.on('moveend', syncClusteredMarkers);
      map.on('zoomend', syncClusteredMarkers);
      map.on('sourcedata', (e) => {
        if (e.sourceId === CLUSTER_SOURCE_ID && e.isSourceLoaded) {
          syncClusteredMarkers();
        }
      });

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
      activeMarkersRef.current.forEach(({ marker }) => marker.remove());
      activeMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualizar GeoJSON cuando cambian las memorias con coordenadas
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const source = map.getSource(CLUSTER_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      // Limpiar marcadores previos para refrescar fotos/etiquetas editadas
      activeMarkersRef.current.forEach(({ marker }) => marker.remove());
      activeMarkersRef.current.clear();
      source.setData(geojsonData);
    }

    if (focusedMemoryId) {
      const target = pinnedMemories.find((m) => m.id === focusedMemoryId);
      if (target) flyToMemory(target, is3DModeRef.current);
    } else if (pinnedMemories.length > 1) {
      fitAllPinnedMemories();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, geojsonData]);

  // Actualizar estado visual activo al seleccionar otra memoria
  useEffect(() => {
    activeMarkersRef.current.forEach(({ el }, key) => {
      if (key === `mem-${selectedMemoryId}`) {
        el.classList.add('is-active');
      } else if (key.startsWith('mem-')) {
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

  const stackIndex =
    sameSpotStack.length > 1 && selectedMemory
      ? Math.max(
          0,
          sameSpotStack.findIndex((m) => m.id === selectedMemory.id)
        )
      : -1;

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
                  setSameSpotStack([]);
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
              className="absolute inset-x-3 sm:inset-x-4 bottom-3 sm:bottom-4 z-20 max-w-md mx-auto rounded-[24px] bg-white/95 backdrop-blur-xl border border-white shadow-2xl p-3.5 space-y-2.5"
            >
              {/* Barra de navegación si hay varios recuerdos en el mismo punto */}
              {sameSpotStack.length > 1 && stackIndex >= 0 && (
                <div className="flex items-center justify-between text-[11px] bg-nh-surface px-2.5 py-1 rounded-xl">
                  <span className="font-semibold text-nh-primary">
                    {sameSpotStack.length} recuerdos en este lugar ({stackIndex + 1}
                    /{sameSpotStack.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const prevIdx =
                          (stackIndex - 1 + sameSpotStack.length) %
                          sameSpotStack.length;
                        setSelectedMemoryId(sameSpotStack[prevIdx].id);
                      }}
                      className="p-1 rounded-lg bg-white text-nh-ink border border-nh-border-strong"
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (stackIndex + 1) % sameSpotStack.length;
                        setSelectedMemoryId(sameSpotStack[nextIdx].id);
                      }}
                      className="p-1 rounded-lg bg-white text-nh-ink border border-nh-border-strong"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3.5">
                {/* Miniatura de foto o video */}
                {selectedMemory.media_urls &&
                selectedMemory.media_urls.length > 0 ? (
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
                      onClick={() => {
                        setSelectedMemoryId(null);
                        setSameSpotStack([]);
                      }}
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
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
