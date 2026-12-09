import type { Metadata } from "next";
import { CollectionsIndex } from "@/components/library/Collections";
import { Footer } from "@/components/shell/Footer";

export const metadata: Metadata = { title: "Collections", description: "Organise components into collections and export them together." };

export default function CollectionsPage() {
  return (
    <>
      <CollectionsIndex />
      <Footer />
    </>
  );
}
