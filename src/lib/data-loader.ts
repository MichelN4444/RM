import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEMO_COUPLE_CONTEXT } from '@/lib/mock-data';
import { getISOWeekAndYear } from '@/lib/utils';
import type {
  AdventAttachment,
  AdventCalendar,
  AdventColorPalette,
  AdventDay,
  AdventDoorStyle,
  CoupleSpaceContext,
  DailySong,
  EntryComment,
  Profile,
  PromptCategory,
  WeeklyCheckin,
  WeeklyPrompt,
  WeeklyTopicVote,
} from '@/types/database';

function buildDefaultAdventSkeleton(
  calendarId: string,
  relationshipId: string,
  startDateIso: string,
  totalDays = 24
): AdventDay[] {
  const [y, m] = startDateIso.split('-').map(Number);
  return Array.from({ length: totalDays }, (_, idx) => {
    const dayNumber = idx + 1;
    const d = new Date(y, (m || 12) - 1, dayNumber);
    const unlockDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(d.getDate()).padStart(2, '0')}`;
    return {
      id: `${calendarId}-day-${dayNumber}`,
      calendar_id: calendarId,
      relationship_id: relationshipId,
      day_number: dayNumber,
      unlock_date: unlockDate,
      title: null,
      message: null,
      is_ready: false,
      opened_at: null,
      attachments: [],
    };
  });
}

export async function loadCoupleSpaceContext(): Promise<CoupleSpaceContext> {
  if (!isSupabaseConfigured()) {
    return DEMO_COUPLE_CONTEXT;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Obtener membresía y relationship_id del usuario actual
  const { data: membership } = await supabase
    .from('relationship_members')
    .select('relationship_id, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) {
    redirect('/onboarding');
  }

  const relationshipId = membership.relationship_id;
  const now = new Date();
  const { weekNumber, year } = getISOWeekAndYear(now);
  const { weekNumber: nextWeekNumber, year: nextWeekYear } = getISOWeekAndYear(
    new Date(now.getTime() + 7 * 86400000)
  );
  const currentYear = now.getFullYear();
  const currentMonthPadded = String(now.getMonth() + 1).padStart(2, '0');
  const defaultStartDate = `${currentYear}-${currentMonthPadded}-01`;
  const yesterdayIso = new Date(now.getTime() - 86400000)
    .toISOString()
    .slice(0, 10);

  // 2. Consultas en paralelo aisladas por RLS bajo relationship_id
  const [
    relationshipRes,
    membersRes,
    datesMetRes,
    memoriesRes,
    entryCommentsRes,
    dailySongsRes,
    specialDatesRes,
    promptsRes,
    allCheckinsRes,
    topicVotesRes,
    partnerStatusRes,
    flashbacksRes,
    adventCalendarsRes,
    adventDaysRes,
    adventAttachmentsRes,
  ] = await Promise.all([
    supabase
      .from('relationships')
      .select('*')
      .eq('id', relationshipId)
      .single(),
    supabase
      .from('relationship_members')
      .select('user_id, role, profiles(*)')
      .eq('relationship_id', relationshipId),
    supabase
      .from('dates_met')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('date', { ascending: false }),
    supabase
      .from('memories')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('memory_date', { ascending: false }),
    supabase
      .from('entry_comments')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('created_at', { ascending: true }),
    supabase
      .from('daily_songs')
      .select('*')
      .eq('relationship_id', relationshipId)
      .gte('song_date', yesterdayIso)
      .order('song_date', { ascending: true }),
    supabase
      .from('special_dates')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('date', { ascending: true }),
    supabase
      .from('weekly_prompts')
      .select('*')
      .eq('is_active', true)
      .order('week_order', { ascending: true }),
    supabase
      .from('weekly_checkins')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('year', { ascending: false })
      .order('week_number', { ascending: false }),
    supabase
      .from('weekly_topic_votes')
      .select('*')
      .eq('relationship_id', relationshipId),
    supabase.rpc('get_weekly_checkin_partner_status', {
      p_relationship_id: relationshipId,
      p_week_number: weekNumber,
      p_year: year,
    }),
    supabase.rpc('get_on_this_day_flashbacks', {
      p_relationship_id: relationshipId,
    }),
    supabase
      .from('advent_calendars')
      .select('*')
      .eq('relationship_id', relationshipId)
      .eq('is_active', true),
    supabase
      .from('advent_days')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('day_number', { ascending: true }),
    supabase
      .from('advent_attachments')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('sort_order', { ascending: true }),
  ]);

  const members = (membersRes.data || []) as unknown as {
    user_id: string;
    role: string;
    profiles: Profile;
  }[];

  const currentUserProfile =
    members.find((m) => m.user_id === user.id)?.profiles || {
      ...DEMO_COUPLE_CONTEXT.currentUser,
      id: user.id,
      email: user.email || '',
      full_name: user.email?.split('@')[0] || 'Tú',
    };

  const partnerProfile =
    members.find((m) => m.user_id !== user.id)?.profiles || null;

  const prompts = (promptsRes.data || []) as WeeklyPrompt[];
  const allCheckins = (allCheckinsRes.data || []) as WeeklyCheckin[];
  const allVotes = (topicVotesRes.data || []) as WeeklyTopicVote[];

  const currentWeekCheckins = allCheckins.filter(
    (c) => c.week_number === weekNumber && c.year === year
  );
  const myCheckin =
    currentWeekCheckins.find((c) => c.user_id === user.id) || null;
  const partnerCheckin =
    currentWeekCheckins.find((c) => c.user_id !== user.id) || null;

  // Votos emitidos para esta semana y para la próxima semana
  const currentWeekVotes = allVotes.filter(
    (v) => v.week_number === weekNumber && v.year === year
  );
  const nextWeekVotes = allVotes.filter(
    (v) => v.week_number === nextWeekNumber && v.year === nextWeekYear
  );

  // Determinar categoría ganadora de esta semana (si hubo votación previa)
  let currentWeekWinningCategory: PromptCategory | null = null;
  if (currentWeekVotes.length === 1) {
    currentWeekWinningCategory = currentWeekVotes[0].category;
  } else if (currentWeekVotes.length >= 2) {
    const sorted = [...currentWeekVotes].sort((a, b) =>
      a.user_id.localeCompare(b.user_id)
    );
    if (sorted[0].category === sorted[1].category) {
      currentWeekWinningCategory = sorted[0].category;
    } else {
      currentWeekWinningCategory =
        sorted[(year + weekNumber) % sorted.length].category;
    }
  }

  // Evitar repetir preguntas ya respondidas en semanas pasadas
  const usedPromptIds = new Set(
    allCheckins
      .filter((c) => !(c.week_number === weekNumber && c.year === year))
      .map((c) => c.prompt_id)
  );

  const promptsById = new Map(prompts.map((p) => [p.id, p]));

  let activePrompt: WeeklyPrompt = DEMO_COUPLE_CONTEXT.currentPrompt;
  if (currentWeekCheckins.length > 0) {
    // Si alguien ya respondió esta semana, fijamos esa misma pregunta
    const lockedPrompt = promptsById.get(currentWeekCheckins[0].prompt_id);
    if (lockedPrompt) activePrompt = lockedPrompt;
  } else if (prompts.length > 0) {
    const unusedPool = prompts.filter((p) => !usedPromptIds.has(p.id));
    const basePool = unusedPool.length > 0 ? unusedPool : prompts;
    const categoryPool = currentWeekWinningCategory
      ? basePool.filter((p) => p.category === currentWeekWinningCategory)
      : [];
    const finalPool = categoryPool.length > 0 ? categoryPool : basePool;
    activePrompt = finalPool[(year * 53 + weekNumber) % finalPool.length];
  }

  // Historial real de semanas anteriores donde ambos respondieron
  const pastCheckinsMap = new Map<
    string,
    { my?: WeeklyCheckin; partner?: WeeklyCheckin }
  >();
  for (const chk of allCheckins) {
    if (chk.week_number === weekNumber && chk.year === year) continue;
    const key = `${chk.year}-${chk.week_number}`;
    const pair = pastCheckinsMap.get(key) || {};
    if (chk.user_id === user.id) pair.my = chk;
    else pair.partner = chk;
    pastCheckinsMap.set(key, pair);
  }

  const pastCheckins: CoupleSpaceContext['pastCheckins'] = [];
  for (const [key, pair] of pastCheckinsMap.entries()) {
    if (pair.my && pair.partner) {
      const [yr, wk] = key.split('-').map(Number);
      pastCheckins.push({
        week_number: wk,
        year: yr,
        prompt: promptsById.get(pair.my.prompt_id) || activePrompt,
        myAnswer: pair.my,
        partnerAnswer: pair.partner,
      });
    }
  }

  // 3. Hidratar o inicializar automáticamente el Calendario de Adviento propio
  const calendars = adventCalendarsRes.data || [];
  let rawMyCal = calendars.find((c) => c.created_by === user.id);
  const rawPartnerCal = calendars.find((c) => c.created_by !== user.id);

  if (!rawMyCal) {
    const { data: createdCal } = await supabase
      .from('advent_calendars')
      .insert({
        relationship_id: relationshipId,
        created_by: user.id,
        recipient_id: partnerProfile?.id ?? null,
        title: partnerProfile
          ? `24 Sorpresas para ${partnerProfile.full_name}`
          : '24 Sorpresas para Ti',
        subtitle: 'Sorpresas diarias protegidas con candado por fecha',
        start_date: defaultStartDate,
        total_days: 24,
        strict_date_lock: true,
      })
      .select('*')
      .maybeSingle();

    if (createdCal) {
      rawMyCal = createdCal;
    }
  }

  const unlockedOrCreatorDays = adventDaysRes.data || [];
  const unlockedOrCreatorAttachments = (adventAttachmentsRes.data ||
    []) as AdventAttachment[];

  const attachmentsByDayId = new Map<string, AdventAttachment[]>();
  for (const att of unlockedOrCreatorAttachments) {
    const list = attachmentsByDayId.get(att.day_id) || [];
    list.push(att);
    attachmentsByDayId.set(att.day_id, list);
  }

  let partnerDoorsOverview: {
    day_id: string;
    day_number: number;
    unlock_date: string;
    is_ready: boolean;
    is_unlocked: boolean;
    opened_at: string | null;
    attachments_count: number;
  }[] = [];

  if (rawPartnerCal) {
    const overviewRes = await supabase.rpc('get_advent_doors_overview', {
      p_calendar_id: rawPartnerCal.id,
    });
    partnerDoorsOverview = overviewRes.data || [];
  }

  const hydrateCalendar = (
    calRecord: typeof rawMyCal,
    isPartnerCal: boolean
  ): AdventCalendar => {
    if (!calRecord) {
      const placeholderId = isPartnerCal
        ? 'pending-partner-calendar'
        : 'pending-my-calendar';
      return {
        id: placeholderId,
        relationship_id: relationshipId,
        created_by: isPartnerCal ? partnerProfile?.id || '' : user.id,
        recipient_id: isPartnerCal ? user.id : partnerProfile?.id || null,
        title: isPartnerCal
          ? `Adviento de ${partnerProfile?.full_name || 'tu pareja'} para ti`
          : `24 Sorpresas para ${partnerProfile?.full_name || 'tu pareja'}`,
        subtitle: isPartnerCal
          ? 'Cuando tu pareja prepare sorpresas aparecerán aquí con candado por día'
          : 'Toca cualquier día para añadir fotos, audios, videos, cartas, PDF o Spotify/iMusic',
        start_date: defaultStartDate,
        total_days: 24,
        strict_date_lock: true,
        is_active: true,
        color_palette: 'auto',
        door_style: 'mixed',
        days: buildDefaultAdventSkeleton(
          placeholderId,
          relationshipId,
          defaultStartDate,
          24
        ),
      };
    }

    const skeleton = buildDefaultAdventSkeleton(
      calRecord.id,
      relationshipId,
      calRecord.start_date,
      calRecord.total_days
    );

    const hydratedDays = skeleton.map((slot) => {
      const unlockedRow = unlockedOrCreatorDays.find(
        (d) =>
          d.calendar_id === calRecord.id && d.day_number === slot.day_number
      );

      if (unlockedRow) {
        return {
          ...slot,
          id: unlockedRow.id,
          unlock_date: unlockedRow.unlock_date,
          title: unlockedRow.title,
          message: unlockedRow.message,
          is_ready: unlockedRow.is_ready,
          opened_at: unlockedRow.opened_at,
          attachments: attachmentsByDayId.get(unlockedRow.id) || [],
        };
      }

      if (isPartnerCal) {
        const doorMeta = partnerDoorsOverview.find(
          (o) => o.day_number === slot.day_number
        );
        if (doorMeta) {
          return {
            ...slot,
            id: doorMeta.day_id,
            unlock_date: doorMeta.unlock_date,
            is_ready: doorMeta.is_ready,
            opened_at: doorMeta.opened_at,
            title: null,
            message: null,
            attachments: [],
          };
        }
      }

      return slot;
    });

    return {
      id: calRecord.id,
      relationship_id: calRecord.relationship_id,
      created_by: calRecord.created_by,
      recipient_id: calRecord.recipient_id,
      title: calRecord.title,
      subtitle: calRecord.subtitle,
      start_date: calRecord.start_date,
      total_days: calRecord.total_days,
      strict_date_lock: calRecord.strict_date_lock,
      is_active: calRecord.is_active,
      color_palette: (calRecord.color_palette as AdventColorPalette) || 'auto',
      door_style: (calRecord.door_style as AdventDoorStyle) || 'mixed',
      days: hydratedDays,
    };
  };

  const todayServerYmd = new Date(now.getTime() - 6 * 3600000)
    .toISOString()
    .slice(0, 10);
  const rawDailySongs = (dailySongsRes.data || []) as DailySong[];
  const dailySongs: DailySong[] = rawDailySongs.map((s) => {
    if (s.song_date > todayServerYmd && s.created_by !== user.id) {
      return {
        ...s,
        song_title: 'Canción sorpresa bloqueada',
        artist_name: null,
        cover_url: null,
        preview_audio_url: null,
        source_url: '',
        apple_music_url: null,
        spotify_url: null,
        dedication_note: null,
        is_locked_future_for_viewer: true,
      };
    }
    return s;
  });

  return {
    isConfigured: true,
    relationship: relationshipRes.data || DEMO_COUPLE_CONTEXT.relationship,
    currentUser: currentUserProfile,
    partnerUser: partnerProfile,
    datesMet: datesMetRes.data || [],
    memories: memoriesRes.data || [],
    entryComments: (entryCommentsRes.data || []) as EntryComment[],
    dailySongs,
    specialDates: specialDatesRes.data || [],
    currentPrompt: activePrompt,
    totalPromptsCount: prompts.length || 72,
    nextWeekVotes,
    currentWeekWinningCategory,
    myCheckin,
    partnerCheckin,
    partnerHasAnswered:
      Boolean(partnerCheckin) ||
      Boolean(partnerStatusRes.data?.partner_has_answered),
    pastCheckins,
    flashbacks: flashbacksRes.data || [],
    myAdventCalendar: hydrateCalendar(rawMyCal, false),
    partnerAdventCalendar: hydrateCalendar(rawPartnerCal, true),
  };
}
