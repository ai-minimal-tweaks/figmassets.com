import Link from "next/link";
import { LogoMark } from "@/components/shell/Logo";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <LogoMark size={64} />
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">This piece is missing</h1>
      <p className="mt-2 text-sm text-muted">The page you’re looking for doesn’t exist.</p>
      <Link href="/" className="mt-6 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black">
        Back home
      </Link>
    </div>
  );
}
