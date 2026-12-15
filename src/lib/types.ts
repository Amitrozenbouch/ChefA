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
  region: string | null;
  kosher: KosherLevel | null;
  food_tags: string[];
  occasions: string[];
  menu_flexibility: number | null;
  bio: string | null;
  work_history: WorkPlace[];
  usual_days: number[];
  whatsapp: string | null;
  phone: string | null;
  instagram: string | null;
  collage_layout: CollageLayout;
  guests_min: number | null;
  guests_max: number | null;
  catering_services: string[];
  status: ListingStatus;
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
