"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

export interface CarouselState {
  canPrev: boolean;
  canNext: boolean;
  /** 0..1 scroll position along the track. */
  progress: number;
  /** Visible fraction of the track (0..1], used to size the progress thumb. */
  visible: number;
  overflow: boolean;
  pages: number;
  page: number;
}

interface UseCarouselOptions {
  /** Auto-advance interval; omitted/0 disables autoplay. */
  autoplayMs?: number;
  /** Wrap from the last page back to the first (and vice versa). */
  loop?: boolean;
}

const DRAG_THRESHOLD_PX = 6;

const initialState: CarouselState = {
  canPrev: false,
  canNext: false,
  progress: 0,
  visible: 1,
  overflow: false,
  pages: 1,
  page: 0,
};

const directionOf = (el: HTMLElement | null) =>
  el && getComputedStyle(el).direction === "rtl" ? -1 : 1;

const slideSize = (el: HTMLElement) => {
  const firstSlide = el.firstElementChild as HTMLElement | null;
  const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
  return firstSlide ? firstSlide.offsetWidth + gap : el.clientWidth;
};

// Scroll-snap based slider: native touch swiping, mouse drag-to-scroll, arrow/dot paging,
// optional autoplay that pauses on hover/focus/off-screen, and RTL-aware scrolling.
export function useCarousel<T extends HTMLElement = HTMLDivElement>({
  autoplayMs = 0,
  loop = false,
}: UseCarouselOptions = {}) {
  const trackRef = useRef<T>(null);
  const [state, setState] = useState<CarouselState>(initialState);
  const hovered = useRef(false);
  const focused = useRef(false);
  const onScreen = useRef(true);
  const drag = useRef({ active: false, moved: false, startX: 0, startScroll: 0, pointerId: -1 });
  const suppressClick = useRef(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const max = el.scrollWidth - el.clientWidth;
    const position = Math.abs(el.scrollLeft);
    const overflow = max > 2;
    const pages = overflow ? Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05)) : 1;
    const atEnd = position >= max - 2;
    const page = atEnd ? pages - 1 : Math.min(pages - 1, Math.round(position / el.clientWidth));

    const next: CarouselState = {
      canPrev: overflow && position > 2,
      canNext: overflow && !atEnd,
      progress: overflow ? Math.min(1, position / max) : 0,
      visible: el.scrollWidth > 0 ? Math.min(1, el.clientWidth / el.scrollWidth) : 1,
      overflow,
      pages,
      page,
    };

    setState((prev) =>
      prev.canPrev === next.canPrev &&
      prev.canNext === next.canNext &&
      Math.abs(prev.progress - next.progress) < 0.001 &&
      Math.abs(prev.visible - next.visible) < 0.001 &&
      prev.overflow === next.overflow &&
      prev.pages === next.pages &&
      prev.page === next.page
        ? prev
        : next,
    );
  }, []);

  const scrollToPage = useCallback((index: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: directionOf(el) * index * el.clientWidth, behavior: "smooth" });
  }, []);

  const step = useCallback(
    (delta: 1 | -1) => {
      const el = trackRef.current;
      if (!el) return;

      const max = el.scrollWidth - el.clientWidth;
      const position = Math.abs(el.scrollLeft);
      const dir = directionOf(el);

      if (loop && delta === 1 && position >= max - 2) {
        el.scrollTo({ left: 0, behavior: "smooth" });
        return;
      }
      if (loop && delta === -1 && position <= 2) {
        el.scrollTo({ left: dir * max, behavior: "smooth" });
        return;
      }

      el.scrollBy({ left: dir * delta * el.clientWidth, behavior: "smooth" });
    },
    [loop],
  );

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    update();
    el.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(el);
    const mutations = new MutationObserver(update);
    mutations.observe(el, { childList: true });

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
    });
    visibility.observe(el);

    return () => {
      el.removeEventListener("scroll", update);
      resize.disconnect();
      mutations.disconnect();
      visibility.disconnect();
    };
  }, [update]);

  useEffect(() => {
    if (!autoplayMs) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const timer = window.setInterval(() => {
      if (hovered.current || focused.current || drag.current.active) return;
      if (!onScreen.current || document.visibilityState !== "visible") return;
      const el = trackRef.current;
      if (!el || el.scrollWidth - el.clientWidth <= 2) return;

      const max = el.scrollWidth - el.clientWidth;
      if (Math.abs(el.scrollLeft) >= max - 2) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        // Autoplay advances one slide at a time for a calmer motion than full pages.
        el.scrollBy({ left: directionOf(el) * slideSize(el), behavior: "smooth" });
      }
    }, autoplayMs);

    return () => window.clearInterval(timer);
  }, [autoplayMs]);

  const onPointerDown = (event: ReactPointerEvent<T>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    drag.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startScroll: el.scrollLeft,
      pointerId: event.pointerId,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<T>) => {
    const el = trackRef.current;
    const current = drag.current;
    if (!el || !current.active) return;
    // Button was released outside the track before capture kicked in.
    if (event.buttons === 0) {
      endDrag();
      return;
    }

    const dx = event.clientX - current.startX;
    if (!current.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      current.moved = true;
      el.setPointerCapture(current.pointerId);
      el.dataset.dragging = "true";
    }
    el.scrollLeft = current.startScroll - dx;
  };

  const endDrag = () => {
    const el = trackRef.current;
    const current = drag.current;
    if (!current.active) return;
    current.active = false;

    if (current.moved && el) {
      suppressClick.current = true;
      if (el.hasPointerCapture(current.pointerId)) el.releasePointerCapture(current.pointerId);
      delete el.dataset.dragging;

      // Settle on the nearest slide once snapping is re-enabled.
      const size = slideSize(el);
      const index = Math.round(Math.abs(el.scrollLeft) / size);
      el.scrollTo({ left: directionOf(el) * index * size, behavior: "smooth" });
    }
  };

  // A drag that ends over a link must not also navigate.
  const onClickCapture = (event: ReactMouseEvent<T>) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const trackProps = {
    ref: trackRef,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: endDrag,
    onClickCapture,
    onDragStart: (event: ReactDragEvent<T>) => event.preventDefault(),
  };

  const containerProps = {
    onPointerEnter: () => {
      hovered.current = true;
    },
    onPointerLeave: () => {
      hovered.current = false;
    },
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
    },
  };

  return {
    ...state,
    trackProps,
    containerProps,
    prev: () => step(-1),
    next: () => step(1),
    scrollToPage,
  };
}
