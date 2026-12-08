"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 mb-6">
        <AlertCircle className="h-8 w-8 text-red-600" />
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">Something went wrong</h1>
      <p className="mt-2 text-sm text-gray-500 max-w-sm">
        An unexpected error occurred. Try refreshing the page.
      </p>
      {error.digest && (
        <p className="mt-1 text-xs text-gray-400 font-mono">Error ID: {error.digest}</p>
      )}
      <div className="mt-8 flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" onClick={() => (window.location.href = "/dashboard")}>
          Go to dashboard
        </Button>
      </div>
    </div>
  );
}
