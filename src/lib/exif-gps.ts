import exifr from 'exifr';

export interface PhotoGpsCoordinates {
  latitude: number;
  longitude: number;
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
