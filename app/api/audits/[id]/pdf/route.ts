import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasProFeature } from "@/lib/utils/tier";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Pro gate
  const { data: profile } = await supabase
    .from("profiles")
    .select("tier, billing_period_end")
    .eq("id", user.id)
    .single();

  if (!profile || !hasProFeature(profile)) {
    return NextResponse.json(
      { error: "PDF export is a Pro feature" },
      { status: 403 }
    );
  }

  // Fetch the audit (RLS ensures it belongs to this user)
  const { data: audit } = await supabase
    .from("audits")
    .select("*")
    .eq("id", params.id)
    .eq("user_id", user.id)
    .single();

  if (!audit) {
    return NextResponse.json({ error: "Audit not found" }, { status: 404 });
  }

  if (audit.status !== "complete") {
    return NextResponse.json(
      { error: "Audit is not complete yet" },
      { status: 409 }
    );
  }

  // Lazy-import react-pdf — it's large and only used here
  const { renderToBuffer } = await import("@react-pdf/renderer");
  const { default: AuditReportPDF } = await import("@/lib/pdf/AuditReport");

  const scores = audit.scores as {
    performance: number | null;
    seo: number | null;
    accessibility: number | null;
    best_practices: number | null;
  };

  const issues = (audit.issues ?? []) as Array<{
    category: string;
    title: string;
    description: string;
    impact: "critical" | "high" | "medium" | "low";
  }>;

  const pdfBuffer = await renderToBuffer(
    AuditReportPDF({
      url: audit.url,
      createdAt: audit.created_at,
      scores,
      issues,
    })
  );

  const displayUrl = audit.url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]/gi, "-");
  const filename = `auditpulse-${displayUrl}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
