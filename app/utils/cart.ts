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

  const normalized = rawType.toLowerCase();
  if (["session", "class", "event", "workshop"].includes(normalized)) {
    return {
      label: rawType,
      className: "bg-purple-900 dark:bg-purple-900/60 text-white",
    };
  }
  if (normalized === "spa") {
    return {
      label: rawType,
      className: "bg-emerald-900 dark:bg-emerald-900/60 text-white",
    };
  }
  if (normalized === "pass" || normalized === "passes") {
    return {
      label: rawType,
      className: "bg-blue-900 dark:bg-blue-900/60 text-white",
    };
  }
  if (normalized === "membership") {
    return {
      label: rawType,
      className: "bg-[#8B6F3E] dark:bg-[#5D4A17] text-white",
    };
  }

  return {
    label: rawType,
    className: "bg-stone-800 text-white",
  };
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
