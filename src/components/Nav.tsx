import Link from "next/link";
import Logo from "./Logo";
import AccountMenu from "./AccountMenu";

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

const CompassIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5Z" />
  </svg>
);
const ShelfIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v14" /><path d="M9 19V8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v11" /><path d="m14.5 7.5 3-.8a1 1 0 0 1 1.2.7l2.8 10.4" /><path d="M3 19h18" />
  </svg>
);

// Three places, given equal weight: read others' stories, write your own, and find your own again.
export default function Nav({ active, demo }: { active: Active; demo?: boolean }) {
  const mine = ["profile", "me", "saved"].includes(active);
  return (
    <nav className="tabbar" aria-label="Main">
      <Link href="/" className="brand" aria-label="Perspectives, home"><Logo /></Link>
      <div className="navtabs">
        <Link href="/" className="navtab" title="Explore" aria-current={active === "explore" ? "page" : undefined}><CompassIcon /><span className="navtab-label">Explore</span></Link>
        <Link href="/write" className="navtab" title="Write" aria-current={active === "write" ? "page" : undefined}><PenIcon /><span className="navtab-label">Write</span></Link>
        <Link href={demo ? "/dev/me" : "/me"} className="navtab" title="Your stories" aria-current={mine ? "page" : undefined}><ShelfIcon /><span className="navtab-label">Your stories</span></Link>
      </div>
      <AccountMenu active={mine} demo={demo} />
    </nav>
  );
}
