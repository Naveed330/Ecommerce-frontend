"use client";

import { useEffect, useState } from "react";
import { FiArrowUp } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./StoreMotion.css";

type RevealVariant = "up" | "left" | "right" | "zoom" | "fade";

// Storefront elements that animate in when scrolled into view. Siblings matching the same
// selector are staggered automatically, so components don't need any extra markup.
const REVEAL_TARGETS: { selector: string; variant: RevealVariant }[] = [
    { selector: ".store-section-head", variant: "up" },
    { selector: ".store-product-grid > .store-product-card, .store-carousel-slide", variant: "up" },
    { selector: ".store-category-tile, .store-testimonial, .store-quad-card", variant: "up" },
    { selector: ".store-deal-bar", variant: "up" },
    { selector: ".store-paym-intro", variant: "left" },
    { selector: ".store-paym-tile", variant: "up" },
    { selector: ".store-newsletter-inner", variant: "zoom" },
    { selector: ".store-promo-card", variant: "up" },
    { selector: ".store-gift-copy", variant: "left" },
    { selector: ".store-gift-media", variant: "right" },
    { selector: ".store-discount-copy", variant: "left" },
    { selector: ".store-discount-product", variant: "zoom" },
    { selector: ".store-footer-brand, .store-footer-column", variant: "up" },
    { selector: ".store-footer-bottom > *", variant: "fade" },
    { selector: ".store-breadcrumb, .store-page-title, .store-category-intro", variant: "up" },
    { selector: ".store-details-gallery-main, .store-details-thumbs", variant: "zoom" },
    { selector: ".store-details-info > *", variant: "up" },
    { selector: ".store-reviews-title, .store-review-card", variant: "up" },
    { selector: ".store-filter-panel", variant: "left" },
    { selector: ".store-category-toolbar, .store-pagination", variant: "fade" },
    { selector: ".store-cart-row, .store-order-row, .store-order-track", variant: "up" },
    { selector: ".store-summary-panel, .store-panel, .store-contact-panel", variant: "up" },
    { selector: ".store-help-sidebar", variant: "left" },
    { selector: ".store-help-content", variant: "right" },
    { selector: ".store-co-header, .store-co-card, .store-co-item", variant: "up" },
];

const STAGGER_MS = 90;
const MAX_STAGGER_STEPS = 4;

const scoped = (selector: string) =>
    selector
        .split(",")
        .map((part) => `.store-page ${part.trim()}`)
        .join(", ");

const StoreMotion = () => {
    const { t } = useLocale();
    const [showTop, setShowTop] = useState(false);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const root = document.documentElement;
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    (entry.target as HTMLElement).dataset.revealed = "true";
                    observer.unobserve(entry.target);
                }
            },
            { threshold: 0.12 }
        );

        // Tracked per effect run so a re-run (e.g. React Strict Mode) re-observes pending elements.
        const seen = new WeakSet<Element>();

        const tag = () => {
            for (const { selector, variant } of REVEAL_TARGETS) {
                document.querySelectorAll<HTMLElement>(scoped(selector)).forEach((el) => {
                    if (seen.has(el)) return;
                    seen.add(el);
                    if (el.dataset.revealed) return;

                    const siblings = el.parentElement
                        ? Array.from(el.parentElement.children).filter((child) => child.matches(selector))
                        : [el];
                    const step = Math.max(0, siblings.indexOf(el)) % MAX_STAGGER_STEPS;
                    el.style.setProperty("--reveal-delay", `${step * STAGGER_MS}ms`);

                    // Content already on screen stays put; the page-enter animation covers it.
                    const rect = el.getBoundingClientRect();
                    const inView = rect.top < window.innerHeight && rect.bottom > 0;
                    el.dataset.reveal = variant;
                    if (inView) el.dataset.revealed = "true";
                    else observer.observe(el);
                });
            }
        };

        root.classList.add("store-motion");
        tag();

        // Pick up content rendered later (client navigation, pagination, toggled panels).
        let frame = 0;
        const mutations = new MutationObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(tag);
        });
        mutations.observe(document.body, { childList: true, subtree: true });

        return () => {
            cancelAnimationFrame(frame);
            mutations.disconnect();
            observer.disconnect();
            root.classList.remove("store-motion");
        };
    }, []);

    useEffect(() => {
        const onScroll = () => setShowTop(window.scrollY > 700);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <button
            type="button"
            className={`store-back-to-top${showTop ? " is-visible" : ""}`}
            aria-label={t("common.backToTop")}
            aria-hidden={!showTop}
            tabIndex={showTop ? 0 : -1}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
            <FiArrowUp size={20} />
        </button>
    );
};

export default StoreMotion;
