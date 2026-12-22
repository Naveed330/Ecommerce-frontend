// Arabic support for *dynamic* data (API / CMS / catalog), which only the backend can
// truly translate. Resolution order when Arabic is active:
//   1. An Arabic field on the source object (nameAr, name_ar, translations.ar.name, { en, ar } …)
//   2. A curated perfume-store glossary (exact phrases, then word-by-word when every word is known)
//   3. The original text (unknown brand names are left untouched rather than half-translated)

type Source = Record<string, unknown> | null | undefined;

const ARABIC_CHARS = /[\u0600-\u06FF]/;

const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

// Whole-phrase translations: catalog names, categories and common merchandising labels.
const PHRASES: Record<string, string> = {
  "arabic perfumes": "عطور عربية",
  "arabic perfume": "عطر عربي",
  "french perfumes": "عطور فرنسية",
  "french perfume": "عطر فرنسي",
  "arabic bakhoor": "بخور عربي",
  "hair perfume": "عطر الشعر",
  "hair perfumes": "عطور الشعر",
  "body mist": "رذاذ الجسم",
  "perfume oil": "دهن عطر",
  "perfume oils": "دهون عطرية",
  "home fragrance": "عطور منزلية",
  "home fragrances": "عطور منزلية",
  "gift sets": "مجموعات الهدايا",
  "gift set": "مجموعة هدايا",
  "new arrival": "وصل حديثاً",
  "new arrivals": "وصل حديثاً",
  "best seller": "الأكثر مبيعاً",
  "best sellers": "الأكثر مبيعاً",
  "elegant oud": "عود أنيق",
  "mid night": "منتصف الليل",
  "midnight": "منتصف الليل",
  "mood air freshener": "معطر جو مود",
  "royal oud bakhoor": "بخور العود الملكي",
  "signature trio": "الثلاثية المميزة",
  "oud gift card": "بطاقة هدية العود",
  "bakhoor & oud duo": "ثنائي البخور والعود",
  "mid night gift box": "صندوق هدايا منتصف الليل",
  "elegant oud collection": "مجموعة العود الأنيق",
  "oudwood boutique": "أودوود بوتيك",
  "stylevora": "ستايلفورا",
};

// Word-level glossary (multi-word keys are matched greedily first). Arabic places the
// noun before its modifiers, so known English sequences are emitted in reverse order.
const WORDS: Record<string, string> = {
  "air freshener": "معطر جو",
  "room spray": "معطر غرف",
  "eau de parfum": "ماء عطر",
  "eau de toilette": "ماء تواليت",
  "gift card": "بطاقة هدية",
  "gift box": "صندوق هدايا",
  "incense burner": "مبخرة",
  "mid night": "منتصف الليل",
  "best seller": "الأكثر مبيعاً",
  perfume: "عطر",
  perfumes: "عطور",
  fragrance: "عطر",
  fragrances: "عطور",
  scent: "عطر",
  scents: "عطور",
  arabic: "عربي",
  arabian: "عربي",
  french: "فرنسي",
  oriental: "شرقي",
  oud: "عود",
  bakhoor: "بخور",
  bukhoor: "بخور",
  incense: "بخور",
  mukhammaria: "مخمرية",
  musk: "مسك",
  amber: "عنبر",
  rose: "ورد",
  roses: "ورود",
  saffron: "زعفران",
  sandalwood: "صندل",
  vanilla: "فانيليا",
  jasmine: "ياسمين",
  leather: "جلد",
  wood: "خشب",
  woods: "أخشاب",
  oil: "زيت",
  oils: "زيوت",
  hair: "الشعر",
  body: "الجسم",
  mist: "رذاذ",
  spray: "بخاخ",
  candle: "شمعة",
  candles: "شموع",
  burner: "مبخرة",
  home: "منزل",
  collection: "مجموعة",
  collections: "مجموعات",
  set: "مجموعة",
  sets: "مجموعات",
  gift: "هدية",
  gifts: "هدايا",
  box: "صندوق",
  card: "بطاقة",
  package: "باقة",
  packages: "باقات",
  bundle: "باقة",
  bundles: "باقات",
  trio: "ثلاثية",
  duo: "ثنائي",
  signature: "مميزة",
  royal: "ملكي",
  elegant: "أنيق",
  luxury: "فاخر",
  premium: "فاخر",
  classic: "كلاسيكي",
  exclusive: "حصري",
  limited: "محدود",
  edition: "إصدار",
  new: "جديد",
  sale: "تخفيضات",
  offers: "عروض",
  offer: "عرض",
  deals: "عروض",
  men: "رجالي",
  women: "نسائي",
  unisex: "للجنسين",
  night: "ليل",
  nights: "ليالي",
  midnight: "منتصف الليل",
  mood: "مود",
  amour: "أمور",
  black: "أسود",
  white: "أبيض",
  gold: "ذهبي",
  golden: "ذهبي",
  accessories: "إكسسوارات",
  edp: "ماء عطر",
};

