import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SearchForm } from "@/components/SearchForm";

const EXAMPLES = [
  { href: "/search?q=party&mode=WORD", label: "party (word)" },
  { href: "/search?q=a*&mode=WORD", label: "a* (starts with a)" },
  { href: "/search?q=party&mode=ASSOCIATION", label: "party (associations)" },
  { href: "/search?q=able&mode=SYNONYM", label: "able (synonyms)" },
  { href: "/search?q=*ing&mode=WORD", label: "*ing (ends with)" },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader current="search" />
      <main className="site-main stack">
        <div>
          <h1>Diction Association</h1>
          <p className="lede">
            Search imported English dictionary senses and human-elicited word
            associations. Every result remains traceable to its source dataset
            and license.
          </p>
        </div>

        <div className="warning" role="note">
          Prototype dictionary definitions come from{" "}
          <strong>another-open-dictionary</strong> and were generated with
          DeepSeek-V3. They are AI-generated, not human-curated. Association
          data comes from a separate source: <strong>SWOW-EN18</strong> (CC
          BY-NC-ND 3.0).
        </div>

        <SearchForm />

        <section className="section" aria-labelledby="examples-heading">
          <h2 id="examples-heading">Example searches</h2>
          <ul className="chips">
            {EXAMPLES.map((ex) => (
              <li key={ex.href}>
                <Link href={ex.href}>{ex.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
