import { Suspense } from "react";
import { ComponentDocsRoute } from "@/components/shell/RouteParam";
import { GridSkeleton } from "@/components/library/Skeletons";
import { Footer } from "@/components/shell/Footer";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";

export function generateStaticParams() {
  return BUILTIN_COMPONENTS.map((c) => ({ slug: c.id }));
}

export const metadata = { title: "Component documentation", description: "Props, JSON configuration, React source and usage." };

export default function DocsPage() {
  return (
    <>
      <Suspense fallback={<GridSkeleton count={2} />}>
        <ComponentDocsRoute />
      </Suspense>
      <Footer />
    </>
  );
}
