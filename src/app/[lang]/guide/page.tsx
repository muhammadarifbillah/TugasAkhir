import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { GUIDE, type GuideBlock } from "@/lib/guide";

interface GuidePageProps {
  params: Promise<{ lang: string }>;
}

function GuideBlockView({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case "p":
      return <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{block.text}</p>;
    case "code":
      return (
        <pre className="mt-2 overflow-x-auto rounded-lg border border-border bg-muted p-3 text-xs">
          <code>{block.text}</code>
        </pre>
      );
    case "steps":
      return (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                {block.head.map((cell) => (
                  <th key={cell} className="py-2 pr-4 font-medium">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join("|")} className="border-b border-border last:border-0">
                  {row.map((cell, index) => (
                    <td key={index} className="py-2 pr-4 align-top text-muted-foreground">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "note":
      return <p className="mt-2 text-xs text-muted-foreground">{block.text}</p>;
  }
}

export default async function GuidePage(props: GuidePageProps) {
  const { lang } = await props.params;
  const dict = await getDictionary(lang as Locale);
  const locale = lang === "id" ? "id" : "en";
  const sections = GUIDE[locale];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold">{dict.guide.title}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">{dict.guide.intro}</p>
      <p className="mt-2 text-xs text-muted-foreground">{dict.guide.note}</p>

      <div className="mt-8 space-y-8">
        {sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2 className="text-xl font-semibold">{section.title}</h2>
            {section.blocks.map((block, index) => (
              <GuideBlockView key={index} block={block} />
            ))}
          </section>
        ))}
      </div>

      <p className="mt-10">
        <Link
          href={`/${lang}`}
          className="inline-flex min-h-11 items-center text-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {dict.guide.home}
        </Link>
      </p>
    </div>
  );
}
