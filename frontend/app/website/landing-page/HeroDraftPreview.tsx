"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FiMonitor, FiSmartphone } from "react-icons/fi";
import "@/app/store/store.css";
import { CmsHeroGrid } from "@/app/store/components/HeroGrid/HeroGrid";
import { isHeroItemLive, type HeroSettings, type LandingItem } from "../landingPageTypes";

export default function HeroDraftPreview({ draft, items, settings, sideCardsShown }: {
  draft: LandingItem;
  items: LandingItem[];
  settings: HeroSettings;
  sideCardsShown: boolean;
}) {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [previewTime] = useState(() => new Date());
  const stageWidth = device === "desktop" ? 1100 : 390;
  const stageHeight = device === "desktop" ? 420 : 550;

  useEffect(() => {
    if (!frame.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const others = items.filter((item) => item._id !== draft._id && isHeroItemLive(item, previewTime));
  const previewItems = [draft, ...others];
  if (draft.placement === "SIDE" && !previewItems.some((item) => item.placement !== "SIDE")) {
    previewItems.unshift({ _id: "preview-main", placement: "MAIN", title: "Main slide preview" });
  }
  const scale = width / stageWidth;

  return (
    <aside className="hero-draft-preview" aria-label="Live banner preview">
      <div className="hero-draft-preview-head">
        <div><strong>Live preview</strong><p>Updates as you edit</p></div>
        <div className="hero-device-toggle" role="group" aria-label="Preview device">
          <button type="button" aria-pressed={device === "desktop"} className={device === "desktop" ? "is-selected" : ""} onClick={() => setDevice("desktop")}><FiMonitor /> Desktop</button>
          <button type="button" aria-pressed={device === "phone"} className={device === "phone" ? "is-selected" : ""} onClick={() => setDevice("phone")}><FiSmartphone /> Phone</button>
        </div>
      </div>
      {draft.placement === "SIDE" && !sideCardsShown ? (
        <p className="hero-modal-note">Choose the slides + side cards layout to preview this card.</p>
      ) : (
        <div ref={frame} className={`hero-draft-frame is-${device}`}
          style={{ "--draft-scale": scale, "--draft-width": `${stageWidth}px`, "--draft-height": `${stageHeight}px`, aspectRatio: `${stageWidth} / ${stageHeight}` } as CSSProperties}
          onClickCapture={(event) => {
            if ((event.target as HTMLElement).closest("a")) event.preventDefault();
          }}>
          <div className="store-page hero-draft-stage">
            <CmsHeroGrid items={previewItems} settings={{ ...settings, autoplay: false }} trackClicks={false} />
          </div>
        </div>
      )}
      <p className="hero-draft-help">Preview shows this banner first. Changes go live after saving and publishing.</p>
    </aside>
  );
}
