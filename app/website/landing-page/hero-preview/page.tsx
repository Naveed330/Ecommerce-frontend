"use client";

import { use, useEffect, useState } from "react";
import axios from "axios";
import "@/app/store/store.css";
import { CmsHeroGrid } from "@/app/store/components/HeroGrid/HeroGrid";
import {
  DEFAULT_HERO_SETTINGS,
  isHeroItemLive,
  type LandingSection,
} from "../../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "../cmsApi";
import "./heroPreview.css";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Rendered inside the admin hero editor's iframe: the real storefront hero, built from the saved
// (possibly unpublished) banners that would be live at `at`. Clicks are neither tracked nor followed.
export default function HeroPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params = use(searchParams);
  const sectionId = typeof params.section === "string" ? params.section : "";
  const at = typeof params.at === "string" && !Number.isNaN(Date.parse(params.at)) ? new Date(params.at) : null;
  const authConfig = useAuthConfig();
  const [result, setResult] = useState<{ section: LandingSection | null; error: string } | null>(null);

  useEffect(() => {
    if (!sectionId) return undefined;
    let cancelled = false;
    axios
      .get<{ section: LandingSection }>(`${LANDING_API()}/sections/${sectionId}`, authConfig)
      .then(({ data }) => {
        if (!cancelled) setResult({ section: data.section, error: "" });
      })
      .catch((error) => {
        if (!cancelled) setResult({ section: null, error: errorMessage(error, "Could not load the preview.") });
      });
    return () => {
      cancelled = true;
    };
  }, [sectionId, authConfig]);

  const when = at ?? new Date();
  const liveItems = (result?.section?.items ?? []).filter((item) => isHeroItemLive(item, when));

  return (
    <div
      className="store-page hero-preview-root"
      onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest("a")) event.preventDefault();
      }}
    >
      {!sectionId ? (
        <p className="hero-preview-message">No hero selected.</p>
      ) : !result ? (
        <p className="hero-preview-message">Loading preview…</p>
      ) : result.error ? (
        <p className="hero-preview-message is-error">{result.error}</p>
      ) : liveItems.length === 0 ? (
        <p className="hero-preview-message">
          No banners are live {at ? "at the chosen time" : "right now"}. Visitors see the built-in hero instead.
        </p>
      ) : (
        <CmsHeroGrid
          items={liveItems}
          settings={{ ...DEFAULT_HERO_SETTINGS, ...(result.section?.heroSettings ?? {}) }}
          trackClicks={false}
        />
      )}
    </div>
  );
}
