import { Suspense } from "react";
import { CollectionRoute } from "@/components/shell/RouteParam";
import { GridSkeleton } from "@/components/library/Skeletons";
import { Footer } from "@/components/shell/Footer";

export default function CollectionPage() {
  return (
    <>
      <Suspense fallback={<GridSkeleton count={3} />}>
        <CollectionRoute />
      </Suspense>
      <Footer />
    </>
  );
}
