"use client";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (error) { setState("error"); setMsg(error.message); } else setState("sent");
  }

  return (
    <main>
      <h1 className="ask">Stories for the moment you&apos;re in.</h1>
      <p className="dek">Real people on the decisions that shaped their careers. Sign in with your email; we send a one-time link, so there is no password to remember.</p>
      {state === "sent" ? (
        <p>Check <b>{email}</b> for a sign-in link.</p>
      ) : (
        <form onSubmit={send}>
          <label className="fld"><span>Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <button className="btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send sign-in link"}</button>
          {state === "error" && <p className="err">{msg}</p>}
        </form>
      )}
    </main>
  );
}
