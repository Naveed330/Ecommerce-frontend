import { useEffect, useRef, type TouchEvent } from "react";
import { FiChevronLeft, FiChevronRight, FiMaximize2, FiX } from "react-icons/fi";
import { useLocale } from "../locale/LocaleContext";

interface GalleryProps {
  images: string[];
  name: string;
  discount: number;
  index: number;
  select: (index: number) => void;
}

export default function ProductGallery({ images, name, discount, index, select }: GalleryProps) {
  const { t, dir } = useLocale();
  const viewer = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<React.Touch | null>(null);
  const move = (step: number) => select((index + step + images.length) % images.length);

  useEffect(() => {
    const row = strip.current;
    const thumb = row?.children[index];
    if (!row || !thumb) return;
    const frame = row.getBoundingClientRect();
    const item = thumb.getBoundingClientRect();
    if (item.left < frame.left || item.right > frame.right) {
      row.scrollLeft += item.left - frame.left + (item.width - frame.width) / 2;
    }
  }, [index, images]);

  const swipe = {
    onTouchStart(event: TouchEvent) {
      touch.current = event.touches.length === 1 ? event.touches[0] : null;
    },
    onTouchCancel() { touch.current = null; },
    onTouchEnd(event: TouchEvent) {
      const start = touch.current;
      const end = event.changedTouches[0];
      touch.current = null;
      if (!start || !end || event.touches.length) return;
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - start.clientY))) {
        move((dx < 0) === (dir === "ltr") ? 1 : -1);
      }
    },
  };

  const controls = images.length > 1 && (
    <div className="store-pdp-gallery-controls">
      <button type="button" aria-label={t("slider.prev")} onClick={() => move(-1)}>
        <FiChevronLeft aria-hidden="true" />
      </button>
      <span aria-live="polite" dir="ltr">{index + 1} / {images.length}</span>
      <button type="button" aria-label={t("slider.next")} onClick={() => move(1)}>
        <FiChevronRight aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="store-pdp-gallery" onKeyDown={event => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      move((event.key === "ArrowRight") === (dir === "ltr") ? 1 : -1);
    }}>
      <div className="store-details-gallery-main" {...swipe}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={images[index]} className="store-details-main-img store-pdp-main-img"
          src={images[index]} alt={name} draggable={false} />
        {discount > 0 && <span className="store-pdp-badge">-{discount}%</span>}
        <button type="button" className="pdp-expand" aria-haspopup="dialog"
          aria-label={t("product.enlarge")} onClick={() => viewer.current?.showModal()}>
          <FiMaximize2 size={18} aria-hidden="true" />
        </button>
        {controls}
      </div>
      {images.length > 1 && (
        <div className="store-details-thumbs" ref={strip}>
          {images.map((src, i) => (
            <button key={src} type="button" aria-pressed={i === index}
              aria-label={t("product.showImage", { number: i + 1 })}
              className={i === index ? "store-details-thumb is-active" : "store-details-thumb"}
              onClick={() => select(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="store-pdp-thumb-img" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={viewer} className="pdp-viewer" aria-label={name} {...swipe}>
        <button type="button" className="pdp-expand" aria-label={t("checkout.close")}
          onClick={() => viewer.current?.close()}><FiX size={22} /></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[index]} alt={name} />
        {controls}
      </dialog>
    </div>
  );
}
