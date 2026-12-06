import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export function isVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true;
  return /\.(mp4|mov|webm|m4v|ogg)$/i.test(file.name);
}

export function isVideoMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:video/')) return true;
  const pathPart = url.split('?')[0].split('#')[0];
  return /\.(mp4|mov|webm|m4v|ogg)$/i.test(pathPart);
}

/**
 * Comprime y redimensiona imágenes pesadas de iPhone/Android en el navegador
 * (máx. 1600px, JPEG 0.84). Los videos pasan intactos sin alterarse.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    isVideoFile(file) ||
    !file.type.startsWith('image/') ||
    file.type === 'image/gif'
  ) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const MAX_DIMENSION = 1600;
      let { width, height } = img;

      if (
        width <= MAX_DIMENSION &&
        height <= MAX_DIMENSION &&
        file.size < 600 * 1024
      ) {
        resolve(file);
        return;
      }

      if (width > height && width > MAX_DIMENSION) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else if (height >= width && height > MAX_DIMENSION) {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const compressed = new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
          });
          resolve(compressed);
        },
        'image/jpeg',
        0.84
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Sube fotografías optimizadas o videos cortos (hasta ~47 MB en Supabase Free Tier)
 * al bucket privado `couple-media` bajo `{relationshipId}` y genera URL firmada de 10 años.
 */
export async function uploadCoupleMedia(params: {
  file: File;
  relationshipId: string;
  folder: 'memories' | 'dates';
}): Promise<{ ok: boolean; url?: string; error?: string }> {
  const video = isVideoFile(params.file);

  // Validar límite gratuito de Supabase (~47.5 MB por archivo)
  if (params.file.size > 47.5 * 1024 * 1024) {
    return {
      ok: false,
      error:
        'El video supera los 47 MB permitidos por archivo en el plan gratuito. Recórtalo unos segundos e intenta de nuevo.',
    };
  }

  const fileToUpload = video
    ? params.file
    : await compressImageForUpload(params.file);

  if (!isSupabaseConfigured()) {
    if (video) {
      return { ok: true, url: URL.createObjectURL(fileToUpload) };
    }
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(fileToUpload);
    });
    return { ok: true, url: dataUrl };
  }

  try {
    const supabase = createClient();
    const year = new Date().getFullYear();

    // Asegurar extensión en minúsculas para detección confiable de video/foto
    const extMatch = fileToUpload.name.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch
      ? extMatch[1].toLowerCase()
      : video
      ? 'mp4'
      : 'jpg';
    const cleanStem = fileToUpload.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);

    const storagePath = `${params.relationshipId}/${params.folder}/${year}/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}_${cleanStem || 'media'}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('couple-media')
      .upload(storagePath, fileToUpload, {
        cacheControl: '31536000',
        contentType:
          fileToUpload.type || (video ? 'video/mp4' : 'image/jpeg'),
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const { data, error: signError } = await supabase.storage
      .from('couple-media')
      .createSignedUrl(storagePath, 60 * 60 * 24 * 365 * 10);

    if (signError || !data?.signedUrl) {
      return {
        ok: false,
        error: signError?.message || 'No se pudo generar enlace multimedia.',
      };
    }

    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error al subir multimedia.',
    };
  }
}

export const uploadCouplePhoto = uploadCoupleMedia;
