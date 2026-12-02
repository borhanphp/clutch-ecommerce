"use client";

import { useEffect, useState } from "react";

/** See-through over the home page photo, solid once the page scrolls. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <header data-solid={solid} className="site-header">{children}</header>;
}
