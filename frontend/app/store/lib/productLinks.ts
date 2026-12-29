/** Build a shareable product URL, keeping the ID as a fallback for changed slugs. */
export function productHref(slug?: string, productId?: string) {
  const clean = (value?: string) => {
    const text = (value ?? "").trim();
    return ["", "undefined", "null"].includes(text.toLowerCase()) ? "" : text;
  };
  const key = clean(slug) || clean(productId);
  const id = clean(productId);
  if (!key) return "/store/product";
  const query = id && id !== key ? `?id=${encodeURIComponent(id)}` : "";
  return `/store/product/${encodeURIComponent(key)}${query}`;
}
