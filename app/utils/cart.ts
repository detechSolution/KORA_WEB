import { getBadgeClass } from "~/utils/helper";
import { formatSessionLocation } from "~/utils/session";

type CartItemBadge = {
  label: string;
  className: string;
};

/**
 * Resolves the display label and badge styling for a cart or checkout item.
 */
export function getCartItemBadge(item: {
  type?: string | null;
  itemType?: string | null;
}): CartItemBadge | null {
  const rawType = String(item.type || item.itemType || "").trim();
  if (!rawType)
    return null;

  return { label: rawType, className: getBadgeClass(rawType) };
}

/**
 * The place shown for a cart or checkout item. Spa items show the chosen room.
 */
export function getCartItemPlace(item: {
  type?: string | null;
  itemType?: string | null;
  location?: string | null;
  venueType?: string | null;
  roomPreference?: string | null;
}): string {
  const type = String(item.type || item.itemType || "").toLowerCase();
  // Spa gifts have no room choice, the server always books a private room.
  if (type === "spa")
    return item.roomPreference === "shared" ? "KORA · Shared room" : "KORA · Private room";

  return item.location ? formatSessionLocation(item.location, item.venueType) : "";
}

/**
 * The lines about the person who gets a gift, for the last step of the gift windows.
 */
export function getRecipientDetails(recipient: {
  fullName: string;
  email: string;
  phone?: string;
}): { icon: string; text: string }[] {
  return [
    { icon: "i-lucide-gift", text: `Gift for ${recipient.fullName}` },
    { icon: "i-lucide-mail", text: recipient.email },
    ...(recipient.phone ? [{ icon: "i-lucide-phone", text: recipient.phone }] : []),
  ];
}
