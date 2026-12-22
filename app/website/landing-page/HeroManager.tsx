"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import axios from "axios";
import { Form } from "react-bootstrap";
import {
  FiArrowDown,
  FiArrowUp,
  FiCalendar,
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiEyeOff,
  FiMonitor,
  FiMousePointer,
  FiPlus,
  FiRefreshCw,
  FiSmartphone,
  FiTrash2,
} from "react-icons/fi";
import CommonButton from "@/components/commonButton/CommonButton";
import {
  DEFAULT_HERO_SETTINGS,
  HERO_LIMITS,
  isHeroItemLive,
  type HeroPlacement,
  type HeroSettings,
  type LandingItem,
  type LandingSection,
} from "../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "./cmsApi";
import HeroBannerModal from "./HeroBannerModal";

type BannerStatus = { label: string; tone: "live" | "scheduled" | "ended" | "hidden" };

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";

const bannerStatus = (item: LandingItem, now: Date): BannerStatus => {
  if (item.isActive === false) return { label: "Hidden", tone: "hidden" };
  if (item.startsAt && new Date(item.startsAt) > now) return { label: `Starts ${formatDate(item.startsAt)}`, tone: "scheduled" };
  if (item.endsAt && new Date(item.endsAt) <= now) return { label: `Ended ${formatDate(item.endsAt)}`, tone: "ended" };
  return { label: item.endsAt ? `Live until ${formatDate(item.endsAt)}` : "Live", tone: "live" };
};

const GROUPS: { placement: HeroPlacement; title: string; description: string }[] = [
  {
    placement: "MAIN",
    title: "Main slides",
    description: "Large banners that rotate automatically. The first live slide shows first.",
  },
  {
    placement: "SIDE",
    title: "Side cards",
    description: "Up to two smaller tiles beside the slides (hidden on the full-width layout).",
  },
];

interface EditorState {
  item?: LandingItem;
  placement: HeroPlacement;
}

// The API resolves legacy banners' placements, so a missing value only happens on brand-new data.
const placementOf = (item: LandingItem): HeroPlacement => item.placement ?? "MAIN";

// The desktop preview renders the storefront at 1280px and scales it down to fit the panel.
const DESKTOP_PREVIEW_WIDTH = 1280;

function PreviewFrame({ device, src }: { device: "desktop" | "mobile"; src: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const element = frameRef.current;
    if (!element || device !== "desktop") return undefined;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / DESKTOP_PREVIEW_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, [device]);

  return (
    <div
      ref={frameRef}
      className={`hero-preview-frame is-${device}`}
      style={{ "--preview-scale": scale } as CSSProperties}
    >
      <iframe key={src + device} src={src} title="Hero banner preview" />
    </div>
  );
}

