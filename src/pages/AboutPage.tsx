const capabilities = [
  {
    title: "Schema & Structure Inspection",
    description:
      "Automatically detect column types, nested JSON structures, and null distributions upon dataset import.",
  },
  {
    title: "Interactive Filtering & Sorting",
    description:
      "Query, filter, and sort records directly in the browser without writing backend boilerplate.",
  },
  {
    title: "Data-Quality Auditing",
    description:
      "Identify missing fields, type mismatches, and duplicate rows before exporting clean datasets.",
  },
  {
    title: "Instant Export",
    description:
      "Export filtered views and cleaned subsets back to JSON or CSV with one click.",
  },
];

const techStack = ["React", "TypeScript", "Tailwind CSS", "React Router"];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Page Header */}
      <div className="border-b border-border pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-primary">
          About QueryGrid Studio
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          QueryGrid Studio is a browser-based workspace built for inspecting,
          filtering, auditing, and exporting structured JSON and CSV datasets
          with zero server setup.
        </p>
      </div>

      {/* Core Capabilities */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-primary">
          Core Capabilities
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {capabilities.map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-border bg-surface p-5"
            >
              <h3 className="text-base font-semibold text-primary">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm text-muted">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tech Stack */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-primary">Built With</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {techStack.map((tech) => (
            <span
              key={tech}
              className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted"
            >
              {tech}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
