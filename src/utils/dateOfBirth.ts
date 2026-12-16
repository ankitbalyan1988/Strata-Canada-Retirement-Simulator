import { RetirementInputs } from '../types/retirement';

/**
 * Parses an ISO YYYY-MM-DD date string safely in local calendar coordinates
 * (avoids UTC midnight off-by-one timezone shifts).
 */
export function parseLocalDate(isoDate: string | undefined): { year: number; month: number; day: number } | null {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Calculates exact completed age in whole years from an ISO YYYY-MM-DD date of birth.
 */
export function calculateAgeFromDob(dob: string | undefined, referenceDate: Date = new Date()): number | null {
  const parsed = parseLocalDate(dob);
  if (!parsed) return null;
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  let age = refYear - parsed.year;
  if (refMonth < parsed.month || (refMonth === parsed.month && refDay < parsed.day)) {
    age -= 1;
  }
  return Math.max(0, Math.min(110, age));
}

/**
 * Generates a deterministic ISO YYYY-MM-DD date of birth that evaluates to the given age today.
 * Used when hydrating legacy saved profiles, presets, or AI personas that only specify numeric age.
 */
export function estimateDobFromAge(age: number, referenceDate: Date = new Date()): string {
  const safeAge = Math.max(18, Math.min(95, Math.round(age || 35)));
  const birthYear = referenceDate.getFullYear() - safeAge;
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(Math.min(28, referenceDate.getDate())).padStart(2, '0');
  return `${birthYear}-${month}-${day}`;
}

/**
 * Returns the valid [min, max] date picker bounds (YYYY-MM-DD) for an adult Canadian planner (ages 18 to 85).
 */
export function getDobPickerBounds(referenceDate: Date = new Date()): { min: string; max: string } {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(Math.min(28, referenceDate.getDate())).padStart(2, '0');
  return {
    min: `${y - 85}-${m}-${d}`,
    max: `${y - 18}-${m}-${d}`
  };
}

/**
 * Returns the actual calendar year (e.g. 2026, 2027, ...) for a 1-indexed simulation year.
 */
export function getCalendarYearForSimYear(simYear: number, referenceDate: Date = new Date()): number {
  return referenceDate.getFullYear() + Math.max(0, (simYear || 1) - 1);
}

/**
 * Formats a human-readable generation date for UI ledger headers (e.g. "Dec 15, 2026").
 */
export function formatLedgerGeneratedDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Formats an ISO YYYY-MM-DD generation date for Excel headers (e.g. "2026-12-15").
 */
export function formatLedgerGeneratedIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface FirstYearProrationInfo {
  calendarYear: number;
  daysInYear: number;
  daysRemaining: number;
  yearFraction: number;
  isPartialYear: boolean;
  asOfDateLabel: string;
}

/**
 * Computes the exact remaining fraction of the current calendar year from `referenceDate` through Dec 31.
 * - On Jan 1: full year (yearFraction = 1.0, isPartialYear = false).
 * - On Dec 15 (non-leap): 16 days remaining -> yearFraction = 16 / 365 (~4.38%).
 * - On Dec 31: 0 days remaining -> yearFraction = 0 (year-end snapshot).
 */
export function getFirstYearProration(referenceDate: Date = new Date()): FirstYearProrationInfo {
  const year = referenceDate.getFullYear();
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInYear = isLeapYear ? 366 : 365;
  const refDayStart = new Date(year, referenceDate.getMonth(), referenceDate.getDate());
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31);
  const asOfDateLabel = formatLedgerGeneratedDate(referenceDate);

  if (refDayStart.getTime() === yearStart.getTime()) {
    return {
      calendarYear: year,
      daysInYear,
      daysRemaining: daysInYear,
      yearFraction: 1,
      isPartialYear: false,
      asOfDateLabel
    };
  }

  const msPerDay = 86400000;
  const daysRemaining = Math.max(
    0,
    Math.min(daysInYear, Math.round((yearEnd.getTime() - refDayStart.getTime()) / msPerDay))
  );
  const yearFraction = daysRemaining / daysInYear;

  return {
    calendarYear: year,
    daysInYear,
    daysRemaining,
    yearFraction,
    isPartialYear: yearFraction < 0.995,
    asOfDateLabel
  };
}

/**
 * Synchronizes dateOfBirth <-> currentAge on both Primary and Spouse inputs so
 * every preset, saved draft, and AI persona always has a valid DOB and exact calculated age.
 */
export function normalizeDobFields(inputs: RetirementInputs, referenceDate: Date = new Date()): RetirementInputs {
  let primaryDob = inputs.dateOfBirth;
  let primaryAge = inputs.currentAge;

  const computedPrimaryAge = calculateAgeFromDob(primaryDob, referenceDate);
  if (computedPrimaryAge !== null) {
    primaryAge = Math.max(18, Math.min(85, computedPrimaryAge));
  } else {
    primaryDob = estimateDobFromAge(primaryAge || 35, referenceDate);
  }

  // Keep retirementAge and lifeExpectancy sensible relative to computed age
  const nextRetirementAge = Math.max(primaryAge + 1, inputs.retirementAge || 65);
  const nextLifeExpectancy = Math.max(nextRetirementAge + 5, inputs.lifeExpectancy || 90);

  let nextSpouse = inputs.spouse;
  if (inputs.spouse) {
    let spouseDob = inputs.spouse.dateOfBirth;
    let spouseAge = inputs.spouse.currentAge;
    const computedSpouseAge = calculateAgeFromDob(spouseDob, referenceDate);
    if (computedSpouseAge !== null) {
      spouseAge = Math.max(18, Math.min(85, computedSpouseAge));
    } else {
      spouseDob = estimateDobFromAge(spouseAge || 35, referenceDate);
    }
    const nextSpouseRetAge = Math.max(spouseAge + 1, inputs.spouse.retirementAge || 65);
    nextSpouse = {
      ...inputs.spouse,
      dateOfBirth: spouseDob,
      currentAge: spouseAge,
      retirementAge: nextSpouseRetAge
    };
  }

  return {
    ...inputs,
    dateOfBirth: primaryDob,
    currentAge: primaryAge,
    retirementAge: nextRetirementAge,
    lifeExpectancy: nextLifeExpectancy,
    ...(nextSpouse ? { spouse: nextSpouse } : {})
  };
}
