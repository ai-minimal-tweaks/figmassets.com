import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateWorkspace } from "@/components/create/CreateWorkspace";
import { PlaygroundSkeleton } from "@/components/library/Skeletons";

export const metadata: Metadata = { title: "Create", description: "Create components with a visual configuration editor and JSON editor." };

export default function Page() {
  return (
    <Suspense fallback={<PlaygroundSkeleton />}>
      <CreateWorkspace />
    </Suspense>
  );
}
