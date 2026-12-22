import { redirect } from "next/navigation";

// The website landing page now lives at the root route ("/").
// Keep this route alive so old "/store" links/bookmarks still work.
export default function StoreHomePage() {
    redirect("/");
}
