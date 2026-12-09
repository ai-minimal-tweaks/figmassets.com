import type { Metadata } from "next";
import { ExplorePage } from "@/components/library/ExplorePage";
import { Footer } from "@/components/shell/Footer";

export const metadata: Metadata = { title: "Explore", description: "Trending, new and curated animated components." };

export default function Page() {
  return (
    <>
      <ExplorePage />
      <Footer />
    </>
  );
}
