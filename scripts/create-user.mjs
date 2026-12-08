// Dev helper: create a confirmed AuditPulse user without sending any email
// (sidesteps Supabase's email rate limit). If the email already exists, the
// account is confirmed and its password is reset to the one you type.
//
// Run from the project root:
//   node --env-file=.env.local scripts/create-user.mjs
//
// The password is read with hidden input and never printed or saved.

import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Run with --env-file=.env.local");
  process.exit(1);
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

const email = await ask("Email: ");
const password = await ask("Password (min 8 chars, hidden): ", true);
const confirm = await ask("Confirm password: ", true);

if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}
if (password !== confirm) {
  console.error("Passwords don't match.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (listError) {
  console.error("Could not list users:", listError.message);
  process.exit(1);
}

const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());

if (existing) {
  const { error } = await supabase.auth.admin.updateUserById(existing.id, {
    password,
    email_confirm: true,
  });
  if (error) {
    console.error("Update failed:", error.message);
    process.exit(1);
  }
  console.log(`Updated ${email}: confirmed, password set. Sign in at http://localhost:3000/login`);
} else {
  const { error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    console.error("Create failed:", error.message);
    process.exit(1);
  }
  console.log(`Created ${email} (confirmed). Sign in at http://localhost:3000/login`);
}
