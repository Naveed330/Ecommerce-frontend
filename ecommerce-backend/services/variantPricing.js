function hundredths(value, field) {
  const amount = Number(value);
  const units = Math.round(amount * 100);
  if (!['number', 'string'].includes(typeof value) || String(value).trim() === '' ||
      !Number.isSafeInteger(units) || units < 0 || units / 100 !== amount) {
    throw Object.assign(new Error(field + ' must be non-negative with up to two decimal places'), { statusCode: 400 });
  }
  return units;
}

// Only use the pre-discount price as the base, including when replacing an existing sale.
function discountFields(input, existing) {
  if (input.discountPercentage === undefined) {
    return input.sellingPrice !== undefined || input.compareAtPrice !== undefined
      ? { discountPercentage: null, saleStartsAt: null, saleEndsAt: null } : {};
  }
  const points = hundredths(input.discountPercentage, 'Discount percentage');
  if (points > 10000) {
    throw Object.assign(new Error('Discount cannot exceed 100%'), { statusCode: 400 });
  }
  const previous = existing && existing.compareAtPrice > existing.sellingPrice
    ? existing.compareAtPrice : existing?.sellingPrice;
  const cents = hundredths(input.regularPrice ?? input.sellingPrice ?? previous, 'Regular price');
  if (!Number.isSafeInteger(cents * 10000)) {
    throw Object.assign(new Error('Regular price is too large'), { statusCode: 400 });
  }
  let schedule = {};
  if (input.saleDurationDays !== undefined || input.saleStartsAt !== undefined || points === 0) {
    const days = Number(input.saleDurationDays);
    if (!points || input.saleDurationDays === null || input.saleDurationDays === '') {
      schedule = { saleStartsAt: null, saleEndsAt: null };
    } else {
      const start = input.saleStartsAt ? new Date(input.saleStartsAt) : new Date();
      if (!Number.isInteger(days) || days < 1 || days > 3650 || !Number.isFinite(start.getTime())) {
        throw Object.assign(new Error('Sale duration must be 1–3650 days with a valid start time'), { statusCode: 400 });
      }
      schedule = { saleStartsAt: start, saleEndsAt: new Date(start.getTime() + days * 86400000) };
    }
  } else if (!existing) {
    schedule = { saleStartsAt: null, saleEndsAt: null };
  }
  return {
    ...schedule,
    discountPercentage: points / 100,
    compareAtPrice: points > 0 ? cents / 100 : null,
    sellingPrice: Math.round(cents * (10000 - points) / 10000) / 100,
  };
}

// Public prices and checkout use the same clock-based calculation.
function effectiveVariantPricing(variant, now = Date.now()) {
  if (!variant) return variant;
  const starts = variant.saleStartsAt ? new Date(variant.saleStartsAt).getTime() : -Infinity;
  const ends = variant.saleEndsAt ? new Date(variant.saleEndsAt).getTime() : Infinity;
  if (now >= starts && now < ends) return variant;
  if (variant.compareAtPrice == null) return variant;
  return { ...variant, sellingPrice: Number(variant.compareAtPrice), compareAtPrice: null, discountPercentage: null };
}

module.exports = { discountFields, effectiveVariantPricing };
