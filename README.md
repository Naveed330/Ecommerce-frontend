This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The storefront at `/` shows the newest active products from the admin catalog. Draft,
inactive, and archived products are not published to the storefront. If no active
products exist, the storefront shows an empty-catalog message instead of demo products.
The category cards group available products by their active admin-assigned categories.
They require the catalog API's `includeCategoryPreviews` support; deploy the backend
alongside the storefront. Products need an active variant to appear in the catalog.
To avoid duplicate headings, the automatic category and new-arrival sections take
precedence over matching admin landing sections and home collections. Category cards
in the admin landing page are omitted when that category already appears in the
automatic shelf; unrelated promotional cards are retained. The home shelves use
fluid widths and horizontally scrollable card carousels.
An admin “Best deals for you” quad card appears as a product carousel at the top of
the home page; its products and link remain admin-managed, and other quad cards
stay in their configured section.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
