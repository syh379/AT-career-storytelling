import Link from "next/link";

// "saved" and "write" are kept as accepted values so older pages keep working; they now live under Profile.
type Active = "explore" | "profile" | "saved" | "write" | "me";

export const MicIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v4" />
  </svg>
);
export const PenIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export default function Nav({ active }: { active: Active }) {
  const on = (k: "explore" | "profile") => ((k === "profile" ? ["profile", "me", "saved"] : ["explore"]).includes(active) ? "page" : undefined);
  return (
    <nav className="tabbar" aria-label="Main">
      <Link href="/" className="brand">Career stories</Link>
      <Link href="/" className="navtab n-explore" aria-current={on("explore")}>Explore</Link>
      <Link href="/me" className="navtab n-profile" aria-current={on("profile")}>Profile</Link>
      <Link href="/write?mode=dictate" className="navmic" aria-label="Dictate a story" title="Dictate a story"><MicIcon /></Link>
      <Link href="/write" className="navwrite" aria-current={active === "write" ? "page" : undefined}><PenIcon /> Write</Link>
    </nav>
  );
}
