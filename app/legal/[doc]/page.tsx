import { notFound } from "next/navigation";
import {
  LEGAL_CONTENT,
  LEGAL_DRAFT_NOTICE,
  LEGAL_IS_DRAFT,
  type LegalBlock,
  type LegalContentKey,
} from "@/app/lib/legal-content";
function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  return blocks.map((b, i) => {
    if (b.type === "list")
      return (
        <ul key={i}>
          {b.items.map((item, j) => (
            <li key={j}>{item}</li>
          ))}
        </ul>
      );
    if (b.type === "subheading") return <h3 key={i}>{b.text}</h3>;
    if (b.type === "table")
      return (
        <table key={i}>
          <tbody>
            {b.rows.map((r, j) => (
              <tr key={j}>
                {r.map((cell, k) => (
                  <td key={k}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    return <p key={i}>{b.text}</p>;
  });
}
export default async function Page({
  params,
}: {
  params: Promise<{ doc: string }>;
}) {
  const { doc } = await params;
  if (!Object.hasOwn(LEGAL_CONTENT, doc)) notFound();
  const d = LEGAL_CONTENT[doc as LegalContentKey];
  return (
    <article className="web-sequence reading-page">
      <h1>{d.title}</h1>
      {LEGAL_IS_DRAFT && <p>{LEGAL_DRAFT_NOTICE}</p>}
      <p>{d.subtitle}</p>
      <Blocks blocks={d.preamble} />
      {d.sections.map((s, i) => (
        <section className="web-panel" key={i}>
          <h2>{s.heading}</h2>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </article>
  );
}
