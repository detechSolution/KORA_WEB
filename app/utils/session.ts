export function getSessionSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036F]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "session";
}

export function getSessionPath(name: string, id: string | number): string {
  return `/session/${getSessionSlug(name)}/${id}`;
}

/**
 * Formats a session's display location, prefixing "KORA · " when held at KORA.
 */
export function formatSessionLocation(
  venue?: string | null,
  venueType?: string | null,
): string {
  const trimmedVenue = venue?.trim() || "";
  const normalizedType = String(venueType || "").trim().toLowerCase();
  if (normalizedType === "at_kora") {
    if (!trimmedVenue)
      return "KORA";
    if (trimmedVenue === "KORA" || trimmedVenue.startsWith("KORA ·"))
      return trimmedVenue;
    return `KORA · ${trimmedVenue}`;
  }
  return trimmedVenue;
}
