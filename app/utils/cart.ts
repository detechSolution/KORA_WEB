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
      className: "bg-purple-900 dark:bg-purple-900/40 text-purple-300",
    };
  }
  if (normalized === "spa") {
    return {
      label: rawType,
      className: "bg-emerald-900 dark:bg-emerald-900/40 text-emerald-400",
    };
  }
  if (normalized === "pass" || normalized === "passes") {
    return {
      label: rawType,
      className: "bg-blue-900 dark:bg-blue-900/40 text-blue-400",
    };
  }
  if (normalized === "membership") {
    return {
      label: rawType,
      className: "bg-[#B59A6D] dark:bg-[#5D4A17] text-white",
    };
  }

  return {
    label: rawType,
    className: "bg-stone-800 text-stone-300",
  };
}
