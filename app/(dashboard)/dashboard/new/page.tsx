"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type State =
  | { phase: "idle" }
  | { phase: "running" }
  | { phase: "error"; message: string; upgrade?: boolean };

export default function NewAuditPage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [state, setState] = useState<State>({ phase: "idle" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setState({ phase: "running" });

    try {
      const res = await fetch("/api/audits/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setState({
          phase: "error",
          message: data.error ?? "Something went wrong.",
          upgrade: res.status === 403,
        });
        return;
      }

      router.push(`/dashboard/audits/${data.auditId}`);
    } catch {
      setState({ phase: "error", message: "Network error. Please try again." });
    }
  }

  const isRunning = state.phase === "running";

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">New audit</h1>
        <p className="mt-1 text-sm text-gray-500">
          Enter a URL to run a full performance, SEO, and accessibility audit.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="url"
            className="block text-sm font-medium text-gray-700"
          >
            Website URL
          </label>
          <div className="mt-1.5 flex rounded-lg shadow-edge ring-1 ring-gray-300 focus-within:ring-2 focus-within:ring-indigo-500">
            <span className="flex select-none items-center rounded-l-lg border-r border-gray-300 bg-gray-50 px-3 text-sm text-gray-500">
              https://
            </span>
            <input
              id="url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="example.com"
              disabled={isRunning}
              className="block w-full min-w-0 flex-1 rounded-r-lg border-0 bg-transparent py-2.5 pl-3 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-50"
              required
            />
          </div>
        </div>

        {state.phase === "error" && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {state.message}
            {state.upgrade && (
              <>
                {" "}
                <Link href="/dashboard/billing" className="font-medium underline underline-offset-2">
                  Upgrade to Pro
                </Link>
              </>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isRunning || !url.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 btn-glow"
        >
          {isRunning ? (
            <>
              <svg
                className="h-4 w-4 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Starting audit…
            </>
          ) : (
            "Run audit"
          )}
        </button>
      </form>

      {isRunning && (
        <div className="mt-8 rounded-xl border bg-gray-50 p-6">
          <div className="space-y-3">
            <p className="text-sm font-medium text-gray-700">
              Analyzing {url}…
            </p>
            <div className="space-y-2 text-xs text-gray-500">
              <AuditStep label="Running mobile PageSpeed audit" done={false} />
              <AuditStep label="Running desktop PageSpeed audit" done={false} />
              <AuditStep label="Parsing issues and recommendations" done={false} />
            </div>
            <p className="pt-1 text-xs text-gray-400">
              Opening your report — results appear there as soon as they&apos;re ready.
            </p>
          </div>
        </div>
      )}

      {/* What gets checked */}
      {state.phase === "idle" && (
        <div className="mt-10">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            What gets checked
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CHECKS.map((c) => (
              <div key={c} className="flex items-center gap-2 text-sm text-gray-600">
                <svg className="h-3.5 w-3.5 flex-shrink-0 text-indigo-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
                {c}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AuditStep({ label, done }: { label: string; done: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {done ? (
        <svg className="h-3.5 w-3.5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
        </svg>
      ) : (
        <svg className="h-3.5 w-3.5 animate-spin text-indigo-400" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      <span>{label}</span>
    </div>
  );
}

const CHECKS = [
  "Performance score",
  "SEO score",
  "Accessibility score",
  "Best practices score",
  "Core Web Vitals (LCP, INP, CLS)",
  "Meta title & description",
  "Open Graph tags",
  "Heading structure",
  "Missing alt text",
  "HTTPS / SSL",
  "robots.txt",
  "Render-blocking resources",
  "Unused CSS & JS",
  "Image optimization",
];
