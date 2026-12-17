/** Contact links shared by the feed card, the profile and the "saved" screen. */

/** Israeli local number (0501234567) → international digits for wa.me (972501234567). */
export function internationalNumber(local: string) {
  return local.startsWith("0") ? `972${local.slice(1)}` : local;
}

/** WhatsApp chat with a ready first message, or null when the chef has no WhatsApp. */
export function whatsappUrl(whatsapp: string | null | undefined, name: string | null | undefined) {
  if (!whatsapp) return null;
  const message = `היי ${name ?? ""}, הגעתי אליך דרך Chefa ואשמח לשמוע פרטים.`;
  return `https://wa.me/${internationalNumber(whatsapp)}?text=${encodeURIComponent(message)}`;
}

export function instagramUrl(handle: string | null | undefined) {
  return handle ? `https://instagram.com/${handle}` : null;
}
