'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  MapPin,
  Search,
  LocateFixed,
  Loader2,
  X,
  Camera,
  Map as MapIcon,
  Check,
  Tag,
  BookmarkPlus,
} from 'lucide-react';
import {
  reverseGeocodeAction,
  searchPlacesAction,
  type PlaceSuggestion,
} from '@/app/actions/couple-actions';
import { findMatchingSavedPlace } from '@/lib/exif-gps';
import type { SavedPlaceLabel } from '@/types/database';

const OPENFREEMAP_3D_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DEFAULT_CENTER: [number, number] = [-99.1676, 19.4126];

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.js');
}

interface LocationPicker3DProps {
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  exifDetectedNotice: string | null;
  savedPlaces: SavedPlaceLabel[];
  ownSavedPlaceIds: Set<string>;
  onSavePlaceLabel: (place: SavedPlaceLabel) => void;
  onDeletePlaceLabel: (placeId: string) => void;
  onChange: (next: {
    locationName: string;
    latitude: number | null;
    longitude: number | null;
  }) => void;
}

function pickPlaceEmoji(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('casa') || lower.includes('depa') || lower.includes('hogar')) {
    return '🏠';
  }
  if (lower.includes('café') || lower.includes('cafe') || lower.includes('starbucks')) {
    return '☕';
  }
  if (lower.includes('parque') || lower.includes('bosque')) return '🌳';
  if (lower.includes('playa') || lower.includes('mar')) return '🏖️';
  if (lower.includes('cine')) return '🎬';
  if (lower.includes('escuela') || lower.includes('uni') || lower.includes('facultad')) {
    return '🎓';
  }
  if (lower.includes('trabajo') || lower.includes('oficina')) return '💼';
  return '📍';
}

