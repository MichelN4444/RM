import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

/**
 * Comprime y redimensiona imágenes pesadas de iPhone/Android en el navegador
 * (máx. 1600px, JPEG 0.84) para subidas rápidas y máximo ahorro en Supabase Free Tier.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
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

      if (width <= MAX_DIMENSION && height <= MAX_DIMENSION && file.size < 600 * 1024) {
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
 * Sube una imagen optimizada al bucket privado `couple-media` bajo el tenant `{relationshipId}`
 * y devuelve una URL firmada de larga duración lista para renderizar.
 */
export async function uploadCouplePhoto(params: {
  file: File;
  relationshipId: string;
  folder: 'memories' | 'dates';
}): Promise<{ ok: boolean; url?: string; error?: string }> {
  const optimizedFile = await compressImageForUpload(params.file);

  if (!isSupabaseConfigured()) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(optimizedFile);
    });
    return { ok: true, url: dataUrl };
  }

  try {
    const supabase = createClient();
    const year = new Date().getFullYear();
    const safeName = optimizedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${params.relationshipId}/${params.folder}/${year}/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from('couple-media')
      .upload(storagePath, optimizedFile, {
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    // URL firmada por 10 años para el bucket privado couple-media
    const { data, error: signError } = await supabase.storage
      .from('couple-media')
      .createSignedUrl(storagePath, 60 * 60 * 24 * 365 * 10);

    if (signError || !data?.signedUrl) {
      return {
        ok: false,
        error: signError?.message || 'No se pudo generar enlace de imagen.',
      };
    }

    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error al subir fotografía.',
    };
  }
}
