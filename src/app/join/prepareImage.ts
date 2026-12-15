/**
 * Runs in the browser before every upload: opens the photo (converting HEIC from iPhones when the
 * browser can't open it), shrinks it so the long side is at most 1600px, and re-encodes as JPEG.
 * The storage bucket only accepts JPEG/PNG/WebP up to 10MB.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.85;

export class ImageError extends Error {}

function looksLikeHeic(file: File) {
  return /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

async function open(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    if (!looksLikeHeic(file)) throw new ImageError("לא הצלחנו לפתוח את הקובץ. אפשר להעלות רק תמונות.");
  }
  try {
    const { default: heic2any } = await import("heic2any");
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    return await createImageBitmap(Array.isArray(converted) ? converted[0] : converted);
  } catch {
    throw new ImageError("לא הצלחנו להמיר את תמונת ה-HEIC. נסו לבחור אותה שוב או לצלם מחדש.");
  }
}

export async function prepareImage(file: File): Promise<Blob> {
  if (file.size > 50 * 1024 * 1024) throw new ImageError("הקובץ גדול מדי.");

  const bitmap = await open(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("הדפדפן לא הצליח לעבד את התמונה.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new ImageError("הדפדפן לא הצליח לעבד את התמונה."))),
      "image/jpeg",
      QUALITY,
    ),
  );
}