const CONNECTORS = new Set(["&", "and", "+"]);

// Sizes/quantities ("100ML", "50 ml", "3pcs") stay at the end, as in Arabic retail listings.
const UNIT_TOKEN = /^(\d+(?:[.,]\d+)?)(ml|g|gm|kg|oz|pcs?)?$/i;
const UNIT_AR: Record<string, string> = { ml: "مل", g: "غ", gm: "غ", kg: "كغ", oz: "أونصة", pc: "قطعة", pcs: "قطع" };

export function translateGlossary(text: string): string {
  const key = norm(text);
  if (!key || ARABIC_CHARS.test(text)) return text;
  if (PHRASES[key]) return PHRASES[key];

  const words = key.split(" ");
  const parts: string[] = [];
  const tail: string[] = [];

  for (let i = 0; i < words.length; ) {
    let matched = false;
    for (let len = Math.min(3, words.length - i); len >= 1; len--) {
      const chunk = words.slice(i, i + len).join(" ");
      const value = PHRASES[chunk] ?? WORDS[chunk];
      if (value) {
        parts.push(value);
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const word = words[i];
    const unit = word.match(UNIT_TOKEN);
    if (unit) {
      tail.push(unit[2] ? `${unit[1]} ${UNIT_AR[unit[2].toLowerCase()] ?? unit[2]}` : unit[1]);
      i++;
      continue;
    }
    if (CONNECTORS.has(word)) {
      parts.push("و");
      i++;
      continue;
    }
    // An unknown word is most likely a brand/product name: keep the original text intact.
    return text;
  }

  // Reverse modifier order inside each "and"-separated group, keep group order, and attach
  // the conjunction to the next group ("Rose & Oud" → "ورد وعود").
  const groups: string[][] = [[]];
  for (const part of parts) {
    if (part === "و") groups.push([]);
    else groups[groups.length - 1].push(part);
  }
  const phrase = groups
    .filter((group) => group.length > 0)
    .map((group, index) => {
      const text = [...group].reverse().join(" ");
      return index === 0 ? text : `و${text}`;
    })
    .join(" ");
  return [phrase, ...tail].filter(Boolean).join(" ");
}

const asText = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;

/** Returns an Arabic value for `field` if the API/CMS object carries one. */
export function pickArabicField(source: Source, field: string): string | undefined {
  if (!source || typeof source !== "object") return undefined;
  const cap = field.charAt(0).toUpperCase() + field.slice(1);
  const record = source as Record<string, unknown>;

  const direct =
    asText(record[`${field}Ar`]) ??
    asText(record[`${field}_ar`]) ??
    asText(record[`${field}AR`]) ??
    asText(record[`${field}Arabic`]) ??
    asText(record[`arabic${cap}`]) ??
    asText(record[`ar${cap}`]);
  if (direct) return direct;

  const nested = record[field];
  if (nested && typeof nested === "object") {
    const ar = asText((nested as Record<string, unknown>).ar);
    if (ar) return ar;
  }

  for (const container of [record.translations, record.i18n, record.locales]) {
    if (container && typeof container === "object") {
      const ar = (container as Record<string, unknown>).ar;
      if (ar && typeof ar === "object") {
        const value = asText((ar as Record<string, unknown>)[field]);
        if (value) return value;
      }
    }
  }

  const arBlock = record.ar;
  if (arBlock && typeof arBlock === "object") {
    return asText((arBlock as Record<string, unknown>)[field]);
  }
  return undefined;
}

/** English value for a field that may be stored as `{ en, ar }`. */
export function pickEnglishField(source: Source, field: string): string | undefined {
  if (!source || typeof source !== "object") return undefined;
  const value = (source as Record<string, unknown>)[field];
  if (value && typeof value === "object") return asText((value as Record<string, unknown>).en);
  return asText(value);
}
