// The Perspectives mark (square-cornered version): two overlapping panes, one solid and one open, drawn to take the text color
// (so it works in light and dark). Where the open pane crosses the solid one, its line shows as a gap.
export function LogoMark({ size = 26 }: { size?: number }) {
  const back = "360,410 712,245 712,597 360,752";
  const front = "538,465 881,311 881,662 538,816";
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="320 230 600 600" aria-hidden="true">
      <defs><clipPath id="logo-back"><polygon points={back} /></clipPath></defs>
      <polygon points={back} fill="currentColor" />
      <polygon points={front} fill="none" stroke="currentColor" strokeWidth="18" strokeLinejoin="miter" />
      <polygon points={front} fill="none" stroke="var(--bg)" strokeWidth="8" strokeLinejoin="miter" clipPath="url(#logo-back)" />
    </svg>
  );
}

export default function Logo() {
  return <><LogoMark /><span className="logo-text"><span className="logo-word">perspectives</span><span className="logo-by">by Applied Teaming</span></span></>;
}
