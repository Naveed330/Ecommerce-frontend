// Shared constants/types for the Hero Banner CMS editor (Modal + Table), so both
// components agree on the API endpoint shape and how to identify an entry to
// edit/delete.
import type { HeroSectionEntry, HeroVideo } from "../../redux/slices/getPublicSlice";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

// Both hero slider images (array entries) and the hero video (a singleton field)
// are stored/identified the same way: /site-settings/homepage/hero-sections/:id
export const HERO_SECTION_API_ENDPOINT = `${API_URL.replace(/\/+$/, "")}/site-settings/homepage/hero-sections`;

export type HeroEditTarget =
  | { kind: "image"; entry: HeroSectionEntry }
  | { kind: "video"; video: HeroVideo };

export const getHeroEditTargetId = (
  target: HeroEditTarget,
): string | undefined =>
  target.kind === "image" ? target.entry._id : target.video._id;
