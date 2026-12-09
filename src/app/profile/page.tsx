import type { Metadata } from "next";
import { ProfilePage } from "@/components/library/ProfilePage";
import { Footer } from "@/components/shell/Footer";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return (
    <>
      <ProfilePage />
      <Footer />
    </>
  );
}
