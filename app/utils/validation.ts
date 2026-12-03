export const OPTIONAL_PHONE_ERROR_MESSAGE
  = "Please enter a valid phone number (e.g. +1 555 123 4567 or 98XXXXXXXX)";

/**
 * Validates an optional phone number, allowing empty values or international
 * formats (optional leading '+', digits, spaces, hyphens, dots, parentheses)
 * containing 7 to 15 digits.
 */
export function isValidOptionalPhone(val?: string): boolean {
  const trimmed = val?.trim();
  if (!trimmed)
    return true;
  if (!/^\+?[\d\s\-().]+$/.test(trimmed))
    return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}
