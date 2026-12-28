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
} from 'lucide-react';
import {
  reverseGeocodeAction,
  searchPlacesAction,
  type PlaceSuggestion,
} from '@/app/actions/couple-actions';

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
  onChange: (next: {
    locationName: string;
    latitude: number | null;
    longitude: number | null;
  }) => void;
}

export function LocationPicker3D({
  locationName,
  latitude,
  longitude,
  exifDetectedNotice,
  onChange,
}: LocationPicker3DProps) {
  const [showMiniMap, setShowMiniMap] = useState<boolean>(
    Boolean(latitude !== null && longitude !== null)
  );
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const searchReqIdRef = useRef(0);
  const skipNextSearchRef = useRef(false);

  // Abrir automáticamente el mini-mapa 3D cuando llega una coordenada (ej. detectada desde foto EXIF)
  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      setShowMiniMap(true);
    }
  }, [latitude, longitude]);

  // Buscador de lugares (Photon / Nominatim, 100% gratis)
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const q = locationName.trim();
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
    }, 420);

    return () => clearTimeout(timer);
  }, [locationName, showDropdown]);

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

        m.on('dragend', async () => {
          const pos = m.getLngLat();
          const rev = await reverseGeocodeAction(pos.lat, pos.lng);
          skipNextSearchRef.current = true;
          onChange({
            locationName: rev.placeName || locationName || 'Ubicación marcada',
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        });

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

      const rev = await reverseGeocodeAction(fixedLat, fixedLng);
      skipNextSearchRef.current = true;
      onChange({
        locationName: rev.placeName || locationName || 'Ubicación marcada',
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

      m.on('dragend', async () => {
        const pos = m.getLngLat();
        const rev = await reverseGeocodeAction(pos.lat, pos.lng);
        skipNextSearchRef.current = true;
        onChange({
          locationName: rev.placeName || locationName || 'Ubicación marcada',
          latitude: Number(pos.lat.toFixed(6)),
          longitude: Number(pos.lng.toFixed(6)),
        });
      });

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

  // Mover el pin del mini-mapa cuando cambian las coordenadas desde buscador, GPS o foto EXIF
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
          const rev = await reverseGeocodeAction(pos.lat, pos.lng);
          skipNextSearchRef.current = true;
          onChange({
            locationName: rev.placeName || locationName || 'Ubicación marcada',
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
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
        const rev = await reverseGeocodeAction(lat, lng);
        skipNextSearchRef.current = true;
        onChange({
          locationName: rev.placeName || 'Mi ubicación actual',
          latitude: lat,
          longitude: lng,
        });
        setIsLocatingGps(false);
      },
      () => {
        setGpsError(
          'No se pudo acceder al GPS. Permite ubicación o busca el lugar arriba.'
        );
        setIsLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePickSuggestion = (sug: PlaceSuggestion) => {
    skipNextSearchRef.current = true;
    setShowDropdown(false);
    setSuggestions([]);
    setShowMiniMap(true);
    onChange({
      locationName: sug.subtitle ? `${sug.label}, ${sug.subtitle.split(',')[0]}` : sug.label,
      latitude: sug.latitude,
      longitude: sug.longitude,
    });
  };

  const hasPin = latitude !== null && longitude !== null;

  return (
    <div className="space-y-2.5 rounded-2xl bg-nh-bg/80 p-3.5 border border-nh-border-strong">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-nh-ink inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-nh-primary" />
          <span>Ubicación para el Mapa 3D</span>
        </span>

        {hasPin && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
            <Check className="w-3 h-3" />
            Pin listo
          </span>
        )}
      </div>

      {/* Aviso si la ubicación se extrajo automáticamente de los metadatos GPS de la foto */}
      {exifDetectedNotice && (
        <div className="px-3 py-2 rounded-xl bg-nh-primary/10 border border-nh-primary/25 text-[11px] font-medium text-nh-primary flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>{exifDetectedNotice}</span>
        </div>
      )}

      {/* Forma 2: Buscador inteligente de lugares */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-nh-primary absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Buscar café, parque, ciudad o escribir lugar..."
          value={locationName}
          onFocus={() => setShowDropdown(true)}
          onChange={(e) => {
            setShowDropdown(true);
            onChange({
              locationName: e.target.value,
              latitude,
              longitude,
            });
          }}
          className="w-full pl-9 pr-9 py-2.5 rounded-2xl bg-white border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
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

      {/* Forma 3: Botones Mi ubicación actual + Elegir en Mapa 3D */}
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
