"use client";

import { usePathname } from "next/navigation";
import NavBar from "./NavBar";

export default function SiteFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/gildong-mission" || path.startsWith("/gildong-mission/")) {
    return <main id="main-content">{children}</main>;
  }
  const mainClass = path === "/"
    ? "site-main site-main--home"
    : path === "/year-end" ? "site-main site-main--year-end" : "site-main";

  return (
    <div className="class-app">
      <a href="#main-content" className="skip-link">본문 바로가기</a>
      <NavBar />
      <main id="main-content" tabIndex={-1} className={mainClass}>
        {children}
      </main>
    </div>
  );
}
