import { Suspense } from "react";
import { PlaygroundRoute } from "@/components/shell/RouteParam";
import { PlaygroundSkeleton } from "@/components/library/Skeletons";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";

export function generateStaticParams() {
  return BUILTIN_COMPONENTS.map((c) => ({ slug: c.id }));
}

export const metadata = { title: "Component playground", description: "Preview, customise and export this component." };

export default function ComponentPage() {
  return (
    <Suspense fallback={<PlaygroundSkeleton />}>
      <PlaygroundRoute />
    </Suspense>
  );
}
