'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  AdventAttachment,
  DateMood,
  EmotionalMood,
  Memory,
  MemoryEntryType,
  Profile,
  ProfilePreferences,
} from '@/types/database';

async function resolveSiteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL?.trim()) {
    return process.env.NEXT_PUBLIC_SITE_URL.trim().replace(/\/$/, '');
  }

  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') || h.get('host');
    if (host) {
      const proto =
        h.get('x-forwarded-proto') ||
        (host.includes('localhost') || host.startsWith('127.')
          ? 'http'
          : 'https');
      return `${proto}://${host}`;
    }
  } catch {
    // Fallback local
  }

  return 'http://localhost:3000';
}

function translateSupabaseAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('rate limit')) {
    return 'Se alcanzó el límite gratuito de correos por hora de Supabase (2-3/hora). Usa la pestaña "Contraseña" o "Crear Cuenta" (desactivando Confirm Email en Supabase) para entrar al instante sin esperar correos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Tu correo aún figura sin confirmar en Supabase. Desactiva "Confirm email" en Supabase → Auth → Email o confirma tu usuario en Supabase → Auth → Users.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  return rawMessage;
}

export async function signInWithMagicLinkAction(email: string) {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      demo: true,
      message:
        'Modo Demo activo: En producción se enviará un Magic Link a ' + email,
    };
  }

  const supabase = await createServerSupabaseClient();
  const siteUrl = await resolveSiteUrl();

  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback`,
    },
  });

  if (error) {
    return { ok: false, error: translateSupabaseAuthError(error.message) };
  }

  return {
    ok: true,
    message:
      'Te enviamos un enlace mágico a tu correo. Ábrelo para entrar directamente.',
  };
}

export async function signInWithPasswordAction(
  email: string,
  password: string,
  isSignUp = false,
  fullName?: string
) {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      demo: true,
      redirectTo: '/onboarding',
    };
  }

  const supabase = await createServerSupabaseClient();
  const siteUrl = await resolveSiteUrl();

  if (isSignUp) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback`,
        data: {
          full_name: fullName?.trim() || email.split('@')[0],
        },
      },
    });
    if (error) {
      return { ok: false, error: translateSupabaseAuthError(error.message) };
    }

    // Si identities viene vacío, el correo YA existía en Supabase (ej. creado antes con Magic Link)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const loginTry = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (!loginTry.error && loginTry.data.user) {
        const { data: membership } = await supabase
          .from('relationship_members')
          .select('relationship_id')
          .eq('user_id', loginTry.data.user.id)
          .maybeSingle();

        return {
          ok: true,
          redirectTo: membership ? '/' : '/onboarding',
        };
      }

      return {
        ok: false,
        error:
          'Este correo ya estaba registrado anteriormente (sin contraseña o con otra clave). Entra desde la pestaña "Contraseña" o actualiza su clave en Supabase.',
      };
    }

    if (!data.session) {
      return {
        ok: true,
        needsEmailConfirmation: true,
        message:
          '¡Cuenta creada! Revisa tu bandeja de correo y confirma el enlace para entrar.',
      };
    }

    return { ok: true, redirectTo: '/onboarding' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { ok: false, error: translateSupabaseAuthError(error.message) };
  }

  const { data: membership } = await supabase
    .from('relationship_members')
    .select('relationship_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  return {
    ok: true,
    redirectTo: membership ? '/' : '/onboarding',
  };
}

function toSafeNoonUtcIso(dateYmd: string): string {
  const clean = dateYmd.slice(0, 10);
  return `${clean}T12:00:00.000Z`;
}

