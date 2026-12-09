import type { Metadata } from "next";
import { Suspense } from "react";
import { Library } from "@/components/library/Library";
import { Footer } from "@/components/shell/Footer";
import { GridSkeleton } from "@/components/library/Skeletons";

export const metadata: Metadata = { title: "Components", description: "Search and filter every animated component on Figma Assets." };

export default function ComponentsPage() {
  return (
    <>
      <Suspense fallback={<GridSkeleton />}>
        <Library />
      </Suspense>
      <Footer />
    </>
  );
}
