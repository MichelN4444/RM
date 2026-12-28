import exifr from 'exifr';
import type { SavedPlaceLabel } from '@/types/database';

export interface PhotoGpsCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Calcula la distancia en metros entre dos coordenadas (fórmula de Haversine).
 */
export function distanceMetersBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Si una foto o el GPS cae cerca (por defecto <= 160m) de un lugar guardado con etiqueta
 * (ej. "Casa de Michel"), devuelve esa etiqueta en lugar de mostrar la calle y número.
 */
export function findMatchingSavedPlace(
  latitude: number,
  longitude: number,
  savedPlaces: SavedPlaceLabel[],
  maxDistanceMeters = 160
): SavedPlaceLabel | null {
  let closest: SavedPlaceLabel | null = null;
  let minDist = Infinity;

  for (const place of savedPlaces) {
    const dist = distanceMetersBetween(
      latitude,
      longitude,
      place.latitude,
      place.longitude
    );
    if (dist <= maxDistanceMeters && dist < minDist) {
      minDist = dist;
      closest = place;
    }
  }

  return closest;
}

/**
 * Extrae las coordenadas GPS (EXIF) directamente del archivo original de la foto
 * en el navegador ANTES de cualquier compresión en canvas.
 * Compatible con fotos originales de iPhone (JPEG/HEIC) y Android.
 */
export async function extractGpsFromPhotoFile(
  file: File
): Promise<PhotoGpsCoordinates | null> {
  if (typeof window === 'undefined') return null;
  if (file.type.startsWith('video/')) return null;

  try {
    const gps = await exifr.gps(file);
    if (
      gps &&
      typeof gps.latitude === 'number' &&
      typeof gps.longitude === 'number' &&
      Number.isFinite(gps.latitude) &&
      Number.isFinite(gps.longitude) &&
      !(gps.latitude === 0 && gps.longitude === 0)
    ) {
      return {
        latitude: Number(gps.latitude.toFixed(6)),
        longitude: Number(gps.longitude.toFixed(6)),
      };
    }
    return null;
  } catch {
    return null;
  }
}
