import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { TopNav } from "@/components/shell/TopNav";
import { Logo } from "@/components/shell/Logo";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Toaster } from "@/components/ui/Toaster";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://figmassets.com"),
  title: { default: "Figma Assets: animated components you can tweak and export", template: "%s · Figma Assets" },
  description:
    "Discover, preview, customise and export world-class animated UI components. React, HTML/CSS, Tailwind and JSON, from Claude Code, Figma Make or your own code.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#07070a", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-bg text-fg">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-black">
          Skip to content
        </a>
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 h-14 w-full border-b border-line bg-bg/80 backdrop-blur-xl">
              <div className="mx-auto flex h-14 max-w-[1440px] items-center px-4 md:px-6">
                <Logo />
              </div>
            </header>
          }
        >
          <TopNav />
        </Suspense>
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
        <CommandPalette />
        <Toaster />
      </body>
    </html>
  );
}
