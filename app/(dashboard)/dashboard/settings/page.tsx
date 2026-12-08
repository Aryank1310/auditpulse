"use client";

import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Trash2, AlertTriangle } from "lucide-react";
import { MIN_PASSWORD_LENGTH } from "@/lib/utils/auth";

export default function SettingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, [supabase]);

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPwMsg(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwSaving(false);
    setPwMsg(error ? error.message : "Password updated.");
    if (!error) setNewPassword("");
  }

  function handleDeleteAccount() {
    if (deleteConfirm !== "delete my account") return;
    setDeleteError(null);
    startTransition(async () => {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: deleteConfirm }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeleteError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      await supabase.auth.signOut().catch(() => {});
      router.replace("/?deleted=1");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage your account preferences.</p>
      </div>

      {/* Account info */}
      <section className="rounded-xl border bg-surface-1 p-6 space-y-4">
        <div className="flex items-center gap-3 border-b pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-semibold">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Account</h2>
            <p className="text-xs text-gray-500">Your profile information</p>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-gray-500">Email address</Label>
          <Input value={email} disabled className="bg-gray-50 text-sm" />
          <p className="text-xs text-gray-400">Email cannot be changed here. Contact support.</p>
        </div>
      </section>

      {/* Change password */}
      <section className="rounded-xl border bg-surface-1 p-6 space-y-4">
        <div className="border-b pb-4">
          <h2 className="text-sm font-semibold text-gray-900">Change password</h2>
          <p className="text-xs text-gray-500 mt-0.5">Must be at least {MIN_PASSWORD_LENGTH} characters.</p>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="new-password" className="text-xs text-gray-700">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              className="text-sm"
            />
          </div>
          {pwMsg && (
            <p className={`text-xs ${pwMsg.includes("updated") ? "text-green-600" : "text-red-600"}`}>
              {pwMsg}
            </p>
          )}
          <Button type="submit" size="sm" className="text-xs" disabled={pwSaving}>
            {pwSaving ? "Updating…" : "Update password"}
          </Button>
        </form>
      </section>

      {/* Danger zone */}
      <section className="rounded-xl border border-red-200 bg-surface-1 p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-red-100 pb-4">
          <AlertTriangle className="h-4 w-4 text-red-500" />
          <h2 className="text-sm font-semibold text-red-700">Danger zone</h2>
        </div>

        {!showDelete ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Delete account</p>
              <p className="text-xs text-gray-500">Permanently remove your account and all data.</p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              className="text-xs"
              onClick={() => setShowDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Delete account
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-gray-700">
              Type <span className="font-mono font-semibold">delete my account</span> to confirm.
            </p>
            <p className="text-xs text-gray-500">
              This cancels any active subscription immediately (no refund for the current period)
              and permanently deletes your audits. It can&apos;t be undone.
            </p>
            {deleteError && <p className="text-xs text-red-600">{deleteError}</p>}
            <Input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="delete my account"
              className="text-sm font-mono"
            />
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                className="text-xs"
                disabled={deleteConfirm !== "delete my account" || isPending}
                onClick={handleDeleteAccount}
              >
                {isPending ? "Deleting…" : "Confirm delete"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => { setShowDelete(false); setDeleteConfirm(""); }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
