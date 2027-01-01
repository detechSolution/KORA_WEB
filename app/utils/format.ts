// Time Formatter
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");

  const date = new Date();
  date.setHours(Number(hours));
  date.setMinutes(Number(minutes));

  // Always "5:00 PM", also on phones that are set to another language or country.
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// Date Formatter
/**
 * Formats a date.
 *
 * @example
 * formatDate("2026-05-29");
 * // May 29, 2026
 *
 * @example
 * formatDate("2026-05-29", "YYYY-MM-DD");
 * // 2026-05-29
 *
 * @example
 * formatDate("2026-05-29", "DD/MM/YYYY");
 * // 29/05/2026
 *
 * @example
 * formatDate("2026-05-29", "MM-DD-YYYY");
 * // 05-29-2026
 */
type CalendarDateLike = {
  year: number;
  month: number;
  day: number;
};

export type DateInput = string | Date | CalendarDateLike | null | undefined;

function parseCalendarDate(date: DateInput): Date {
  if (!date) {
    return new Date(Number.NaN);
  }
  if (date instanceof Date) {
    return date;
  }
  if (typeof date === "string") {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
    return dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(date);
  }
  if (typeof date === "object" && "year" in date && "month" in date && "day" in date) {
    return new Date(Number(date.year), Number(date.month) - 1, Number(date.day));
  }
  return new Date(String(date));
}

export function formatDate(date: DateInput, format?: string): string {
  const parsedDate = parseCalendarDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  // Default behavior
  if (!format) {
    return parsedDate.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return format
    .replace("YYYY", String(year))
    .replace("MM", month)
    .replace("DD", day);
}

/**
 * Formats a date with its weekday (e.g. "Monday, January 4, 2027").
 */
export function formatDateWithDay(date: DateInput): string {
  if (!date)
    return "";

  const parsedDate = parseCalendarDate(date);

  if (Number.isNaN(parsedDate.getTime()))
    return "";

  return parsedDate.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Formats a date string or Date as short day-month-year (e.g. "26 Nov 2026").
 */
export function formatShortDate(date: DateInput): string {
  if (!date)
    return "";

  const parsedDate = parseCalendarDate(date);

  if (Number.isNaN(parsedDate.getTime()))
    return "";

  return parsedDate.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function normalizeDateTime(dateString: string): string {
  return dateString.replace("Z", "").split(".")[0] ?? "";
}

// Price Formatter
export function formatPrice(price: number) {
  return new Intl.NumberFormat("en-NP").format(price);
}
