import Link from "next/link";
import { Logo } from "@/components/marketing/Logo";

const SAMPLE = [
  { label: "Performance", value: 64, color: "#f2801f" },
  { label: "SEO", value: 96, color: "#3fd47f" },
  { label: "Accessibility", value: 91, color: "#3fd47f" },
  { label: "Best Practices", value: 83, color: "#f2801f" },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1fr_1.05fr]">
      {/* Form column */}
      <div className="relative flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" aria-label="AuditPulse home" className="w-fit transition-opacity hover:opacity-80">
          <Logo />
        </Link>
        <div className="flex flex-1 items-center justify-center py-12" data-enter>
          {children}
        </div>
        <p className="text-center font-mono text-[11px] text-gray-400 lg:text-left">
          Scores from Google Lighthouse · mobile and desktop
        </p>
      </div>

      {/* Showcase column */}
      <div className="relative hidden overflow-hidden border-l border-hairline bg-surface-1 lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
        <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_70%_at_60%_40%,black,transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 h-[420px] w-[420px] rounded-full bg-signal-600/15 blur-[110px]" />

        <div className="relative max-w-lg">
          <p className="eyebrow">AuditPulse</p>
          <h2 className="display-lg mt-4">
            Every issue,
            <br />
            <span className="text-gray-500">ranked by impact.</span>
          </h2>

          <div className="mt-10 rounded-2xl border border-hairline-strong bg-canvas/80 p-6 shadow-panel backdrop-blur">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs text-gray-500">example.com</p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 font-mono text-[10px] text-green-700">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                Complete
              </span>
            </div>
            <div className="mt-6 grid grid-cols-4 gap-3">
              {SAMPLE.map(({ label, value, color }) => {
                const r = 22;
                const circ = 2 * Math.PI * r;
                return (
                  <div key={label} className="flex flex-col items-center gap-2">
                    <div className="relative h-14 w-14">
                      <svg viewBox="0 0 56 56" className="-rotate-90">
                        <circle cx="28" cy="28" r={r} fill="none" stroke="#1e2023" strokeWidth="5" />
                        <circle
                          cx="28" cy="28" r={r}
                          fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={circ - (value / 100) * circ}
                          className="animate-ring-fill"
                          style={{ ["--ring-circ" as string]: `${circ}`, animationDelay: "0.3s" }}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-semibold" style={{ color }}>
                        {value}
                      </span>
                    </div>
                    <span className="text-center text-[10px] leading-tight text-gray-500">{label}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 space-y-2">
              {[
                { dot: "bg-red-500", text: "Render-blocking resources", tag: "Critical" },
                { dot: "bg-orange-500", text: "Unused JavaScript", tag: "High" },
                { dot: "bg-yellow-500", text: "Missing meta description", tag: "Medium" },
              ].map(({ dot, text, tag }) => (
                <div key={text} className="flex items-center gap-3 rounded-lg border border-hairline bg-surface-1 px-3 py-2.5">
                  <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${dot}`} />
                  <span className="flex-1 text-xs text-gray-700">{text}</span>
                  <span className="font-mono text-[10px] text-gray-400">{tag}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
