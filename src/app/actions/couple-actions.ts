'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  isEmailNotificationsConfigured,
  sendNotificationEmail,
} from '@/lib/mailer';
import type {
  AdventAttachment,
  AdventColorPalette,
  AdventDoorStyle,
  AppThemePalette,
  DailySong,
  DateMood,
  EmotionalMood,
  EntryComment,
  Memory,
  MemoryEntryType,
  MusicProvider,
  Profile,
  ProfilePreferences,
  PromptCategory,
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

const MOOD_LABELS_ES: Record<EmotionalMood, string> = {
  radiant: 'Radiante ☀️',
  loved: 'Enamorado/a ♥',
  peaceful: 'En paz 🌤️',
  nostalgic: 'Nostálgico/a ✨',
  tired: 'Agotado/a 🌙',
  need_hugs: 'Necesito mimos 🤍',
};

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

  const cleanNote = moodNote?.trim() ? moodNote.trim() : null;

  const { error } = await supabase
    .from('profiles')
    .update({
      current_mood: mood,
      mood_note: cleanNote,
      mood_updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) return { ok: false, error: error.message };

  // Notificación opcional por correo gratuita (Gmail SMTP o Resend)
  const emailConfigured = isEmailNotificationsConfigured();
  if (emailConfigured) {
    try {
      const { data: myMembership } = await supabase
        .from('relationship_members')
        .select('relationship_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (myMembership?.relationship_id) {
        const { data: members } = await supabase
          .from('relationship_members')
          .select('user_id, profiles(email, full_name)')
          .eq('relationship_id', myMembership.relationship_id);

        const typedMembers = (members || []) as unknown as {
          user_id: string;
          profiles: { email: string; full_name: string };
        }[];

        const me = typedMembers.find((m) => m.user_id === user.id)?.profiles;
        const partner = typedMembers.find((m) => m.user_id !== user.id)?.profiles;

        if (partner?.email) {
          const senderName = me?.full_name || 'Tu pareja';
          const moodText = MOOD_LABELS_ES[mood] || mood;
          const siteUrl = await resolveSiteUrl();

          await sendNotificationEmail({
            to: partner.email,
            subject: `💌 ${senderName} actualizó cómo se siente hoy: ${moodText}`,
            html: `
              <div style="font-family: Georgia, serif; background:#FAF7F5; padding:28px; color:#231917; border-radius:20px; max-width:460px; margin:0 auto; border:1px solid #EFE6E2;">
                <p style="font-size:12px; text-transform:uppercase; letter-spacing:1.5px; color:#8C4A52; margin:0 0 8px;">Sintonía Emocional · Nuestra Historia</p>
                <h2 style="margin:0 0 12px; font-size:20px;">${senderName} hoy se siente: ${moodText}</h2>
                ${
                  cleanNote
                    ? `<p style="background:#FFFFFF; padding:14px; border-radius:14px; border:1px solid #E9DFDA; font-style:italic; margin:0 0 16px;">“${cleanNote}”</p>`
                    : ''
                }
                <a href="${siteUrl}" style="display:inline-block; background:#8C4A52; color:#FFFFFF; text-decoration:none; padding:10px 18px; border-radius:12px; font-family:sans-serif; font-size:13px; font-weight:600;">Abrir Nuestra Historia →</a>
              </div>
            `,
          });
        }
      }
    } catch {
      // No interrumpir el guardado si falla el envío de correo externo
    }
  }

  revalidatePath('/');
  return { ok: true, emailConfigured };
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

  const { data, error } = await supabase
    .from('dates_met')
    .upsert(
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
    )
    .select('*')
    .single();

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true, savedRow: data };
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

  // Preservar la paleta de color personal (app_theme) del perfil editado
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('preferences')
    .eq('id', input.targetProfileId)
    .maybeSingle();

  const existingAppTheme = (
    existingProfile?.preferences as Partial<ProfilePreferences> | null
  )?.app_theme;

  const mergedPreferences: ProfilePreferences = {
    ...input.preferences,
    ...(existingAppTheme ? { app_theme: existingAppTheme } : {}),
  };

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      birthdate: cleanBirthdate,
      preferences: mergedPreferences,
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

export async function updateUserAppThemeAction(
  theme: AppThemePalette
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada.' };

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('preferences')
    .eq('id', user.id)
    .maybeSingle();

  const currentPrefs = (existingProfile?.preferences ||
    {}) as Partial<ProfilePreferences>;

  const { error } = await supabase
    .from('profiles')
    .update({
      preferences: {
        ...currentPrefs,
        app_theme: theme,
      },
    })
    .eq('id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function updateMemoryAction(input: {
  memoryId: string;
  title: string;
  description: string;
  memoryDate: string;
  mediaUrls: string[];
  tags: string[];
  location: string;
  entryType: MemoryEntryType;
}): Promise<{ ok: boolean; memory?: Memory; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('memories')
    .update({
      title: input.title.trim(),
      description: input.description.trim() || null,
      memory_date: input.memoryDate,
      media_urls: input.mediaUrls,
      tags: input.tags,
      location: input.location.trim() || null,
      entry_type: input.entryType,
    })
    .eq('id', input.memoryId)
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || 'No se pudo actualizar el recuerdo.',
    };
  }

  revalidatePath('/');
  return { ok: true, memory: data as Memory };
}

