import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Profile, SpecialDate } from '@/types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDisplayName(rawName: string | null | undefined): string {
  if (!rawName?.trim()) return 'Pareja';
  return rawName
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getFirstName(rawName: string | null | undefined): string {
  const formatted = formatDisplayName(rawName);
  return formatted.split(' ')[0] || formatted;
}

export interface ElapsedTimeBreakdown {
  totalDays: number;
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function calculateElapsedPrecision(
  startDateIso: string,
  now: Date = new Date()
): ElapsedTimeBreakdown {
  const start = new Date(startDateIso);
  const diffMs = Math.max(0, now.getTime() - start.getTime());

  const totalSeconds = Math.floor(diffMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);

  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;
  const seconds = totalSeconds % 60;

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    totalDays,
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours,
    minutes,
    seconds,
  };
}

export function hasOfficialAnniversary(
  anniversaryDateIso: string | null | undefined
): boolean {
  return Boolean(
    anniversaryDateIso && !anniversaryDateIso.startsWith('1970-01-01')
  );
}

export interface NextMilestoneCountdown {
  title: string;
  category: string;
  targetDate: Date;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
  formattedDate: string;
}

export function calculateNextMilestoneCountdown(
  specialDates: SpecialDate[],
  anniversaryDateIso: string | null | undefined,
  now: Date = new Date(),
  meetingDateIso?: string
): NextMilestoneCountdown {
  const candidates: { title: string; category: string; date: Date }[] = [];
  const isOfficial = hasOfficialAnniversary(anniversaryDateIso);

  for (const item of specialDates) {
    if (item.date.startsWith('1970-01-01')) continue;
    if (!isOfficial && item.title === 'Aniversario de Noviazgo') continue;

    const [y, m, d] = item.date.split('-').map(Number);
    let candidateDate = new Date(
      item.is_recurring ? now.getFullYear() : y,
      m - 1,
      d,
      0,
      0,
      0
    );

    if (item.is_recurring && candidateDate.getTime() < now.getTime()) {
      candidateDate = new Date(now.getFullYear() + 1, m - 1, d, 0, 0, 0);
    }

    if (candidateDate.getTime() >= now.getTime()) {
      candidates.push({
        title: item.title,
        category: item.category,
        date: candidateDate,
      });
    }
  }

  if (isOfficial && anniversaryDateIso) {
    const anniv = new Date(anniversaryDateIso);
    let nextAnniv = new Date(
      now.getFullYear(),
      anniv.getMonth(),
      anniv.getDate(),
      0,
      0,
      0
    );
    if (nextAnniv.getTime() <= now.getTime()) {
      nextAnniv = new Date(
        now.getFullYear() + 1,
        anniv.getMonth(),
        anniv.getDate(),
        0,
        0,
        0
      );
    }
    candidates.push({
      title: 'Aniversario de Noviazgo',
      category: 'aniversario',
      date: nextAnniv,
    });
  } else if (meetingDateIso) {
    // Si aún no son novios, celebramos el próximo cumplemés desde que se conocieron
    const met = new Date(meetingDateIso);
    const metDay = met.getDate();
    let nextMonthMet = new Date(
      now.getFullYear(),
      now.getMonth(),
      metDay,
      0,
      0,
      0
    );
    if (nextMonthMet.getTime() <= now.getTime()) {
      nextMonthMet = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        metDay,
        0,
        0,
        0
      );
    }
    candidates.push({
      title: 'Próximo mes de conocernos',
      category: 'hito',
      date: nextMonthMet,
    });
  }

  if (candidates.length === 0) {
    candidates.push({
      title: 'Próxima cita especial',
      category: 'cita',
      date: new Date(now.getTime() + 86400000 * 7),
    });
  }

  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());
  const winner = candidates[0];

  const diffMs = Math.max(0, winner.date.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const daysLeft = Math.floor(totalMinutes / (60 * 24));
  const hoursLeft = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutesLeft = totalMinutes % 60;

  return {
    title: winner.title,
    category: winner.category,
    targetDate: winner.date,
    daysLeft,
    hoursLeft,
    minutesLeft,
    formattedDate: winner.date.toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'long',
    }),
  };
}

export function getISOWeekAndYear(date: Date = new Date()): {
  weekNumber: number;
  year: number;
} {
  const target = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return { weekNumber, year: target.getUTCFullYear() };
}

export interface SmartRecommendation {
  id: string;
  type: 'cita' | 'regalo' | 'detalle';
  title: string;
  reason: string;
  tag: string;
}

export function generateSmartRecommendations(
  partner: Profile
): SmartRecommendation[] {
  const prefs = partner?.preferences;
  const recs: SmartRecommendation[] = [];
  if (!prefs) return recs;

  if (prefs.wishlist_places?.length > 0) {
    const place = prefs.wishlist_places[0];
    const food = prefs.favorites?.foods?.[0] || 'su platillo favorito';
    recs.push({
      id: 'rec-place',
      type: 'cita',
      title: `Escapada sorpresa a ${place}`,
      reason: `Está en su lista de lugares pendientes por visitar. Puedes combinarlo con una cena de ${food.toLowerCase()}.`,
      tag: 'Lugar Pendiente',
    });
  }

  if (prefs.favorites?.flowers?.length > 0) {
    const flower = prefs.favorites.flowers[0];
    const coffee = prefs.favorites?.coffee_or_tea || 'su café favorito';
    recs.push({
      id: 'rec-flower-coffee',
      type: 'detalle',
      title: `Mañana con ${flower} y ${coffee}`,
      reason: `Sus flores favoritas son ${flower.toLowerCase()} y ama empezar el día con ${coffee.toLowerCase()}.`,
      tag: 'Detalle Espontáneo',
    });
  }

  if (prefs.gift_wishlist?.length > 0) {
    const gift = prefs.gift_wishlist[0];
    recs.push({
      id: 'rec-gift',
      type: 'regalo',
      title: gift,
      reason: `Guardado directamente en su Dossier de deseos personales (Talla/Medidas verificadas: ${prefs.sizes?.shirt || 'Estándar'}).`,
      tag: 'Regalo Seguro',
    });
  }

  return recs;
}
