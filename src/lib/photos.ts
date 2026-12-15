/** Chef photos live in the public Supabase Storage bucket `chef-photos`, under `<owner user id>/<file>`. */
export const PHOTO_BUCKET = "chef-photos";

/** Gallery limit from the signup design (the main photo and the catering menu photo are extra). */
export const MAX_GALLERY_PHOTOS = 8;

export function photoUrl(storagePath: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${storagePath}`;
}

export type PhotoRef = { storage_path: string; kind: "main" | "gallery" | "menu"; position: number };

/** Main photo first, then the gallery in the chef's order, then the menu photo. The collage takes the first ones. */
export function orderPhotos<T extends PhotoRef>(photos: T[]): T[] {
  const rank = { main: 0, gallery: 1, menu: 2 } as const;
  return [...photos].sort((a, b) => rank[a.kind] - rank[b.kind] || a.position - b.position);
}

/** Photos that belong in the feed collage (the menu photo only appears in the profile). */
export function collagePhotos<T extends PhotoRef>(photos: T[]): T[] {
  return orderPhotos(photos).filter((p) => p.kind !== "menu");
}
