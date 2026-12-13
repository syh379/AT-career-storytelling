import Nav from "./Nav";

// Loading placeholders shown while a page's data is on its way (used by the routes' loading.tsx files).
// Each keeps the sidebar in place, so only the content area shimmers.

type Size = { w?: number | string; h?: number; className?: string };
export function Sk({ w = "100%", h = 14, className = "" }: Size) {
  return <span className={`sk ${className}`} style={{ width: w, height: h }} aria-hidden="true" />;
}

function Loading({ className, active, children }: { className: string; active: "explore" | "write" | "me"; children: React.ReactNode }) {
  return (
    <main className={className} role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {children}
      <Nav active={active} />
    </main>
  );
}

export function FeedSkeleton() {
  // Explore's shape: a centred search, a row of topic chips, then shelves of cards.
  return (
    <Loading className="sk-explore" active="explore">
      <div className="sk-center">
        <Sk w="52%" h={40} />
        <Sk w="38%" h={16} />
        <Sk w="100%" h={54} className="sk-search" />
      </div>
      <div className="sk-chips">{[40, 64, 72, 86, 96, 44, 76, 92].map((w, i) => <Sk key={i} w={w} h={34} />)}</div>
      {[0, 1].map((r) => (
        <div className="sk-shelf" key={r}>
          <Sk w={r ? 140 : 240} h={24} />
          <div className="sk-shelf-row">
            {[0, 1, 2, 3].map((i) => (
              <div className="sk-card" key={i}>
                <Sk w="100%" h={0} className="sk-cover" />
                <Sk w="62%" h={13} />
                <Sk w="92%" h={13} />
                <Sk w="46%" h={20} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function WriteSkeleton() {
  return (
    <Loading className="wide sk-write" active="write">
      <Sk w="44%" h={40} className="sk-center" />
      <div className="sk-cards">
        <Sk h={260} className="card" />
        <Sk h={260} className="card" />
      </div>
    </Loading>
  );
}

export function ProfileSkeleton() {
  return (
    <Loading className="wide sk-me" active="me">
      <div className="sk-mast">
        <Sk w={96} h={96} className="round" />
        <div><Sk w="36%" h={34} /><Sk w="22%" h={14} /><Sk w="44%" h={12} /></div>
        <div className="sk-row" style={{ flex: "none" }}><Sk w={150} h={42} className="round" /><Sk w={110} h={42} className="round" /></div>
      </div>
      <div className="sk-row" style={{ padding: "18px 0" }}>{[110, 96, 70, 160].map((w, i) => <Sk key={i} w={w} h={14} />)}</div>
      {[0, 1, 2, 3].map((i) => (
        <div className="sk-post" key={i}><Sk w={i % 2 ? "40%" : "52%"} h={22} /><Sk w="70%" h={14} /></div>
      ))}
    </Loading>
  );
}

export function StorySkeleton() {
  return (
    <Loading className="sk-page" active="explore">
      <Sk w={80} h={12} />
      <div className="sk-gap" />
      <Sk w="92%" h={40} />
      <Sk w="60%" h={40} />
      <Sk w="85%" h={16} />
      <div className="sk-row" style={{ marginTop: 18 }}><Sk w={36} h={36} className="round" /><Sk w={160} h={14} /></div>
      <div className="sk-gap" />
      {[0, 1, 2].map((p) => (
        <div key={p} style={{ marginBottom: 26 }}>
          {[98, 100, 94, 97, 62].map((w, i) => <Sk key={i} w={`${w}%`} h={18} />)}
        </div>
      ))}
    </Loading>
  );
}
