"use client";
import { Children, useState } from "react";

// Shows the first `step` items of a grid; the last row fades out above a "Load more" button that reveals the next set.
export default function LoadMore({ step = 12, className, children }: { step?: number; className?: string; children: React.ReactNode }) {
  const items = Children.toArray(children);
  const [n, setN] = useState(step);
  const more = items.length - n;
  return (
    <div className={`lmore${more > 0 ? " has-more" : ""}`}>
      <div className={className}>{items.slice(0, n)}</div>
      {more > 0 && (
        <div className="lmore-ft">
          <button className="btn line" onClick={() => setN((x) => x + step)}>Load more <span className="lmore-n">{more} more</span></button>
        </div>
      )}
    </div>
  );
}
