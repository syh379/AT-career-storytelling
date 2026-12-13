"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { myAccount } from "@/lib/account";

type Me = { name: string | null; description: string | null; curator?: boolean };

// The avatar in the header's top right corner: your stories, settings and sign out. Saved and highlights are tabs on Your stories.
export default function AccountMenu({ active, demo = false }: { active: boolean; demo?: boolean }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const box = useRef<HTMLDetailsElement>(null);
  // Dev previews (demo) show a fictional Example account instead of asking who is signed in.
  useEffect(() => { if (demo) setMe({ name: null, description: "Example writer" }); else myAccount().then(setMe).catch(() => setMe(null)); }, [demo]);
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      const d = box.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, []);

  if (me === null) return <Link href="/login" className="navtab acct-signin">Sign in</Link>;
  const label = me?.name || me?.description || "";
  const initial = (label.trim()[0] || "·").toUpperCase();
  const closeMenu = () => { if (box.current) box.current.open = false; };
  return (
    <details className="acct" ref={box}>
      <summary aria-label="Your account" title="Your account" data-on={active || undefined}><span className={`acct-av${me === undefined ? " sk round" : ""}`} aria-hidden="true">{me === undefined ? "" : initial}</span>{label && <span className="acct-name">{label}</span>}</summary>
      <div className="acct-menu" role="menu">
        {me && (
          <div className="acct-who">
            <span className="acct-av lg" aria-hidden="true">{initial}</span>
            <span><b>{me.name || me.description}</b>{me.name && me.description && <small>{me.description}</small>}</span>
          </div>
        )}
        <Link href="/me" role="menuitem" onClick={closeMenu}>Your stories</Link>
        <Link href="/welcome?edit=1" role="menuitem" onClick={closeMenu}>Settings</Link>
        <form action="/signout" method="post"><button type="submit" role="menuitem">Sign out</button></form>
      </div>
    </details>
  );
}
