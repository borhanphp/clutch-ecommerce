const I = ({ d, className = "size-6" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
type P = { className?: string };
export const Search = (p: P) => <I {...p} d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20" />;
export const User = (p: P) => <I {...p} d="M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5ZM4.5 20c.6-3.6 3.6-5.5 7.5-5.5s6.9 1.9 7.500 5.500" />;
export const BagIcon = (p: P) => <I {...p} d="M5.500 8h13l.9 12H4.600L5.500 8ZM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500" />;
export const Menu = (p: P) => <I {...p} d="M3.500 8h17M3.500 16h17" />;
export const Close = (p: P) => <I {...p} d="m5.500 5.500 13 13M18.500 5.500l-13 13" />;
export const Left = (p: P) => <I {...p} d="M20 12H4.500m6-6.500L4 12l6.500 6.500" />;
export const Right = (p: P) => <I {...p} d="M4 12h15.500m-6-6.500L20 12l-6.500 6.500" />;
export const Plus = (p: P) => <I {...p} d="M12 5v14M5 12h14" />;
export const Sliders = (p: P) => <I {...p} d="M3.500 8h9m4 0h4M3.500 16h3m4 0h10M14.500 10.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 18.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z" />;
export const Truck = (p: P) => <I {...p} d="M2.500 6.500h11v10h-11v-10ZM13.500 10h4l4 3.500v3h-8V10ZM6.500 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />;
export const Cash = (p: P) => <I {...p} d="M2.500 6.500h19v11h-19v-11ZM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM5.500 9.500v5m13-5v5" />;
export const Box = (p: P) => <I {...p} d="m12 3 8.500 4.500v9L12 21l-8.500-4.500v-9L12 3ZM3.500 7.500 12 12l8.500-4.500M12 12v9" />;
export const Pin = (p: P) => <I {...p} d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 1 1 13 0c0 5-6.500 11-6.500 11ZM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z" />;
