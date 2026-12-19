import type { Metadata } from "next";
import React, { Suspense } from "react";
import { Commissioner, Source_Code_Pro, STIX_Two_Text } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const stixTwoText = STIX_Two_Text({
  subsets: ["latin"],
  variable: "--font-stix",
  weight: ["600", "700"],
  style: ["normal", "italic"],
});

const commissioner = Commissioner({
  subsets: ["latin"],
  variable: "--font-commissioner",
  weight: ["400", "500", "600", "700"],
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-source-code-pro",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "Bahumukh — Moments, Thoughts & Articles",
    template: "%s · Bahumukh",
  },
  description:
    "A next-generation Indian editorial social platform blending 6-hour ephemeral Moments, 500-character Thoughts, and long-form multilingual Articles with Audio Companions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${stixTwoText.variable} ${commissioner.variable} ${sourceCodePro.variable}`}
    >
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <AuthProvider>
            <div className="mx-auto flex min-h-screen max-w-[1360px] flex-col lg:flex-row lg:gap-6 lg:px-6">
              <Suspense
                fallback={
                  <div className="hidden h-screen w-[240px] shrink-0 lg:block" />
                }
              >
                <Navbar />
              </Suspense>
              <div className="flex min-w-0 flex-1 flex-col">
                <main className="flex-1 pb-24 lg:pb-8">{children}</main>
                <Footer />
              </div>
            </div>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
