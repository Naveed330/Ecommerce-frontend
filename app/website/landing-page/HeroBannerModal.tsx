"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Col, Form, Modal, Row } from "react-bootstrap";
import {
  HERO_LIMITS,
  getApiBase,
  type HeroPlacement,
  type HeroTextAlign,
  type HeroTextTheme,
  type LandingItem,
  type HeroSettings,
} from "../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "./cmsApi";
import { ImageInput } from "./SectionItemModal";
import HeroDraftPreview from "./HeroDraftPreview";

type CopyField = "tagline" | "badge" | "title" | "subtitle" | "buttonLabel" | "altText";

const COPY_FIELDS: { field: CopyField; label: string; hint?: string; multiline?: boolean }[] = [
  { field: "tagline", label: "Tagline", hint: "Small line above the title, e.g. “Ramadan Collection”." },
  { field: "badge", label: "Badge", hint: "Pill label such as “Flash Sale” or “-30%”." },
  { field: "title", label: "Headline" },
  { field: "subtitle", label: "Supporting text", multiline: true },
  { field: "buttonLabel", label: "Button label", hint: "Leave empty for no button (the whole banner is still clickable)." },
  { field: "altText", label: "Image description (alt text)", hint: "Read by screen readers; important when the image contains text." },
];

type LinkMode = "category" | "product" | "custom" | "none";

interface CategoryOption {
  _id: string;
  name: string;
  slug: string;
}

interface ProductOption {
  _id: string;
  name: string;
  slug: string;
}

