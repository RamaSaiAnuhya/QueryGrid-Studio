const faqs = [
  {
    question: "How do I load or switch datasets?",
    answer:
      "Select your active dataset (such as WIDS) from the workspace selector to inspect schemas, run queries, and view analytics.",
  },
  {
    question: "How do I toggle between Light and Dark mode?",
    answer:
      "Click the Light/Dark theme button in the top navigation bar. Your preference is saved automatically in your browser.",
  },
  {
    question: "Where can I view query execution details?",
    answer:
      "Run any query inside the QueryGrid workspace to inspect execution time, row counts, and column metadata below the editor.",
  },
];

export function HelpPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Page Header */}
      <div className="border-b border-border pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-primary">
          Help & Documentation
        </h1>
        <p className="mt-2 text-sm text-muted">
          Guides, keyboard shortcuts, and answers for working in QueryGrid
          Studio.
        </p>
      </div>

      {/* Quick Start Cards */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-primary">
            Getting Started
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Explore tables in the active dataset, filter rows, and export
            results cleanly.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-primary">
            Keyboard Shortcuts
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Press{" "}
            <kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-xs text-primary">
              Ctrl + Enter
            </kbd>{" "}
            to execute your active query quickly.
          </p>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-primary">
          Frequently Asked Questions
        </h2>

        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {faqs.map((faq) => (
            <div key={faq.question} className="p-5">
              <h3 className="text-sm font-semibold text-primary">
                {faq.question}
              </h3>
              <p className="mt-1.5 text-sm text-muted">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