export default function HeroManager() {
  const authConfig = useAuthConfig();
  const [section, setSection] = useState<LandingSection | null>(null);
  const [otherVisibleSections, setOtherVisibleSections] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<HeroSettings>(DEFAULT_HERO_SETTINGS);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewAt, setPreviewAt] = useState("");
  const [previewVersion, setPreviewVersion] = useState(0);
  // Statuses are evaluated at load time and refreshed with every reload.
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(
    () =>
      axios.get<{ sections: LandingSection[] }>(`${LANDING_API()}/sections`, authConfig).then(({ data }) => {
        const sections = Array.isArray(data.sections) ? data.sections : [];
        const hero = sections.find((entry) => entry.type === "HERO_GRID") ?? null;
        return {
          hero,
          others: sections.filter((entry) => entry._id !== hero?._id && entry.isActive !== false).length,
        };
      }),
    [authConfig],
  );

  const apply = useCallback((result: { hero: LandingSection | null; others: number }) => {
    setSection(result.hero);
    setOtherVisibleSections(result.others);
    setSettingsDraft({ ...DEFAULT_HERO_SETTINGS, ...(result.hero?.heroSettings ?? {}) });
    setPreviewVersion((value) => value + 1);
    setNow(new Date());
  }, []);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((result) => {
        if (!cancelled) apply(result);
      })
      .catch((loadError) => {
        if (!cancelled) setError(errorMessage(loadError, "Failed to load the hero banner."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load, apply]);

  const reload = async (message?: string) => {
    try {
      apply(await load());
      setError("");
      if (message) setNotice(message);
    } catch (loadError) {
      setError(errorMessage(loadError, "Failed to refresh the hero banner."));
    }
  };

  const run = async (action: () => Promise<unknown>, message: string, fallback: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      await reload(message);
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    } finally {
      setBusy(false);
    }
  };

  const items = useMemo(() => section?.items ?? [], [section]);
  const counts = useMemo(
    () => ({
      MAIN: items.filter((item) => placementOf(item) === "MAIN").length,
      SIDE: items.filter((item) => placementOf(item) === "SIDE").length,
    }),
    [items],
  );
  const liveCount = items.filter((item) => isHeroItemLive(item, now)).length;
  const sideCardsShown = settingsDraft.layout === "GRID";
  const settingsDirty =
    JSON.stringify(settingsDraft) !== JSON.stringify({ ...DEFAULT_HERO_SETTINGS, ...(section?.heroSettings ?? {}) });

  const createHero = () =>
    run(
      () =>
        axios.post(
          `${LANDING_API()}/sections`,
          {
            type: "HERO_GRID",
            name: "Hero banner",
            isActive: false,
            standaloneHero: true,
            sortOrder: -1,
            heroSettings: DEFAULT_HERO_SETTINGS,
          },
          authConfig,
        ),
      "Hero created as a draft. Add a main slide, then publish it.",
      "Failed to create the hero.",
    );

  const updateSection = (changes: Partial<LandingSection>, message: string) =>
    section &&
    run(
      () => axios.patch(`${LANDING_API()}/sections/${section._id}`, changes, authConfig),
      message,
      "Failed to update the hero.",
    );

  const toggleItem = (item: LandingItem) =>
    section &&
    run(
      () =>
        axios.patch(
          `${LANDING_API()}/sections/${section._id}/items/${item._id}`,
          { isActive: item.isActive === false },
          authConfig,
        ),
      item.isActive === false ? "Banner is visible again." : "Banner hidden.",
      "Failed to update the banner.",
    );

  const deleteItem = (item: LandingItem) => {
    if (!section || !window.confirm(`Delete “${item.title || "this banner"}”? Its images are removed too.`)) return;
    void run(
      () => axios.delete(`${LANDING_API()}/sections/${section._id}/items/${item._id}`, authConfig),
      "Banner deleted.",
      "Failed to delete the banner.",
    );
  };

  // Swaps a banner with its neighbour in the same placement, keeping everyone else where they are.
  const move = (item: LandingItem, direction: -1 | 1) => {
    if (!section) return;
    const group = items.filter((entry) => placementOf(entry) === placementOf(item));
    const position = group.findIndex((entry) => entry._id === item._id);
    const neighbour = group[position + direction];
    if (!neighbour) return;
    const ids = items.map((entry) => entry._id);
    const a = ids.indexOf(item._id);
    const b = ids.indexOf(neighbour._id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    void run(
      () => axios.put(`${LANDING_API()}/sections/${section._id}/items/reorder`, { ids }, authConfig),
      "Order updated.",
      "Failed to reorder banners.",
    );
  };

  const previewUrl = section
    ? `/website/landing-page/hero-preview?${new URLSearchParams({
        section: section._id,
        v: String(previewVersion),
        ...(previewAt ? { at: new Date(previewAt).toISOString() } : {}),
      })}`
    : "";

  if (loading) return <p className="mt-3">Loading hero banner…</p>;

  return (
    <div className="hero-manager">
      {error && (
        <div className="app-alert is-error" role="alert">
          {error}
          <button type="button" className="cms-ghost-link ms-2" onClick={() => reload()}>
            Retry
          </button>
        </div>
      )}
      {notice && !error && (
        <div className="app-alert is-success" role="status">
          {notice}
        </div>
      )}

      {!section ? (
        <div className="hero-card hero-empty">
          <h2>No hero banner yet</h2>
          <p>
            Create a hero to replace the built-in banner at the top of the home page. It stays hidden until you
            publish it.
          </p>
          <CommonButton
            type="button"
            className="Common_add_button"
            loading={busy}
            onClick={createHero}
            leftIcon={<FiPlus size={16} />}
          >
            Create hero banner
          </CommonButton>
        </div>
      ) : (
        <>
          <div className="hero-card hero-status-bar">
            <div>
              <span className={`cms-status-pill ${section.isActive !== false ? "is-on" : "is-off"}`}>
                {section.isActive !== false ? "Published" : "Draft"}
              </span>
              <strong className="ms-2">{section.name || "Hero banner"}</strong>
              <p className="mb-0 mt-1 app-muted small">
                {liveCount} live banner{liveCount === 1 ? "" : "s"} · {counts.MAIN}/{HERO_LIMITS.MAIN} slides ·{" "}
                {counts.SIDE}/{HERO_LIMITS.SIDE} side cards
                {section.isActive !== false && liveCount === 0 && " · the built-in hero is shown until a banner is live"}
              </p>
              {!section.standaloneHero && otherVisibleSections === 0 && (
                <p className="mb-0 mt-1 small text-warning-emphasis">
                  This is the only visible landing section, so the rest of the built-in home page is hidden.{" "}
                  <button
                    type="button"
                    className="cms-ghost-link"
                    disabled={busy}
                    onClick={() => updateSection({ standaloneHero: true }, "The built-in home page will be kept below the hero.")}
                  >
                    Keep built-in home page
                  </button>
                </p>
              )}
            </div>
            <div className="hero-status-actions">
              <a className="cms-ghost-link" href="/" target="_blank" rel="noreferrer">
                <FiExternalLink size={14} /> View site
              </a>
              <CommonButton
                type="button"
                variant={section.isActive !== false ? "outline" : "primary"}
                size="small"
                disabled={busy || (section.isActive === false && liveCount === 0)}
                title={section.isActive === false && liveCount === 0 ? "Add a live banner first" : undefined}
                onClick={() =>
                  updateSection(
                    { isActive: section.isActive === false },
                    section.isActive === false ? "Hero published to the home page." : "Hero unpublished.",
                  )
                }
              >
                {section.isActive !== false ? "Unpublish" : "Publish to home page"}
              </CommonButton>
            </div>
          </div>

          <div className="hero-layout">
            <div className="hero-lists">
              {GROUPS.map((group) => {
                const groupItems = items.filter((item) => placementOf(item) === group.placement);
                const full = groupItems.length >= HERO_LIMITS[group.placement];
                return (
                  <section className="hero-card" key={group.placement} aria-labelledby={`hero-group-${group.placement}`}>
                    <div className="hero-card-head">
                      <div>
                        <h2 id={`hero-group-${group.placement}`}>
                          {group.title}{" "}
                          <small className="app-muted">
                            {groupItems.length}/{HERO_LIMITS[group.placement]}
                          </small>
                        </h2>
                        <p>{group.description}</p>
                        {group.placement === "SIDE" && !sideCardsShown && (
                          <p className="text-warning-emphasis small mb-0">The full-width layout hides side cards.</p>
                        )}
                      </div>
                      <CommonButton
                        type="button"
                        size="small"
                        className="Common_add_button"
                        disabled={busy || full}
                        title={full ? "Limit reached" : undefined}
                        onClick={() => setEditor({ placement: group.placement })}
                        leftIcon={<FiPlus size={14} />}
                      >
                        Add {group.placement === "MAIN" ? "slide" : "side card"}
                      </CommonButton>
                    </div>

                    {groupItems.length === 0 ? (
                      <p className="hero-empty-row">
                        {group.placement === "MAIN" ? "Add your first slide to get started." : "No side cards — the slides use the full width."}
                      </p>
                    ) : (
                      <ol className="hero-banner-list">
                        {groupItems.map((item, index) => {
                          const status = bannerStatus(item, now);
                          const preview = item.imageUrl || item.mobileImageUrl || item.secondaryImageUrl || item.logoUrl;
                          return (
                            <li key={item._id} className={`hero-banner-row is-${status.tone}`}>
                              <span className="hero-banner-index">{index + 1}</span>
                              <span className="hero-banner-thumb">
                                {preview ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={preview} alt="" />
                                ) : (
                                  <span className="app-muted small">No image</span>
                                )}
                              </span>
                              <div className="hero-banner-info">
                                <strong>{item.title || item.badge || "Untitled banner"}</strong>
                                <span className={`hero-status is-${status.tone}`}>
                                  {status.tone === "scheduled" && <FiCalendar size={12} />} {status.label}
                                </span>
                                <span className="app-muted small">
                                  {[
                                    item.linkUrl || "/store/category",
                                    item.mobileImageUrl && "mobile image",
                                    item.backgroundVideoUrl && "video",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </div>
                              <span className="hero-banner-clicks" title="Clicks from shoppers">
                                <FiMousePointer size={12} /> {item.clicks ?? 0}
                              </span>
                              <div className="hero-banner-actions">
                                <button
                                  type="button"
                                  aria-label="Move up"
                                  disabled={busy || index === 0}
                                  onClick={() => move(item, -1)}
                                >
                                  <FiArrowUp />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Move down"
                                  disabled={busy || index === groupItems.length - 1}
                                  onClick={() => move(item, 1)}
                                >
                                  <FiArrowDown />
                                </button>
                                <button
                                  type="button"
                                  aria-label={item.isActive === false ? "Show banner" : "Hide banner"}
                                  disabled={busy}
                                  onClick={() => toggleItem(item)}
                                >
                                  {item.isActive === false ? <FiEyeOff /> : <FiEye />}
                                </button>
                                <button
                                  type="button"
                                  aria-label="Edit banner"
                                  onClick={() => setEditor({ item, placement: placementOf(item) })}
                                >
                                  <FiEdit2 />
                                </button>
                                <button
                                  type="button"
                                  className="is-danger"
                                  aria-label="Delete banner"
                                  disabled={busy}
                                  onClick={() => deleteItem(item)}
                                >
                                  <FiTrash2 />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </section>
                );
              })}

              <section className="hero-card" aria-labelledby="hero-settings-title">
                <h2 id="hero-settings-title">Layout &amp; rotation</h2>
                <div className="hero-settings-grid">
                  <Form.Group>
                    <Form.Label htmlFor="hero-layout">Layout</Form.Label>
                    <Form.Select
                      id="hero-layout"
                      value={settingsDraft.layout}
                      onChange={(event) =>
                        setSettingsDraft((current) => ({ ...current, layout: event.target.value as HeroSettings["layout"] }))
                      }
                    >
                      <option value="GRID">Slides + side cards</option>
                      <option value="FULL_WIDTH">Full-width slides</option>
                    </Form.Select>
                  </Form.Group>
                  <Form.Group>
                    <Form.Label htmlFor="hero-interval">Seconds per slide</Form.Label>
                    <Form.Control
                      id="hero-interval"
                      type="number"
                      min={3}
                      max={20}
                      value={settingsDraft.intervalSeconds}
                      disabled={!settingsDraft.autoplay}
                      onChange={(event) =>
                        setSettingsDraft((current) => ({ ...current, intervalSeconds: Number(event.target.value) }))
                      }
                    />
                  </Form.Group>
                  <Form.Check
                    type="switch"
                    id="hero-autoplay"
                    label="Rotate slides automatically"
                    checked={settingsDraft.autoplay}
                    onChange={(event) => setSettingsDraft((current) => ({ ...current, autoplay: event.target.checked }))}
                  />
                </div>
                <div className="d-flex gap-2 mt-3">
                  <CommonButton
                    type="button"
                    size="small"
                    className="Common_add_button"
                    disabled={busy || !settingsDirty}
                    onClick={() =>
                      updateSection(
                        {
                          heroSettings: {
                            ...settingsDraft,
                            intervalSeconds: Math.min(20, Math.max(3, Math.round(settingsDraft.intervalSeconds || 6))),
                          },
                        },
                        "Layout saved.",
                      )
                    }
                  >
                    Save layout
                  </CommonButton>
                  {settingsDirty && (
                    <CommonButton
                      type="button"
                      size="small"
                      variant="outline"
                      onClick={() => setSettingsDraft({ ...DEFAULT_HERO_SETTINGS, ...(section.heroSettings ?? {}) })}
                    >
                      Discard
                    </CommonButton>
                  )}
                </div>
              </section>
            </div>

            <aside className="hero-card hero-preview" aria-label="Live preview">
              <div className="hero-card-head">
                <h2>Preview</h2>
                <div className="hero-device-toggle" role="radiogroup" aria-label="Preview device">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={device === "desktop"}
                    className={device === "desktop" ? "is-selected" : undefined}
                    onClick={() => setDevice("desktop")}
                  >
                    <FiMonitor /> Desktop
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={device === "mobile"}
                    className={device === "mobile" ? "is-selected" : undefined}
                    onClick={() => setDevice("mobile")}
                  >
                    <FiSmartphone /> Phone
                  </button>
                </div>
              </div>
              <div className="hero-preview-controls">
                <Form.Label htmlFor="hero-preview-at" className="small mb-0">
                  Preview as of
                </Form.Label>
                <Form.Control
                  id="hero-preview-at"
                  size="sm"
                  type="datetime-local"
                  value={previewAt}
                  onChange={(event) => setPreviewAt(event.target.value)}
                />
                {previewAt && (
                  <button type="button" className="cms-ghost-link" onClick={() => setPreviewAt("")}>
                    Now
                  </button>
                )}
                <button
                  type="button"
                  className="cms-ghost-link"
                  aria-label="Refresh preview"
                  onClick={() => setPreviewVersion((value) => value + 1)}
                >
                  <FiRefreshCw />
                </button>
              </div>
              <PreviewFrame device={device} src={previewUrl} />
              <p className="app-muted small mb-0">
                Shows saved banners that are live at the chosen time, including while the hero is a draft.
              </p>
            </aside>
          </div>
        </>
      )}

      {editor && section && (
        <HeroBannerModal
          key={editor.item?._id ?? `new-${editor.placement}`}
          sectionId={section._id}
          item={editor.item}
          defaultPlacement={editor.placement}
          placementCounts={counts}
          sideCardsShown={sideCardsShown}
          items={items}
          settings={settingsDraft}
          onHide={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null);
            void reload(message);
          }}
        />
      )}
    </div>
  );
}
