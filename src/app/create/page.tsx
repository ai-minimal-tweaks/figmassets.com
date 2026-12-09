import type { Metadata } from "next";
import { ComingSoon } from "@/components/create/ComingSoon";

export const metadata: Metadata = { title: "Create", description: "Create your own animation presets and components. Coming soon." };

export default function Page() {
  return <ComingSoon />;
}
