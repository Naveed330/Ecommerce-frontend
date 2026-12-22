// Single source of truth for the website landing page ("/") sections.
// Shared by the admin sidebar (CMS navigation) and the CMS section editor pages,
// so both always match what is actually rendered on the storefront home page.
export interface LandingPageSection {
    slug: string;
    label: string;
    description: string;
}

export const landingPageSections: LandingPageSection[] = [
    {
        slug: "hero-banner",
        label: "Hero Banner",
        description: "Rotating slides, side cards, scheduling and preview for the top of the home page.",
    },
];

export const getLandingPageSection = (slug: string): LandingPageSection | undefined =>
    landingPageSections.find((section) => section.slug === slug);
