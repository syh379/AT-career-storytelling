// Small line icons for Explore and collections. Monochrome: they take the text color.
const I = ({ d, children }: { d?: string; children?: React.ReactNode }) => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d ? <path d={d} /> : children}</svg>
);
export const StackIcon = () => <I><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" opacity=".55" /></I>;
export const TrendIcon = () => <I><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></I>;
export const TalkIcon = () => <I><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" /></I>;
export const MarkerIcon = () => <I><path d="m15 4 5 5-9 9H6v-5l9-9Z" /><path d="M4 21h8" /></I>;
export const NewIcon = () => <I><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></I>;
export const BookIcon = () => <I><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></I>;
