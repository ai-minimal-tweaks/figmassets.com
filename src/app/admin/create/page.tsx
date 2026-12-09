import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateWorkspace } from "@/components/create/CreateWorkspace";
import { PlaygroundSkeleton } from "@/components/library/Skeletons";

export const metadata: Metadata = { title: "Admin: create", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<PlaygroundSkeleton />}>
      <CreateWorkspace />
    </Suspense>
  );
}
