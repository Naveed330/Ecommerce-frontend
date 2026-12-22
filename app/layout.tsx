import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./fonts/fonts.css";
import "./globals.css";
import Providers from "./redux/Providers";
import ContactActions from "./store/components/ContactActions/ContactActions";
export const metadata: Metadata = {
  title: "StyleVora",
  description: "Developed Ecommerce Application By Jovera Group",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
          <ContactActions />
        </Providers>
      </body>
    </html>
  );
}
