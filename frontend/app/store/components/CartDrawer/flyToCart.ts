// Animates a ghost copy of a product image from its card into the header bag icon
// (any element marked with `data-cart-target`). Purely decorative; no-ops when the
// target is hidden or the user prefers reduced motion.
export function flyToCart(source: HTMLElement | null) {
  if (!source || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const target = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]")).find(
    (el) => el.getClientRects().length > 0,
  );
  if (!target) return;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width === 0 || to.width === 0) return;

  const ghost = source.cloneNode(true) as HTMLElement;
  const size = Math.min(from.width, from.height, 220);
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${from.left + (from.width - size) / 2}px`,
    top: `${from.top + (from.height - size) / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    margin: "0",
    padding: "0",
    objectFit: "contain",
    zIndex: "1000",
    pointerEvents: "none",
    borderRadius: "50%",
    background: "#fff",
    boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
  } satisfies Partial<CSSStyleDeclaration>);
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  document.body.appendChild(ghost);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);

  const animation = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.25 - 80}px) scale(0.55)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.4 },
    ],
    { duration: 850, easing: "cubic-bezier(0.55, 0, 0.35, 1)" },
  );

  animation.onfinish = () => {
    ghost.remove();
    target.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(0.92)" }, { transform: "scale(1)" }],
      { duration: 450, easing: "ease-out" },
    );
  };
}
