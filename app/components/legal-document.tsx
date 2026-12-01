import Link from "next/link";
import type { ReactNode } from "react";

import {
  LEGAL_CONTENT,
  LEGAL_DRAFT_NOTICE,
  LEGAL_IS_DRAFT,
  type LegalBlock,
  type LegalContentKey,
} from "../lib/legal-content.generated";

/** Website pages for the legal documents. Text comes from doc/legal-final (generated). */
export const LEGAL_PAGES: { key: LegalContentKey; href: string; label: string }[] = [
  { key: "terms", href: "/terms", label: "Terms & Conditions" },
  { key: "privacy", href: "/privacy-policy", label: "Privacy Policy" },
  { key: "cookies", href: "/cookies", label: "Cookies Policy" },
  { key: "refunds", href: "/refund-policy", label: "Cancellation & Refund Policy" },
  { key: "guidelines", href: "/community-guidelines", label: "Community Guidelines" },
  { key: "organiser", href: "/organiser-agreement", label: "Publisher & Organiser Agreement" },
];

const URL_PATTERN = /(https?:\/\/[^\s)]+[^\s).,;]|[\w.+-]+@[\w-]+\.[\w.-]*\w)/g;

/** Text with **bold**, line breaks, and clickable links and email addresses. */
function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  text.split("\n").forEach((line, li) => {
    if (li > 0) out.push(<br key={`br-${li}`} />);
    line.split("**").forEach((part, bi) => {
      const pieces = part.split(URL_PATTERN).map((piece, pi) => {
        const key = `${li}-${bi}-${pi}`;
        if (pi % 2 === 0) return piece;
        const href = piece.includes("@") && !piece.startsWith("http") ? `mailto:${piece}` : piece;
        return (
          <a key={key} href={href} className="font-semibold text-[#1d1d1d] underline underline-offset-2">
            {piece}
          </a>
        );
      });
      out.push(bi % 2 === 1 ? <strong key={`b-${li}-${bi}`} className="font-bold text-[#1d1d1d]">{pieces}</strong> : pieces);
    });
  });
  return <>{out}</>;
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case "p":
      return (
        <p>
          <Rich text={block.text} />
        </p>
      );
    case "subheading":
      return <h3 className="pt-2 text-lg font-bold text-[#1d1d1d]">{block.text}</h3>;
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-6">
          {block.items.map((item, i) => (
            <li key={i}>
              <Rich text={item} />
            </li>
          ))}
        </ul>
      );
    case "table": {
      const [head, ...rows] = block.rows;
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                {head.map((cell, i) => (
                  <th key={i} className="border border-[#e5e0dc] bg-white px-3 py-2 font-bold text-[#1d1d1d]">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="border border-[#e5e0dc] px-3 py-2 align-top">
                      <Rich text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

export function LegalDocumentPage({ docKey }: { docKey: LegalContentKey }) {
  const doc = LEGAL_CONTENT[docKey];
  return (
    <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-[28px] border border-[#e5e0dc] bg-[#f8f6f4] p-6 shadow-[0_12px_30px_rgba(17,17,17,0.04)] sm:p-10">
        {LEGAL_IS_DRAFT ? (
          <div role="note" className="mb-6 rounded-2xl border border-[#f5a524] bg-[#fff5e0] px-4 py-3 text-sm font-semibold text-[#8a5300]">
            {LEGAL_DRAFT_NOTICE}
          </div>
        ) : null}

        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#5a5a5a]">Eventis legal</p>
        <h1 className="mt-4 text-3xl font-black tracking-[-0.05em] text-[#1d1d1d] sm:text-5xl">{doc.title}</h1>
        {doc.subtitle ? <p className="mt-3 text-base italic text-[#5a5a5a]">{doc.subtitle}</p> : null}

        <div className="mt-8 space-y-4 text-base leading-7 text-[#4f4f4f]">
          {doc.preamble.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </div>

        {doc.sections.map((section) => (
          <section key={section.heading} className="mt-10 space-y-4 text-base leading-7 text-[#4f4f4f]">
            <h2 className="text-2xl font-black tracking-[-0.03em] text-[#1d1d1d]">{section.heading}</h2>
            {section.blocks.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </section>
        ))}

        <nav aria-label="Other legal documents" className="mt-12 border-t border-[#e5e0dc] pt-6">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#5a5a5a]">Other documents</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {LEGAL_PAGES.filter((page) => page.key !== docKey).map((page) => (
              <li key={page.key}>
                <Link
                  href={page.href}
                  className="inline-flex rounded-full border border-[#e5e0dc] bg-white px-3 py-1.5 text-sm font-semibold text-[#4a4a4a] transition hover:text-[#111111]"
                >
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </main>
  );
}

export function legalMetadata(docKey: LegalContentKey) {
  const doc = LEGAL_CONTENT[docKey];
  return { title: `${doc.title} | Eventis`, description: doc.subtitle || doc.title };
}
