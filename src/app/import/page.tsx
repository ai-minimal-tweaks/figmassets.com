import type { Metadata } from "next";
import { ImportWizard } from "@/components/create/ImportWizard";
import { Footer } from "@/components/shell/Footer";

export const metadata: Metadata = { title: "Import", description: "Import components from Claude Code, Figma Make, React, HTML/CSS or JSON." };

export default function Page() {
  return (
    <>
      <ImportWizard />
      <Footer />
    </>
  );
}
