"use client";
import Link from "next/link";
import { PackageX } from "lucide-react";
import { useComponent } from "@/lib/registry";
import { useHydrated } from "@/lib/store";
import { Playground } from "./Playground";
import { PlaygroundSkeleton } from "../library/Skeletons";
import { Button, EmptyState } from "../ui";

export function PlaygroundLoader({ slug }: { slug: string }) {
  const def = useComponent(slug);
  const hydrated = useHydrated();
  // Render only on the client: playgrounds depend on local state and code-split implementations.
  if (!hydrated) return <PlaygroundSkeleton />;
  if (!def) return <ComponentNotFound slug={slug} />;
  return <Playground key={def.id} def={def} />;
}

export function ComponentNotFound({ slug }: { slug: string }) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-24">
      <EmptyState
        icon={<PackageX size={20} />}
        title="Component not found"
        description={`We couldn't find “${slug}”. It may have been deleted from your local library, or the link is wrong.`}
        action={
          <Link href="/components">
            <Button variant="primary">Browse components</Button>
          </Link>
        }
      />
    </div>
  );
}