export async function addEntryCommentAction(input: {
  relationshipId: string;
  targetType: 'memory' | 'date_met';
  targetId: string;
  authorName: string;
  feelingBadge?: string | null;
  commentText: string;
}): Promise<{ ok: boolean; comment?: EntryComment; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      comment: {
        id: `demo-cmt-${Date.now()}`,
        relationship_id: input.relationshipId,
        target_type: input.targetType,
        target_id: input.targetId,
        user_id: 'user-android-01',
        author_name: input.authorName,
        feeling_badge: input.feelingBadge ?? null,
        comment_text: input.commentText.trim(),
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
    .from('entry_comments')
    .insert({
      relationship_id: input.relationshipId,
      target_type: input.targetType,
      target_id: input.targetId,
      user_id: user.id,
      author_name: input.authorName,
      feeling_badge: input.feelingBadge || null,
      comment_text: input.commentText.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      error:
        error?.message ||
        'Ejecuta la migración 20261205020000_comments_voting_themes.sql en Supabase para activar comentarios.',
    };
  }

  revalidatePath('/');
  return { ok: true, comment: data as EntryComment };
}

export async function deleteEntryCommentAction(commentId: string) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('entry_comments')
    .delete()
    .eq('id', commentId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function voteNextWeekTopicAction(input: {
  relationshipId: string;
  weekNumber: number;
  year: number;
  category: PromptCategory;
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: 'Sesión no encontrada.' };

  const { error } = await supabase.from('weekly_topic_votes').upsert(
    {
      relationship_id: input.relationshipId,
      user_id: user.id,
      week_number: input.weekNumber,
      year: input.year,
      category: input.category,
      voted_at: new Date().toISOString(),
    },
    { onConflict: 'relationship_id,user_id,week_number,year' }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

export async function updateAdventThemeAction(input: {
  calendarId: string;
  colorPalette: AdventColorPalette;
  doorStyle: AdventDoorStyle;
}) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(input.calendarId)) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('advent_calendars')
    .update({
      color_palette: input.colorPalette,
      door_style: input.doorStyle,
    })
    .eq('id', input.calendarId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}

interface ResolvedSongMetadata {
  provider: MusicProvider;
  songTitle: string;
  artistName: string | null;
  coverUrl: string | null;
  previewAudioUrl: string | null;
  appleMusicUrl: string | null;
  spotifyUrl: string | null;
}

async function resolveSongMetadataForAutoplay(
  rawUrl: string,
  customTitle?: string
): Promise<ResolvedSongMetadata> {
  const cleanUrl = rawUrl.trim();
  const isSpotify =
    cleanUrl.includes('spotify.com') || cleanUrl.includes('spotify.link');
  const isApple =
    cleanUrl.includes('music.apple.com') ||
    cleanUrl.includes('itunes.apple.com');

  const provider: MusicProvider = isSpotify
    ? 'spotify'
    : isApple
    ? 'apple_music'
    : 'other';

  let songTitle = customTitle?.trim() || 'Canción dedicada';
  let artistName: string | null = null;
  let coverUrl: string | null = null;
  let previewAudioUrl: string | null = null;
  let appleMusicUrl: string | null = isApple ? cleanUrl : null;
  let spotifyUrl: string | null = isSpotify ? cleanUrl : null;

  try {
    if (isSpotify) {
      // 1. Obtener título y portada oficiales desde Spotify oEmbed (gratuito, sin API key)
      const oembedRes = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(cleanUrl)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (oembedRes.ok) {
        const oembed = (await oembedRes.json()) as {
          title?: string;
          thumbnail_url?: string;
        };
        if (oembed.title && !customTitle?.trim()) {
          songTitle = oembed.title;
        }
        if (oembed.thumbnail_url) {
          coverUrl = oembed.thumbnail_url;
        }

        // 2. Cruzar con catálogo iTunes para obtener stream de audio directo (.m4a) + link iMusic para la pareja
        const searchTerm = oembed.title || customTitle || '';
        if (searchTerm) {
          const itunesRes = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(
              searchTerm
            )}&entity=song&limit=1&country=MX`,
            { signal: AbortSignal.timeout(4000) }
          );
          if (itunesRes.ok) {
            const itunesData = await itunesRes.json();
            const track = itunesData?.results?.[0];
            if (track) {
              previewAudioUrl = track.previewUrl || null;
              artistName = track.artistName || null;
              if (!customTitle?.trim() && track.trackName) {
                songTitle = track.trackName;
              }
              appleMusicUrl = track.trackViewUrl || null;
              if (!coverUrl && track.artworkUrl100) {
                coverUrl = String(track.artworkUrl100).replace(
                  '100x100bb',
                  '600x600bb'
                );
              }
            }
          }
        }
      }
    } else if (isApple) {
      // Extraer ID de pista en enlaces de Apple Music (?i=12345 o /song/nombre/12345)
      const trackIdMatch =
        cleanUrl.match(/[?&]i=(\d+)/) || cleanUrl.match(/\/(\d+)(?:\?|$)/);
      if (trackIdMatch?.[1]) {
        const lookupRes = await fetch(
          `https://itunes.apple.com/lookup?id=${trackIdMatch[1]}&country=MX&entity=song`,
          { signal: AbortSignal.timeout(4000) }
        );
        if (lookupRes.ok) {
          const lookupData = await lookupRes.json();
          const track =
            lookupData?.results?.find(
              (r: { wrapperType?: string }) => r.wrapperType === 'track'
            ) || lookupData?.results?.[0];

          if (track) {
            previewAudioUrl = track.previewUrl || null;
            artistName = track.artistName || null;
            if (!customTitle?.trim() && track.trackName) {
              songTitle = track.trackName;
            }
            if (track.artworkUrl100) {
              coverUrl = String(track.artworkUrl100).replace(
                '100x100bb',
                '600x600bb'
              );
            }
            if (track.trackName) {
              const q = `${track.trackName} ${track.artistName || ''}`.trim();
              spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(
                q
              )}`;
            }
          }
        }
      }
    }
  } catch {
    // Continuar de forma resiliente aunque falle la red externa
  }

  return {
    provider,
    songTitle,
    artistName,
    coverUrl,
    previewAudioUrl,
    appleMusicUrl,
    spotifyUrl,
  };
}

export async function scheduleDailySongAction(input: {
  relationshipId: string;
  songDate: string; // YYYY-MM-DD
  authorName: string;
  sourceUrl: string;
  customTitle?: string;
  dedicationNote?: string;
}): Promise<{ ok: boolean; song?: DailySong; error?: string }> {
  const meta = await resolveSongMetadataForAutoplay(
    input.sourceUrl,
    input.customTitle
  );

  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      song: {
        id: `demo-song-${Date.now()}`,
        relationship_id: input.relationshipId,
        song_date: input.songDate,
        created_by: 'user-android-01',
        author_name: input.authorName,
        source_url: input.sourceUrl.trim(),
        provider: meta.provider,
        song_title: meta.songTitle,
        artist_name: meta.artistName,
        cover_url: meta.coverUrl,
        preview_audio_url: meta.previewAudioUrl,
        apple_music_url: meta.appleMusicUrl,
        spotify_url: meta.spotifyUrl,
        dedication_note: input.dedicationNote?.trim() || null,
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
    .from('daily_songs')
    .insert({
      relationship_id: input.relationshipId,
      song_date: input.songDate,
      created_by: user.id,
      author_name: input.authorName,
      source_url: input.sourceUrl.trim(),
      provider: meta.provider,
      song_title: meta.songTitle,
      artist_name: meta.artistName,
      cover_url: meta.coverUrl,
      preview_audio_url: meta.previewAudioUrl,
      apple_music_url: meta.appleMusicUrl,
      spotify_url: meta.spotifyUrl,
      dedication_note: input.dedicationNote?.trim() || null,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      return {
        ok: false,
        error:
          'Ese día ya tiene una canción programada y quedó bloqueado. Elige otro día disponible de la semana.',
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath('/');
  return { ok: true, song: data as DailySong };
}

export async function deleteDailySongAction(songId: string) {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('daily_songs')
    .delete()
    .eq('id', songId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/');
  return { ok: true };
}
