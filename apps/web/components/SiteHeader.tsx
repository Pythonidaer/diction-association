import Link from "next/link";
import { isDevToolsEnabled } from "@/lib/devOnly";

export function SiteHeader({ current }: { current?: string }) {
  const items = [
    { href: "/", label: "Search", id: "search" },
    { href: "/browse", label: "Browse", id: "browse" },
    ...(isDevToolsEnabled()
      ? [
          {
            href: "/review/syllables",
            label: "Syllable gaps",
            id: "syllable-review",
          },
        ]
      : []),
    { href: "/sources", label: "Sources", id: "sources" },
  ];
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" href="/">
          Diction Association
        </Link>
        <nav className="nav" aria-label="Primary">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={current === item.id ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
