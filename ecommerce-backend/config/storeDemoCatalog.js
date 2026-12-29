// Server-side prices for the storefront's built-in demo products (those not stored in MongoDB).
// Keep in sync with ecommerce/app/store/components/StoreHome/productsData.ts and checkout/checkoutData.ts.
// `paymentMethods` lists the checkout methods an item may be paid with; omit it to allow every method.

const IMG = {
  midnight: '/store/images/new-arrival-bottle.png',
  midnightAlt: '/store/images/promo-perfumes-bottle.png',
  elegantOud: '/store/images/product-elegant-oud-hero.png',
  mood: '/store/images/best-seller-spray.png',
  bakhoor: '/store/images/promo-bakhoor-jar.png',
  giftCard: '/store/images/gift-card.png',
  trio: '/store/images/packages-set.png',
};

// Gift cards are stored value, so BNPL providers and cash on delivery don't accept them.
const GIFT_CARD_METHODS = ['STRIPE', 'PAYPAL'];

const DEMO_PRODUCTS = [
  { id: 'elegant-oud', name: 'Elegant Oud', price: 150, image: '/store/checkout/order-product.png' },

  { id: 'na-1', name: 'Mid Night', price: 150, image: IMG.midnight },
  { id: 'na-2', name: 'Elegant Oud', price: 240, image: IMG.elegantOud },
  { id: 'na-3', name: 'Mood Air Freshener', price: 95, image: IMG.mood },
  { id: 'na-4', name: 'Royal Oud Bakhoor', price: 120, image: IMG.bakhoor },
  { id: 'na-5', name: 'Mid Night 100ML', price: 260, image: IMG.midnightAlt },
  { id: 'na-6', name: 'Signature Trio', price: 350, image: IMG.trio },

  { id: 'rec-1', name: 'Royal Oud Bakhoor', price: 120, image: IMG.bakhoor },
  { id: 'rec-2', name: 'Mid Night', price: 150, image: IMG.midnight },
  { id: 'rec-3', name: 'Elegant Oud', price: 240, image: IMG.elegantOud },
  { id: 'rec-4', name: 'Mood Air Freshener', price: 75, image: IMG.mood },
  { id: 'rec-5', name: 'Signature Trio', price: 350, image: IMG.trio },
  { id: 'rec-6', name: 'Gift Card', price: 200, image: IMG.giftCard, paymentMethods: GIFT_CARD_METHODS },

  { id: 'bs-1', name: 'Elegant Oud', price: 150, image: IMG.elegantOud },
  { id: 'bs-2', name: 'Mid Night', price: 120, image: IMG.midnightAlt },
  { id: 'bs-3', name: 'Mood Air Freshener', price: 65, image: IMG.mood },
  { id: 'bs-4', name: 'Royal Oud Bakhoor', price: 85, image: IMG.bakhoor },
  { id: 'bs-5', name: 'Signature Trio', price: 260, image: IMG.trio },

  { id: 'pk-1', name: 'Signature Trio', price: 350, image: IMG.trio },
  { id: 'pk-2', name: 'Oud Gift Card', price: 200, image: IMG.giftCard, paymentMethods: GIFT_CARD_METHODS },
  { id: 'pk-3', name: 'Bakhoor & Oud Duo', price: 290, image: IMG.bakhoor },
  { id: 'pk-4', name: 'Mid Night Gift Box', price: 210, image: IMG.midnight },
  { id: 'pk-5', name: 'Elegant Oud Collection', price: 450, image: IMG.elegantOud },
];

const DEMO_CATALOG = new Map(DEMO_PRODUCTS.map((product) => [product.id, product]));

module.exports = { DEMO_CATALOG };