const PRODUCT_LINK = /^\/store\/product\?slug=([^&]+)/;
const CATEGORY_LINK = /^\/store\/category\/([^/?#]+)$/;

const detectLink = (url: string): { mode: LinkMode; value: string } => {
  if (!url) return { mode: "none", value: "" };
  const product = url.match(PRODUCT_LINK);
  if (product) return { mode: "product", value: decodeURIComponent(product[1]) };
  const category = url.match(CATEGORY_LINK);
  if (category) return { mode: "category", value: decodeURIComponent(category[1]) };
  return { mode: "custom", value: url };
};

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : "");

interface HeroBannerModalProps {
  sectionId: string;
  item?: LandingItem;
  defaultPlacement: HeroPlacement;
  placementCounts: Record<HeroPlacement, number>;
  sideCardsShown: boolean;
  items: LandingItem[];
  settings: HeroSettings;
  onHide: () => void;
  onSaved: (message: string) => void;
}

// Mount with a `key` per banner so state resets when a different banner is opened.
export default function HeroBannerModal({
  sectionId,
  item,
  defaultPlacement,
  placementCounts,
  sideCardsShown,
  items,
  settings,
  onHide,
  onSaved,
}: HeroBannerModalProps) {
  const authConfig = useAuthConfig();
  const initialLink = detectLink(item?.linkUrl ?? "");

  const [placement, setPlacement] = useState<HeroPlacement>(item?.placement ?? defaultPlacement);
  const [copy, setCopy] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      COPY_FIELDS.flatMap(({ field }) => [
        [field, (item?.[field] as string | undefined) ?? ""],
        [`${field}Ar`, (item?.[`${field}Ar` as keyof LandingItem] as string | undefined) ?? ""],
      ]),
    ),
  );
  const [linkMode, setLinkMode] = useState<LinkMode>(initialLink.mode);
  const [linkValue, setLinkValue] = useState(initialLink.value);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [productResults, setProductResults] = useState<ProductOption[]>([]);

  const [textTheme, setTextTheme] = useState<HeroTextTheme>(item?.textTheme ?? "AUTO");
  const [textAlign, setTextAlign] = useState<HeroTextAlign>(item?.textAlign ?? "START");
  const [overlay, setOverlay] = useState(item?.overlayOpacity ?? 35);
  const [startsAt, setStartsAt] = useState(toLocalInput(item?.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(item?.endsAt));
  const [isActive, setIsActive] = useState(item?.isActive !== false);

  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [removed, setRemoved] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const mediaUrls = useMemo(() => Object.fromEntries(
    Object.entries(files).filter((entry): entry is [string, File] => Boolean(entry[1]))
      .map(([field, file]) => [field, URL.createObjectURL(file)]),
  ), [files]);
  useEffect(() => () => Object.values(mediaUrls).forEach((url) => URL.revokeObjectURL(url)), [mediaUrls]);

  const mediaUrl = (field: string, current?: string | null) => mediaUrls[field] || (removed[field] ? null : current);

  useEffect(() => {
    let cancelled = false;
    axios
      .get<{ categories: (CategoryOption & { status?: string })[] }>(`${getApiBase()}/categories/public`)
      .then(({ data }) => {
        if (!cancelled) setCategories((data.categories ?? []).filter((category) => category.slug));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const query = productQuery.trim();
    if (linkMode !== "product" || query.length < 2) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      axios
        .get<{ products: ProductOption[] }>(`${getApiBase()}/store/products`, {
          params: { search: query, limit: 8 },
          signal: controller.signal,
        })
        .then(({ data }) => setProductResults(data.products ?? []))
        .catch(() => undefined);
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [productQuery, linkMode]);

  const isSide = placement === "SIDE";
  const placementFull = (target: HeroPlacement) =>
    target !== item?.placement && placementCounts[target] >= HERO_LIMITS[target];

  const linkUrl = (() => {
    if (linkMode === "none") return "";
    if (linkMode === "category") return linkValue ? `/store/category/${encodeURIComponent(linkValue)}` : "";
    if (linkMode === "product") return linkValue ? `/store/product?slug=${encodeURIComponent(linkValue)}` : "";
    return linkValue.trim();
  })();

  const draft: LandingItem = {
    ...item,
    _id: item?._id ?? "draft-banner",
    ...copy,
    placement,
    textTheme,
    textAlign,
    overlayOpacity: overlay,
    linkUrl,
    imageUrl: mediaUrl("image", item?.imageUrl),
    mobileImageUrl: mediaUrl("mobileImage", item?.mobileImageUrl),
    secondaryImageUrl: mediaUrl("secondaryImage", item?.secondaryImageUrl),
    logoUrl: mediaUrl("logo", item?.logoUrl),
    backgroundVideoUrl: mediaUrl("backgroundVideo", item?.backgroundVideoUrl),
    isActive: true,
    startsAt: null,
    endsAt: null,
  };

  const media = (field: string, label: string, currentUrl?: string | null, hint?: string, video = false) => (
    <ImageInput
      video={video}
      label={label}
      hint={hint}
      currentUrl={currentUrl}
      file={files[field] ?? null}
      removed={Boolean(removed[field])}
      onFile={(file) => setFiles((current) => ({ ...current, [field]: file }))}
      onRemove={(value) => setRemoved((current) => ({ ...current, [field]: value }))}
    />
  );

  const save = async () => {
    const images = ["image", "mobileImage", "secondaryImage", "logo"].map((field) => files[field]).filter(Boolean) as File[];
    if (images.some((file) => !file.type.startsWith("image/"))) {
      setError("Images must be image files (JPG, PNG, WebP…).");
      return;
    }
    const video = files.backgroundVideo;
    if (video && (!["video/mp4", "video/webm"].includes(video.type) || video.size > 50 * 1024 * 1024)) {
      setError("Background video must be MP4 or WebM and 50 MB or smaller.");
      return;
    }
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      setError("The end date must be after the start date.");
      return;
    }
    if (linkMode === "custom" && linkUrl && !/^(\/|#|https?:\/\/|mailto:|tel:)/i.test(linkUrl)) {
      setError("Custom links must start with /, #, https://, mailto: or tel:");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const body = new FormData();
      COPY_FIELDS.forEach(({ field }) => {
        body.append(field, copy[field] ?? "");
        body.append(`${field}Ar`, copy[`${field}Ar`] ?? "");
      });
      body.append("placement", placement);
      body.append("linkUrl", linkUrl);
      body.append("textTheme", textTheme);
      body.append("textAlign", textAlign);
      body.append("overlayOpacity", String(overlay));
      body.append("startsAt", fromLocalInput(startsAt));
      body.append("endsAt", fromLocalInput(endsAt));
      body.append("isActive", String(isActive));
      for (const field of ["image", "mobileImage", "secondaryImage", "logo", "backgroundVideo"]) {
        const file = files[field];
        if (file) body.append(field, file);
        else if (removed[field]) body.append(`remove${field.charAt(0).toUpperCase()}${field.slice(1)}`, "true");
      }

      const base = `${LANDING_API()}/sections/${sectionId}/items`;
      if (item) await axios.patch(`${base}/${item._id}`, body, authConfig);
      else await axios.post(base, body, authConfig);
      onSaved(item ? "Banner updated." : "Banner added.");
    } catch (saveError) {
      setError(errorMessage(saveError, "Failed to save the banner."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onHide} centered size="xl" scrollable className="hero-banner-modal">
      <Modal.Header closeButton>
        <Modal.Title>{item ? "Edit hero banner" : "Add hero banner"}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && (
          <div className="app-alert is-error mb-3" role="alert">
            {error}
          </div>
        )}

        <div className="hero-editor-workspace">
        <div className="hero-editor-fields">
        <section className="hero-modal-block">
          <h3>1. Where should it appear?</h3>
          <div className="hero-placement-options" role="radiogroup" aria-label="Banner placement">
            {(["MAIN", "SIDE"] as HeroPlacement[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={placement === option}
                className={`hero-placement-option${placement === option ? " is-selected" : ""}`}
                disabled={placementFull(option)}
                onClick={() => setPlacement(option)}
              >
                <span className={`hero-placement-diagram is-${option.toLowerCase()}`} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <strong>{option === "MAIN" ? "Main slide" : "Side card"}</strong>
                <small>
                  {option === "MAIN"
                    ? `Large rotating banner · ${placementCounts.MAIN}/${HERO_LIMITS.MAIN} used`
                    : `Small tile beside the slides · ${placementCounts.SIDE}/${HERO_LIMITS.SIDE} used`}
                </small>
              </button>
            ))}
          </div>
          {isSide && !sideCardsShown && (
            <p className="hero-modal-note">The hero is set to full width, so side cards are saved but not shown.</p>
          )}
        </section>

        <section className="hero-modal-block">
          <h3>2. Text</h3>
          {COPY_FIELDS.map(({ field, label, hint, multiline }) => (
            <Row key={field} className="g-3 mb-2">
              {(["", "Ar"] as const).map((suffix) => {
                const key = `${field}${suffix}`;
                const id = `hero-${key}`;
                return (
                  <Col md={6} key={key}>
                    <Form.Label htmlFor={id}>
                      {label} {suffix ? "(Arabic)" : "(English)"}
                    </Form.Label>
                    {multiline ? (
                      <Form.Control
                        id={id}
                        as="textarea"
                        rows={2}
                        dir={suffix ? "rtl" : undefined}
                        value={copy[key] ?? ""}
                        onChange={(event) => setCopy((current) => ({ ...current, [key]: event.target.value }))}
                      />
                    ) : (
                      <Form.Control
                        id={id}
                        dir={suffix ? "rtl" : undefined}
                        value={copy[key] ?? ""}
                        onChange={(event) => setCopy((current) => ({ ...current, [key]: event.target.value }))}
                      />
                    )}
                    {hint && !suffix && <Form.Text>{hint}</Form.Text>}
                  </Col>
                );
              })}
            </Row>
          ))}
        </section>

        <section className="hero-modal-block">
          <h3>3. Link</h3>
          <Row className="g-3">
            <Col md={4}>
              <Form.Label htmlFor="hero-link-mode">Banner opens</Form.Label>
              <Form.Select
                id="hero-link-mode"
                value={linkMode}
                onChange={(event) => {
                  setLinkMode(event.target.value as LinkMode);
                  setLinkValue("");
                }}
              >
                <option value="category">A category</option>
                <option value="product">A product</option>
                <option value="custom">A custom URL</option>
                <option value="none">All products (default)</option>
              </Form.Select>
            </Col>
            <Col md={8}>
              {linkMode === "category" && (
                <>
                  <Form.Label htmlFor="hero-link-category">Category</Form.Label>
                  <Form.Select id="hero-link-category" value={linkValue} onChange={(event) => setLinkValue(event.target.value)}>
                    <option value="">Choose a category…</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category.slug}>
                        {category.name}
                      </option>
                    ))}
                    {linkValue && !categories.some((category) => category.slug === linkValue) && (
                      <option value={linkValue}>{linkValue}</option>
                    )}
                  </Form.Select>
                </>
              )}
              {linkMode === "product" && (
                <>
                  <Form.Label htmlFor="hero-link-product">Product</Form.Label>
                  {linkValue && (
                    <div className="cms-chip-list mb-2">
                      <span className="cms-chip">
                        {productResults.find((product) => product.slug === linkValue)?.name ?? linkValue}
                        <button type="button" aria-label="Clear product" onClick={() => setLinkValue("")}>
                          ×
                        </button>
                      </span>
                    </div>
                  )}
                  <div className="cms-product-search">
                    <Form.Control
                      id="hero-link-product"
                      placeholder="Search products by name…"
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                    />
                    {productQuery.trim().length >= 2 && productResults.length > 0 && (
                      <div className="cms-product-results">
                        {productResults.map((product) => (
                          <button
                            key={product._id}
                            type="button"
                            onClick={() => {
                              setLinkValue(product.slug);
                              setProductQuery("");
                            }}
                          >
                            {product.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
              {linkMode === "custom" && (
                <>
                  <Form.Label htmlFor="hero-link-custom">URL</Form.Label>
                  <Form.Control
                    id="hero-link-custom"
                    placeholder="/store/search?q=oud or https://…"
                    value={linkValue}
                    onChange={(event) => setLinkValue(event.target.value)}
                  />
                </>
              )}
              {linkMode === "none" && <p className="hero-modal-note mt-4">Clicking the banner opens the full catalog.</p>}
              {linkUrl && <Form.Text className="d-block">Link: {linkUrl}</Form.Text>}
            </Col>
          </Row>
        </section>

        <section className="hero-modal-block">
          <h3>4. Images &amp; video</h3>
          <Row className="g-3">
            <Col md={6}>
              {media(
                "image",
                "Background image (desktop)",
                item?.imageUrl,
                isSide ? "Recommended 800 × 600 px." : "Recommended 1600 × 800 px (2:1). Keep key content away from the edges.",
              )}
            </Col>
            <Col md={6}>
              {media(
                "mobileImage",
                "Background image (phones, optional)",
                item?.mobileImageUrl,
                "Portrait crop shown on screens under 640 px, e.g. 800 × 1000 px.",
              )}
            </Col>
            <Col md={6}>
              {media(
                "secondaryImage",
                "Product cut-out (optional)",
                item?.secondaryImageUrl,
                "Transparent PNG shown on the right of the banner.",
              )}
            </Col>
            <Col md={6}>{media("logo", "Logo (optional)", item?.logoUrl)}</Col>
            {!isSide && (
              <Col md={12}>
                {media("backgroundVideo", "Background video (optional)", item?.backgroundVideoUrl, undefined, true)}
              </Col>
            )}
          </Row>
        </section>

        <section className="hero-modal-block">
          <h3>5. Appearance</h3>
          <Row className="g-3 align-items-end">
            <Col md={4}>
              <Form.Label htmlFor="hero-theme">Text style</Form.Label>
              <Form.Select id="hero-theme" value={textTheme} onChange={(event) => setTextTheme(event.target.value as HeroTextTheme)}>
                <option value="AUTO">Automatic</option>
                <option value="PANEL">Dark text on a white panel</option>
                <option value="DARK">Dark text (for light images)</option>
                <option value="LIGHT">White text (for dark images)</option>
              </Form.Select>
            </Col>
            {!isSide && (
              <Col md={4}>
                <Form.Label>Text position</Form.Label>
                <div className="hero-segmented" role="radiogroup" aria-label="Text position">
                  {(["START", "CENTER", "END"] as HeroTextAlign[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={textAlign === option}
                      className={textAlign === option ? "is-selected" : undefined}
                      onClick={() => setTextAlign(option)}
                    >
                      {option === "START" ? "Left" : option === "CENTER" ? "Center" : "Right"}
                    </button>
                  ))}
                </div>
              </Col>
            )}
            {textTheme === "LIGHT" && !isSide && (
              <Col md={4}>
                <Form.Label htmlFor="hero-overlay">Image darkening: {overlay}%</Form.Label>
                <Form.Range
                  id="hero-overlay"
                  min={0}
                  max={80}
                  step={5}
                  value={overlay}
                  onChange={(event) => setOverlay(Number(event.target.value))}
                />
              </Col>
            )}
          </Row>
        </section>

        <section className="hero-modal-block">
          <h3>6. Schedule &amp; visibility</h3>
          <Row className="g-3 align-items-end">
            <Col md={4}>
              <Form.Label htmlFor="hero-starts">Start showing</Form.Label>
              <Form.Control id="hero-starts" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
            </Col>
            <Col md={4}>
              <Form.Label htmlFor="hero-ends">Stop showing</Form.Label>
              <Form.Control id="hero-ends" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
            </Col>
            <Col md={4}>
              <Form.Check
                type="switch"
                id="hero-active"
                label="Visible on the website"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
              />
            </Col>
          </Row>
          <Form.Text>Leave dates empty to show the banner until you hide it. Times use your computer&apos;s time zone.</Form.Text>
        </section>
        </div>
        <HeroDraftPreview draft={draft} items={items} settings={settings} sideCardsShown={sideCardsShown} />
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div className="role-modal-actions">
          <button type="button" className="role-btn role-btn-close" onClick={onHide}>
            Cancel
          </button>
          <button type="button" className="role-btn role-btn-create" disabled={saving} onClick={save}>
            {saving ? "Saving…" : item ? "Save banner" : "Add banner"}
          </button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
