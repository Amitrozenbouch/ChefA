/** Hand-written row types until we generate them from Supabase (`generate_typescript_types`). */

export type UserRole = "customer" | "chef" | "admin";
export type ChefCategory = "private_chef" | "catering";
export type ListingStatus = "draft" | "pending" | "approved" | "changes_requested";
export type KosherLevel = "kosher" | "kosher_mehadrin" | "not_kosher";
export type CollageLayout = "grid4" | "big3" | "tall3";
export type PhotoKind = "main" | "gallery" | "menu";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  phone: string | null;
}

export interface WorkPlace {
  place: string;
  role?: string;
}

export interface Chef {
  id: string;
  owner_id: string | null;
  slug: string | null;
  category: ChefCategory;
  display_name: string | null;
  birth_date: string | null;
  /** Private chefs only. The age shown is this year minus it. */
  birth_year: number | null;
  region: string | null;
  kosher: KosherLevel | null;
  food_tags: string[];
  /** Meal types the chef typed in. Shown on the card and the profile, not used by the feed filter. */
  custom_meals: string[];
  /** Cuisine types the chef typed in. Same rules as custom_meals. */
  custom_cuisines: string[];
  bio: string | null;
  work_history: WorkPlace[];
  whatsapp: string | null;
  phone: string | null;
  instagram: string | null;
  collage_layout: CollageLayout;
  guests_min: number | null;
  guests_max: number | null;
  catering_services: string[];
  status: ListingStatus;
  submitted_at: string | null;
  approved_at: string | null;
  /** Changes to an approved profile, waiting for review. The live columns above stay up meanwhile. */
  edit: Partial<Chef> | null;
  edit_status: ListingStatus | null;
  edit_submitted_at: string | null;
  is_demo: boolean;
}

export interface ChefPhoto {
  id: string;
  chef_id: string;
  storage_path: string;
  kind: PhotoKind;
  position: number;
  status: ListingStatus;
}

export type ReviewDecision = "approved" | "changes_requested";

export interface ChefReview {
  id: string;
  chef_id: string;
  photo_id: string | null;
  decision: ReviewDecision;
  notes: string | null;
  created_at: string;
}