export async function createCoupleSpaceAction(input: {
  title: string;
  meetingDate: string;
  anniversaryDate?: string | null;
  marriageDate?: string;
}) {
  if (!isSupabaseConfigured()) {
    const generatedCode =
      'NH-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    return {
      ok: true,
      demo: true,
      data: {
        relationship_id: 'demo-rel-001',
        code_invite: generatedCode,
        status: 'pending',
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const hasAnniv = Boolean(input.anniversaryDate?.trim());
  const meetingIso = toSafeNoonUtcIso(input.meetingDate);
  const annivIso = hasAnniv
    ? toSafeNoonUtcIso(input.anniversaryDate!.trim())
    : null;
  const marriageIso = input.marriageDate?.trim()
    ? toSafeNoonUtcIso(input.marriageDate.trim())
    : null;

  let { data, error } = await supabase.rpc('create_relationship_space', {
    p_title: input.title,
    p_meeting_date: meetingIso,
    p_anniversary_date: annivIso,
    p_marriage_date: marriageIso,
  });

  // Respaldo automático si la columna anniversary_date aún tiene NOT NULL en SQL:
  // guardamos fecha centinela 1970-01-01 y limpiamos el aniversario provisional
  if (error && !hasAnniv) {
    const retry = await supabase.rpc('create_relationship_space', {
      p_title: input.title,
      p_meeting_date: meetingIso,
      p_anniversary_date: '1970-01-01T00:00:00.000Z',
      p_marriage_date: marriageIso,
    });
    data = retry.data;
    error = retry.error;

    if (!error && data?.relationship_id) {
      await supabase
        .from('special_dates')
        .delete()
        .eq('relationship_id', data.relationship_id)
        .eq('title', 'Aniversario de Noviazgo');
    }
  }

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/');
  return { ok: true, data };
}

export async function updateRelationshipDatesAction(input: {
  relationshipId: string;
  title: string;
  meetingDate: string;
  anniversaryDate: string | null;
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada' };

  const hasAnniv = Boolean(input.anniversaryDate?.trim());
  const meetingClean = input.meetingDate.slice(0, 10);
  const annivClean = hasAnniv ? input.anniversaryDate!.trim().slice(0, 10) : null;
  const cleanTitle = input.title.trim() || 'Nuestra Historia';

  let { error } = await supabase
    .from('relationships')
    .update({
      title: cleanTitle,
      meeting_date: toSafeNoonUtcIso(meetingClean),
      anniversary_date: annivClean ? toSafeNoonUtcIso(annivClean) : null,
    })
    .eq('id', input.relationshipId);

  // Si la tabla en Supabase aún tiene NOT NULL en anniversary_date, usamos centinela 1970-01-01
  if (error && !annivClean) {
    const retry = await supabase
      .from('relationships')
      .update({
        title: cleanTitle,
        meeting_date: toSafeNoonUtcIso(meetingClean),
        anniversary_date: '1970-01-01T00:00:00.000Z',
      })
      .eq('id', input.relationshipId);
    error = retry.error;
  }

  if (error) {
    return { ok: false, error: error.message };
  }

  // Sincronizar hitos base en special_dates
  await supabase
    .from('special_dates')
    .delete()
    .eq('relationship_id', input.relationshipId)
    .in('title', ['Día en que nos conocimos', 'Aniversario de Noviazgo']);

  const datesToInsert: {
    relationship_id: string;
    title: string;
    date: string;
    category: string;
    notify_days_before: number;
  }[] = [
    {
      relationship_id: input.relationshipId,
      title: 'Día en que nos conocimos',
      date: meetingClean,
      category: 'hito',
      notify_days_before: 3,
    },
  ];

  if (annivClean) {
    datesToInsert.push({
      relationship_id: input.relationshipId,
      title: 'Aniversario de Noviazgo',
      date: annivClean,
      category: 'aniversario',
      notify_days_before: 7,
    });
  }

  await supabase.from('special_dates').insert(datesToInsert);

  revalidatePath('/');
  return { ok: true };
}

export async function joinCoupleByCodeAction(codeInvite: string) {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      demo: true,
      data: {
        relationship_id: 'demo-rel-001',
        title: 'Nuestra Historia',
        status: 'active',
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('join_relationship_by_code', {
    p_code_invite: codeInvite.trim().toUpperCase(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/');
  return { ok: true, data };
}

export async function updateEmotionalMoodAction(
  mood: EmotionalMood,
  moodNote?: string
) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada' };

  const { error } = await supabase
    .from('profiles')
    .update({
      current_mood: mood,
      mood_note: moodNote ?? null,
      mood_updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function registerDateMetAction(input: {
  relationshipId: string;
  date: string;
  location: string;
  note: string;
  mood: DateMood;
  photoUrl?: string;
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'No autenticado' };

  const { error } = await supabase.from('dates_met').upsert(
    {
      relationship_id: input.relationshipId,
      date: input.date,
      location: input.location,
      note: input.note,
      mood: input.mood,
      photo_url: input.photoUrl ?? null,
      created_by: user.id,
    },
    { onConflict: 'relationship_id,date' }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function submitWeeklyCheckinAction(input: {
  relationshipId: string;
  promptId: string;
  weekNumber: number;
  year: number;
  answerText: string;
  moodRating: number;
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'No autenticado' };

  const { error } = await supabase.from('weekly_checkins').upsert(
    {
      relationship_id: input.relationshipId,
      prompt_id: input.promptId,
      user_id: user.id,
      week_number: input.weekNumber,
      year: input.year,
      answer_text: input.answerText.trim(),
      mood_rating: input.moodRating,
      answered_at: new Date().toISOString(),
    },
    { onConflict: 'relationship_id,user_id,week_number,year' }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function saveAdventDaySurpriseAction(input: {
  calendarId: string;
  relationshipId: string;
  dayNumber: number;
  unlockDate: string;
  title: string;
  message: string;
  attachments: Omit<AdventAttachment, 'id' | 'created_at' | 'day_id'>[];
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'No autenticado' };

  // Garantizar que exista el calendario real en PostgreSQL con UUID válido
  let targetCalendarId = input.calendarId;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidRegex.test(targetCalendarId)) {
    const { data: existingCal } = await supabase
      .from('advent_calendars')
      .select('id')
      .eq('relationship_id', input.relationshipId)
      .eq('created_by', user.id)
      .maybeSingle();

    if (existingCal?.id) {
      targetCalendarId = existingCal.id;
    } else {
      const currentYear = new Date().getFullYear();
      const { data: createdCal, error: calErr } = await supabase
        .from('advent_calendars')
        .insert({
          relationship_id: input.relationshipId,
          created_by: user.id,
          title: '24 Días para Ti',
          start_date: `${currentYear}-12-01`,
          total_days: 24,
          strict_date_lock: true,
        })
        .select('id')
        .single();

      if (calErr || !createdCal) {
        return {
          ok: false,
          error:
            calErr?.message || 'No se pudo inicializar el calendario de adviento.',
        };
      }
      targetCalendarId = createdCal.id;
    }
  }

  const isReady = Boolean(
    input.message.trim() ||
      input.title.trim() ||
      input.attachments.length > 0
  );

  const { data: dayRow, error: dayErr } = await supabase
    .from('advent_days')
    .upsert(
      {
        calendar_id: targetCalendarId,
        relationship_id: input.relationshipId,
        day_number: input.dayNumber,
        unlock_date: input.unlockDate,
        title: input.title.trim() || null,
        message: input.message.trim() || null,
        is_ready: isReady,
      },
      { onConflict: 'calendar_id,day_number' }
    )
    .select('id')
    .single();

  if (dayErr || !dayRow) {
    return {
      ok: false,
      error: dayErr?.message || 'No se pudo guardar la sorpresa del día.',
    };
  }

  await supabase.from('advent_attachments').delete().eq('day_id', dayRow.id);

  if (input.attachments.length > 0) {
    const rowsToInsert = input.attachments.map((att, idx) => ({
      day_id: dayRow.id,
      calendar_id: targetCalendarId,
      relationship_id: input.relationshipId,
      type: att.type,
      title: att.title,
      content_text: att.content_text,
      media_url: att.media_url,
      external_url: att.external_url,
      music_provider: att.music_provider,
      file_name: att.file_name,
      file_size_bytes: att.file_size_bytes,
      mime_type: att.mime_type,
      duration_seconds: att.duration_seconds,
      sort_order: idx,
    }));

    const { error: attErr } = await supabase
      .from('advent_attachments')
      .insert(rowsToInsert);

    if (attErr) {
      return { ok: false, error: attErr.message };
    }
  }

  revalidatePath('/');
  return { ok: true, dayId: dayRow.id };
}

export async function openAdventDaySurpriseAction(dayId: string) {
  if (!isSupabaseConfigured()) {
    return { ok: true, demo: true };
  }

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(dayId)) {
    return { ok: true, skipped: true };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('open_advent_day_surprise', {
    p_day_id: dayId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/');
  return { ok: true, data };
}

export async function createMemoryAction(input: {
  relationshipId: string;
  title: string;
  description: string;
  memoryDate: string;
  mediaUrls: string[];
  tags: string[];
  location: string;
  entryType: MemoryEntryType;
  isFavorite?: boolean;
}): Promise<{ ok: boolean; memory?: Memory; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      memory: {
        id: `demo-mem-${Date.now()}`,
        relationship_id: input.relationshipId,
        title: input.title.trim(),
        description: input.description.trim() || null,
        memory_date: input.memoryDate,
        media_urls: input.mediaUrls,
        tags: input.tags,
        location: input.location.trim() || null,
        entry_type: input.entryType,
        is_favorite: input.isFavorite ?? true,
        created_by: null,
        created_at: new Date().toISOString(),
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada.' };

  const { data, error } = await supabase
    .from('memories')
    .insert({
      relationship_id: input.relationshipId,
      title: input.title.trim(),
      description: input.description.trim() || null,
      memory_date: input.memoryDate,
      media_urls: input.mediaUrls,
      tags: input.tags,
      location: input.location.trim() || null,
      entry_type: input.entryType,
      is_favorite: input.isFavorite ?? true,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || 'No se pudo guardar la memoria.',
    };
  }

  revalidatePath('/');
  return { ok: true, memory: data as Memory };
}

export async function toggleMemoryFavoriteAction(
  memoryId: string,
  isFavorite: boolean
) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('memories')
    .update({ is_favorite: isFavorite })
    .eq('id', memoryId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function deleteMemoryAction(memoryId: string) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('memories')
    .delete()
    .eq('id', memoryId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function updateProfileDossierAction(input: {
  targetProfileId: string;
  relationshipId: string;
  fullName: string;
  birthdate: string | null;
  preferences: ProfilePreferences;
}): Promise<{ ok: boolean; profile?: Profile; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada.' };

  const cleanName = input.fullName.trim() || 'Pareja';
  const cleanBirthdate = input.birthdate?.trim() ? input.birthdate.trim() : null;

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      birthdate: cleanBirthdate,
      preferences: input.preferences,
    })
    .eq('id', input.targetProfileId)
    .select('*')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }

  // Si devuelve null al editar el perfil de la pareja, falta habilitar la política RLS compartida
  if (!updated) {
    return {
      ok: false,
      error:
        'Para editar el perfil de tu pareja desde tu teléfono, ejecuta en Supabase SQL Editor el script 20261205010000_partner_dossier_edit.sql (tu propio perfil ya puedes editarlo libremente).',
    };
  }

  // Si configuraron fecha de cumpleaños, sincronizarla en fechas especiales
  if (cleanBirthdate) {
    const birthdayTitle = `Cumpleaños de ${cleanName.split(' ')[0]}`;
    await supabase
      .from('special_dates')
      .delete()
      .eq('relationship_id', input.relationshipId)
      .ilike('title', `Cumpleaños de ${cleanName.split(' ')[0]}%`);

    await supabase.from('special_dates').insert({
      relationship_id: input.relationshipId,
      title: birthdayTitle,
      date: cleanBirthdate,
      category: 'cumpleaños',
      is_recurring: true,
      notify_days_before: 14,
    });
  }

  revalidatePath('/');
  return { ok: true, profile: updated as Profile };
}
