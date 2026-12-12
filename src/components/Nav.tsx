import Link from "next/link";
export default function Nav({ active }: { active: "explore" | "saved" | "write" | "me" }) {
  const items = [["explore", "/", "Explore"], ["saved", "/saved", "Saved"], ["write", "/write", "Write"], ["me", "/me", "Published"]] as const;
  return (
    <nav className="tabbar" aria-label="Main">
      <Link href="/" className="brand">Career stories</Link>
      {items.map(([k, href, label]) => <Link key={k} href={href} aria-current={k === active ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
