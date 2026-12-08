import Link from "next/link";
import { Logo } from "./Logo";

export function SiteNav({ links = true }: { links?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="AuditPulse home" className="transition-opacity hover:opacity-80">
          <Logo />
        </Link>
        {links && (
          <nav className="hidden items-center gap-8 text-[14px] text-gray-500 md:flex">
            <a href="/#how-it-works" className="link-draw transition-colors hover:text-gray-900">How it works</a>
            <a href="/#features" className="link-draw transition-colors hover:text-gray-900">Checks</a>
            <Link href="/pricing" className="link-draw transition-colors hover:text-gray-900">Pricing</Link>
          </nav>
        )}
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 text-[14px] text-gray-600 transition-colors hover:bg-surface-2 hover:text-gray-900"
          >
            Sign in
          </Link>
          <Link href="/signup" className="btn-primary !py-2 !text-[14px]">
            Get started free
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label="AuditPulse home" className="inline-block transition-opacity hover:opacity-80">
            <Logo />
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-500">
            Lighthouse audits with the fix list on top. Built on Google PageSpeed Insights.
          </p>
        </div>
        <nav aria-label="Product" className="flex flex-col gap-3 text-sm">
          <span className="eyebrow mb-1">Product</span>
          <a href="/#how-it-works" className="link-draw w-fit text-gray-600 hover:text-gray-900">How it works</a>
          <a href="/#features" className="link-draw w-fit text-gray-600 hover:text-gray-900">Checks</a>
          <Link href="/pricing" className="link-draw w-fit text-gray-600 hover:text-gray-900">Pricing</Link>
        </nav>
        <nav aria-label="Account" className="flex flex-col gap-3 text-sm">
          <span className="eyebrow mb-1">Account</span>
          <Link href="/login" className="link-draw w-fit text-gray-600 hover:text-gray-900">Sign in</Link>
          <Link href="/signup" className="link-draw w-fit text-gray-600 hover:text-gray-900">Sign up</Link>
        </nav>
      </div>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 border-t border-hairline px-5 py-6 text-xs text-gray-400 sm:px-8">
        <p>© {new Date().getFullYear()} AuditPulse</p>
        <p className="font-mono">Scores from Google Lighthouse</p>
      </div>
    </footer>
  );
}
