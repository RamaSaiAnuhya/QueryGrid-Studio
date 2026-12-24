import { PageHeader } from "../components/common/PageHeader";
import { BrandMark } from "../components/common/BrandMark";
import { panel } from "../components/ui/styles";

const CAPABILITIES = [
  {
    title: "Schema & structure inspection",
    description:
      "Column types, missing-value counts, distinct counts and sample values are inferred the moment a dataset is parsed.",
  },
  {
    title: "Interactive filtering & sorting",
    description:
      "Per-column filters, nested AND / OR groups and saved presets narrow large files instantly — entirely client-side.",
  },
  {
    title: "Data-quality auditing",
    description:
      "Missing values, mixed types, invalid dates, duplicate rows and category inconsistencies are scored and traceable to rows.",
  },
  {
    title: "Row-level inspection",
    description:
      "Every row opens in a structured JSON viewer where nested values and paths can be explored and copied.",
  },
  {
    title: "Instant export",
    description:
      "Download the filtered view as CSV or JSON — visible columns only, or every column in the original schema.",
  },
  {
    title: "Local by default",
    description:
      "Files are read, parsed and profiled in the browser tab. Nothing is uploaded to a server.",
  },
];

const TECH_STACK = [
  "React 19",
  "TypeScript",
  "Tailwind CSS 4",
  "React Router 7",
  "TanStack Table",
  "PapaParse",
];

export function AboutPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Reference / About"
        title="A precision instrument for tabular data."
        description="QueryGrid Studio is a browser-based workbench for inspecting, filtering, auditing and exporting structured JSON and CSV datasets — with zero server setup."
      />

      <section
        aria-label="Capabilities"
        className="max-w-5xl border-t border-border pt-6"
      >
        <p className="eyebrow">Core capabilities</p>
        <ul className="mt-3 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((capability) => (
            <li
              key={capability.title}
              className="border-l-2 border-border-strong/60 pl-3"
            >
              <h2 className="text-[13.5px] font-semibold text-primary">
                {capability.title}
              </h2>
              <p className="mt-1 text-pretty text-[12.5px] leading-relaxed text-muted">
                {capability.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid max-w-5xl gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={`${panel} p-5`}>
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <div>
              <p className="text-[13.5px] font-semibold tracking-[-0.01em] text-primary">
                QueryGrid Studio
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                CSV + JSON workbench
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-xl text-pretty text-[13px] leading-relaxed text-muted">
            The interface is built around a simple idea: data work should feel
            like working on a drafting table. A quiet surface, hairline rules,
            monospaced numbers, and one highlighter that always marks where you
            are.
          </p>
        </div>

        <div className={`${panel} p-5`}>
          <p className="eyebrow">Built with</p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {TECH_STACK.map((tech) => (
              <li
                key={tech}
                className="rounded-md border border-border bg-raised px-2 py-1 font-mono text-[10.5px] text-muted"
              >
                {tech}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

export default AboutPage;