export function LocationPicker3D({
  locationName,
  latitude,
  longitude,
  exifDetectedNotice,
  savedPlaces,
  ownSavedPlaceIds,
  onSavePlaceLabel,
  onDeletePlaceLabel,
  onChange,
}: LocationPicker3DProps) {
  const [showMiniMap, setShowMiniMap] = useState<boolean>(
    Boolean(latitude !== null && longitude !== null)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [justSavedTag, setJustSavedTag] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const searchReqIdRef = useRef(0);
  const savedPlacesRef = useRef<SavedPlaceLabel[]>(savedPlaces);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    savedPlacesRef.current = savedPlaces;
  }, [savedPlaces]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Abrir automáticamente el mini-mapa 3D cuando llega una coordenada (ej. detectada desde foto EXIF)
  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      setShowMiniMap(true);
    }
  }, [latitude, longitude]);

  // Buscador de direcciones/lugares separado de la etiqueta de visualización
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3 || !showDropdown) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await searchPlacesAction(q);
        if (searchReqIdRef.current !== reqId) return;
        setSuggestions(res.results || []);
      } catch {
        if (searchReqIdRef.current === reqId) setSuggestions([]);
      } finally {
        if (searchReqIdRef.current === reqId) setIsSearching(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery, showDropdown]);

  // Resuelve nombre: primero intenta coincidir con una etiqueta guardada (ej. "Casa de Michel")
  const resolveLabelForCoords = async (lat: number, lng: number) => {
    const known = findMatchingSavedPlace(lat, lng, savedPlacesRef.current);
    if (known) return known.label;
    const rev = await reverseGeocodeAction(lat, lng);
    return rev.placeName || 'Ubicación marcada';
  };

  // Inicializar mini-mapa 3D interactivo cuando está desplegado
  useEffect(() => {
    if (!showMiniMap || !mapContainerRef.current || mapRef.current) return;

    const startLng = longitude ?? DEFAULT_CENTER[0];
    const startLat = latitude ?? DEFAULT_CENTER[1];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OPENFREEMAP_3D_STYLE,
      center: [startLng, startLat],
      zoom: latitude !== null ? 16 : 13.5,
      pitch: 50,
      bearing: -12,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right'
    );

    const markerColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--nh-primary')
        .trim() || '#8C4A52';

    const attachDragHandler = (m: maplibregl.Marker) => {
      m.on('dragend', async () => {
        const pos = m.getLngLat();
        const fixedLat = Number(pos.lat.toFixed(6));
        const fixedLng = Number(pos.lng.toFixed(6));
        const resolvedName = await resolveLabelForCoords(fixedLat, fixedLng);
        onChangeRef.current({
          locationName: resolvedName,
          latitude: fixedLat,
          longitude: fixedLng,
        });
      });
    };

    const placeOrMovePin = async (lng: number, lat: number) => {
      const fixedLat = Number(lat.toFixed(6));
      const fixedLng = Number(lng.toFixed(6));

      if (!markerRef.current) {
        const m = new maplibregl.Marker({
          color: markerColor,
          draggable: true,
        })
          .setLngLat([fixedLng, fixedLat])
          .addTo(map);
        attachDragHandler(m);
        markerRef.current = m;
      } else {
        markerRef.current.setLngLat([fixedLng, fixedLat]);
      }

      map.flyTo({
        center: [fixedLng, fixedLat],
        zoom: Math.max(map.getZoom(), 15.8),
        pitch: 52,
        duration: 700,
      });

      const resolvedName = await resolveLabelForCoords(fixedLat, fixedLng);
      onChangeRef.current({
        locationName: resolvedName,
        latitude: fixedLat,
        longitude: fixedLng,
      });
    };

    if (latitude !== null && longitude !== null) {
      const m = new maplibregl.Marker({
        color: markerColor,
        draggable: true,
      })
        .setLngLat([longitude, latitude])
        .addTo(map);
      attachDragHandler(m);
      markerRef.current = m;
    }

    map.on('load', () => {
      map.resize();
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      placeOrMovePin(e.lngLat.lng, e.lngLat.lat);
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
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMiniMap]);

  // Mover el pin del mini-mapa cuando cambian las coordenadas desde buscador, GPS, etiqueta o foto EXIF
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude !== null && longitude !== null) {
      if (!markerRef.current) {
        const activeColor =
          getComputedStyle(document.documentElement)
            .getPropertyValue('--nh-primary')
            .trim() || '#8C4A52';
        const m = new maplibregl.Marker({
          color: activeColor,
          draggable: true,
        })
          .setLngLat([longitude, latitude])
          .addTo(map);

        m.on('dragend', async () => {
          const pos = m.getLngLat();
          const fixedLat = Number(pos.lat.toFixed(6));
          const fixedLng = Number(pos.lng.toFixed(6));
          const resolvedName = await resolveLabelForCoords(fixedLat, fixedLng);
          onChangeRef.current({
            locationName: resolvedName,
            latitude: fixedLat,
            longitude: fixedLng,
          });
        });

        markerRef.current = m;
      } else {
        markerRef.current.setLngLat([longitude, latitude]);
      }

      map.flyTo({
        center: [longitude, latitude],
        zoom: 16,
        pitch: 52,
        duration: 850,
      });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  const handleUseCurrentGps = () => {
    setGpsError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Tu navegador no permite obtener la ubicación actual.');
      return;
    }

    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setShowMiniMap(true);
        const resolvedName = await resolveLabelForCoords(lat, lng);
        onChange({
          locationName: resolvedName,
          latitude: lat,
          longitude: lng,
        });
        setIsLocatingGps(false);
      },
      () => {
        setGpsError(
          'No se pudo acceder al GPS. Permite ubicación o busca la dirección abajo.'
        );
        setIsLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePickSuggestion = (sug: PlaceSuggestion) => {
    setShowDropdown(false);
    setSuggestions([]);
    setSearchQuery('');
    setShowMiniMap(true);

    const known = findMatchingSavedPlace(
      sug.latitude,
      sug.longitude,
      savedPlaces
    );
    onChange({
      locationName:
        known?.label ||
        (sug.subtitle
          ? `${sug.label}, ${sug.subtitle.split(',')[0]}`
          : sug.label),
      latitude: sug.latitude,
      longitude: sug.longitude,
    });
  };

  const handleSaveCurrentAsTag = () => {
    const cleanLabel = locationName.trim();
    if (!cleanLabel || latitude === null || longitude === null) return;

    onSavePlaceLabel({
      id: `place-${Date.now()}`,
      label: cleanLabel,
      latitude,
      longitude,
      emoji: pickPlaceEmoji(cleanLabel),
    });

    setJustSavedTag(true);
    setTimeout(() => setJustSavedTag(false), 2200);
  };

  const hasPin = latitude !== null && longitude !== null;
  const alreadySavedExact =
    hasPin &&
    savedPlaces.some(
      (p) =>
        p.label.toLowerCase() === locationName.trim().toLowerCase() &&
        Math.abs(p.latitude - (latitude ?? 0)) < 0.002 &&
        Math.abs(p.longitude - (longitude ?? 0)) < 0.002
    );

  return (
    <div className="space-y-3 rounded-2xl bg-nh-bg/80 p-3.5 border border-nh-border-strong">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-nh-ink inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-nh-primary" />
          <span>Ubicación y etiqueta para el Mapa 3D</span>
        </span>

        {hasPin && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
            <Check className="w-3 h-3" />
            Pin fijado
          </span>
        )}
      </div>

      {/* Etiquetas de lugares guardados (ej. "Casa de Michel", "Casa de Renata") en 1 toque */}
      {savedPlaces.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-nh-muted block">
            Lugares guardados con etiqueta
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {savedPlaces.map((place) => {
              const isSelected =
                hasPin &&
                locationName.trim().toLowerCase() ===
                  place.label.toLowerCase();
              const canDelete = ownSavedPlaceIds.has(place.id);
              return (
                <div
                  key={place.id}
                  className={`inline-flex items-center rounded-full border text-[11px] font-semibold transition-all overflow-hidden ${
                    isSelected
                      ? 'bg-nh-primary text-white border-nh-primary shadow-2xs'
                      : 'bg-white text-nh-ink border-nh-border-strong hover:border-nh-primary/45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowMiniMap(true);
                      onChange({
                        locationName: place.label,
                        latitude: place.latitude,
                        longitude: place.longitude,
                      });
                    }}
                    className="inline-flex items-center gap-1 pl-2.5 pr-2 py-1"
                  >
                    <span>{place.emoji || '📍'}</span>
                    <span>{place.label}</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeletePlaceLabel(place.id)}
                      aria-label={`Quitar etiqueta ${place.label}`}
                      className={`pr-2 pl-0.5 py-1 opacity-70 hover:opacity-100 ${
                        isSelected ? 'text-white' : 'text-nh-muted'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Aviso si la ubicación se extrajo automáticamente de los metadatos GPS de la foto */}
      {exifDetectedNotice && (
        <div className="px-3 py-2 rounded-xl bg-nh-primary/10 border border-nh-primary/25 text-[11px] font-medium text-nh-primary flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>{exifDetectedNotice}</span>
        </div>
      )}

      {/* Campo 1: Etiqueta / Nombre personalizado que se mostrará (NO altera las coordenadas) */}
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-nh-muted-dark block">
          Nombre o etiqueta para mostrar (puedes cambiar la calle por ej. “Casa
          de Michel”)
        </label>
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Tag className="w-3.5 h-3.5 text-nh-primary absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Ej. Casa de Michel, Casa de Renata, Nuestro café..."
              value={locationName}
              onChange={(e) =>
                onChange({
                  locationName: e.target.value,
                  latitude,
                  longitude,
                })
              }
              className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border border-nh-border-strong text-xs font-medium text-nh-ink focus:outline-none focus:border-nh-primary"
            />
          </div>

          {hasPin && locationName.trim() && !alreadySavedExact && (
            <button
              type="button"
              onClick={handleSaveCurrentAsTag}
              title="Guardar este punto y etiqueta para reutilizarlo siempre"
              className="px-3 py-2.5 rounded-2xl bg-nh-primary text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 shadow-2xs hover:bg-nh-primary-hover transition-colors"
            >
              {justSavedTag ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardada</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Guardar etiqueta</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Campo 2: Buscador de dirección/lugar en OpenStreetMap para ubicar el pin */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-nh-muted absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Buscar calle, parque o café en el mapa..."
          value={searchQuery}
          onFocus={() => setShowDropdown(true)}
          onChange={(e) => {
            setShowDropdown(true);
            setSearchQuery(e.target.value);
          }}
          className="w-full pl-9 pr-9 py-2.5 rounded-2xl bg-white/85 border border-nh-border text-xs focus:outline-none focus:border-nh-primary"
        />
        {isSearching && (
          <Loader2 className="w-3.5 h-3.5 text-nh-primary animate-spin absolute right-3 top-3" />
        )}

        {/* Sugerencias desplegables */}
        {showDropdown && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-11 z-30 rounded-2xl bg-white border border-nh-border-strong shadow-xl overflow-hidden divide-y divide-nh-border">
            {suggestions.map((sug, idx) => (
              <button
                key={`${sug.latitude}-${sug.longitude}-${idx}`}
                type="button"
                onClick={() => handlePickSuggestion(sug)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-nh-surface flex items-start gap-2 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-nh-primary shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-nh-ink truncate">
                    {sug.label}
                  </p>
                  {sug.subtitle && (
                    <p className="text-[10px] text-nh-muted truncate">
                      {sug.subtitle}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Botones: Mi ubicación actual + Mini-Mapa 3D */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={isLocatingGps}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-nh-surface border border-nh-border-strong text-[11px] font-semibold text-nh-ink transition-colors disabled:opacity-60"
        >
          {isLocatingGps ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-nh-primary" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5 text-nh-primary" />
          )}
          <span>Mi ubicación actual</span>
        </button>

        <button
          type="button"
          onClick={() => setShowMiniMap((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
            showMiniMap
              ? 'bg-nh-primary text-white border-nh-primary'
              : 'bg-white hover:bg-nh-surface text-nh-ink border-nh-border-strong'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>{showMiniMap ? 'Ocultar mapa 3D' : 'Elegir en mapa 3D'}</span>
        </button>

        {hasPin && (
          <button
            type="button"
            onClick={() =>
              onChange({
                locationName,
                latitude: null,
                longitude: null,
              })
            }
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <X className="w-3 h-3" />
            <span>Quitar pin</span>
          </button>
        )}
      </div>

      {gpsError && (
        <p className="text-[11px] text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
          {gpsError}
        </p>
      )}

      {/* Mini-Mapa 3D interactivo para tocar o arrastrar el pin exacto */}
      {showMiniMap && (
        <div className="space-y-1.5">
          <div className="relative h-56 rounded-2xl overflow-hidden border border-nh-border-strong bg-[#e9edf2]">
            <div ref={mapContainerRef} className="w-full h-full" />
            <span className="pointer-events-none absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-medium backdrop-blur-xs">
              Toca el mapa o arrastra el pin al lugar exacto
            </span>
          </div>
          {hasPin && (
            <p className="text-[10px] text-nh-muted font-mono">
              GPS: {latitude?.toFixed(5)}, {longitude?.toFixed(5)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
