import type { Locale } from "date-fns";
import { format, isBefore, set, startOfDay } from "date-fns";

// shortcut: a due date without a time is stored as local midnight, so a due
// time of exactly 00:00 can't be told apart; needs its own column if it matters.
export const hasTime = (date: Date) =>
  date.getHours() !== 0 || date.getMinutes() !== 0;

/** `time` is the value of an `<input type="time">`; "" clears it. */
export const withTime = (day: Date, time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return set(day, { hours, minutes, seconds: 0, milliseconds: 0 });
};

/** Moves a due date to another day without losing its time. */
export const keepTime = (day: Date, from: Date | string | null | undefined) =>
  from ? withTime(day, format(new Date(from), "HH:mm")) : day;

export const formatDueDate = (date: Date, pattern: string, locale?: Locale) =>
  format(date, hasTime(date) ? `${pattern}, HH:mm` : pattern, { locale });

export const isOverdue = (date: Date, now = new Date()) =>
  isBefore(date, hasTime(date) ? now : startOfDay(now));
