import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Schema Monitor — Always-on Schema Markup Monitoring",
  description:
    "Catch schema markup errors, deprecations, and drift before you lose rich results. Automated monitoring for SEO agencies and teams.",
  keywords: ["schema markup", "structured data", "monitoring", "rich results", "SEO", "JSON-LD"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
