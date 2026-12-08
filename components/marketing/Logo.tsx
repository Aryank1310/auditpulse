import { cn } from "@/lib/utils";

/** AuditPulse mark: a heartbeat line crossing a rounded frame. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("h-7 w-7", className)}>
      <rect x="0.5" y="0.5" width="27" height="27" rx="7.5" fill="#111d36" stroke="#2a4a8f" />
      <path
        d="M4.5 15h5l2.2-6 3.6 11 2.4-7h5.8"
        fill="none"
        stroke="#7aa4ff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 font-display text-[15px] font-semibold tracking-tight text-gray-900", className)}>
      <LogoMark />
      AuditPulse
    </span>
  );
}
