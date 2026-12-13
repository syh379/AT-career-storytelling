"use client";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";
import { createBrowserClient } from "@supabase/ssr";

const client = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

// Password sign-in exists only under `npm run dev`, to get past Supabase's email rate limit while building.
// Next.js replaces NODE_ENV at build time, so production builds drop this form entirely.
const DEV = process.env.NODE_ENV === "development";

export default function Login() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "verifying" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [pw, setPw] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState("");

  // /auth/confirm sends people back here with ?error=link when a link is expired, already used, or opened in another browser
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") {
      setState("error");
      setMsg("That sign-in link didn't work. It may have expired or been used already, or it was opened in a different browser from the one you requested it in. Send a new one below, or use the code from the email.");
    }
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await client().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (error) { setState("error"); setMsg(error.message); } else setState("sent");
  }

  // The same email can carry a one-time code. Typing it works across devices (email on a phone, app on a laptop),
  // where the link only works in the browser that asked for it.
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setState("verifying"); setCodeErr("");
    const { error } = await client().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) { setState("sent"); setCodeErr(error.message); return; }
    window.location.assign("/");
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true); setPwErr("");
    const { error } = await client().auth.signInWithPassword({ email, password: pw });
    if (error) { setPwBusy(false); setPwErr(error.message); return; }
    window.location.assign("/");
  }

  return (
    <main className="wide split">
      <div className="split-l">
        <span className="split-brand"><Logo /></span>
        <h1 className="ask">Stories for the moment you&apos;re in.</h1>
        <p className="dek">Real people on the decisions that shaped their careers. Sign in with your email; we send a one-time link, so there is no password to remember.</p>
      </div>
      <div className="split-r">
      {state === "sent" || state === "verifying" ? (
        <>
          <p>Check <b>{email}</b> for a sign-in link. Open it in this browser.</p>
          <form onSubmit={verify} className="codeform">
            <label className="fld"><span>Or enter the code from the email <small>(works on any device)</small></span>
              <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
            </label>
            <button className="btn" disabled={state === "verifying" || code.trim().length < 6}>{state === "verifying" ? "Checking…" : "Sign in with code"}</button>
            {codeErr && <p className="err">{codeErr}</p>}
          </form>
          <p className="note"><button className="link" onClick={() => { setState("idle"); setCode(""); }}>Use a different email</button></p>
        </>
      ) : (
        <form onSubmit={send}>
          <label className="fld"><span>Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <button className="btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send sign-in link"}</button>
          {state === "error" && <p className="err">{msg}</p>}
        </form>
      )}
      {DEV && state !== "sent" && state !== "verifying" && (
        <form onSubmit={signInWithPassword} className="devpw">
          <label className="fld"><span>Password <small>(dev only, uses the email above)</small></span>
            <input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          </label>
          <button className="btn" disabled={pwBusy || !email}>{pwBusy ? "Signing in…" : "Sign in with password"}</button>
          {pwErr && <p className="err">{pwErr}</p>}
        </form>
      )}
      </div>
    </main>
  );
}
