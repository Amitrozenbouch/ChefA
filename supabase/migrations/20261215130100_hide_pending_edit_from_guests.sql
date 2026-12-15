-- Phase 3: guests read only the published columns of a chef, never a pending edit waiting for review.
-- Public queries must list their columns (see PUBLIC_CHEF_COLUMNS in src/lib/chefFields.ts); select=* fails for guests.
revoke select on public.chefs from anon;
grant select (id, owner_id, slug, category, display_name, birth_date, region, kosher, food_tags, occasions,
              menu_flexibility, bio, work_history, usual_days, whatsapp, phone, instagram, collage_layout,
              guests_min, guests_max, catering_services, status, submitted_at, approved_at, is_demo,
              created_at, updated_at)
  on public.chefs to anon;
