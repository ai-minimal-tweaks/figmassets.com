import type { Metadata } from "next";
import { ImportWizard } from "@/components/create/ImportWizard";

export const metadata: Metadata = { title: "Admin: import", robots: { index: false, follow: false } };

export default function Page() {
  return <ImportWizard />;
}
