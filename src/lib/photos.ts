/** Chef photos live in the public Supabase Storage bucket `chef-photos`, under `<owner user id>/<file>`. */
export const PHOTO_BUCKET = "chef-photos";

/** Gallery limit from the signup design (the main photo and the catering menu photo are extra). */
export const MAX_GALLERY_PHOTOS = 8;

export function photoUrl(storagePath: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${storagePath}`;
}
