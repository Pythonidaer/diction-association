import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="site-main stack">
        <h1>Not found</h1>
        <p>That page or word is not in the imported dataset.</p>
        <p>
          <Link href="/">Return to search</Link>
        </p>
      </main>
    </>
  );
}
