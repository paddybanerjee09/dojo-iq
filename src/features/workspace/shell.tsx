"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, LogOut, Menu, Settings, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Wordmark } from "@/components/ui/brand";
import styles from "@/features/landing/navigation.module.css";
import { Avatar } from "./avatar";
import { useWorkspace, WorkspaceProvider } from "./provider";

const pages = ["/app", "/app/timeline", "/app/directory"];

function Header() {
  const { data: { profile } } = useWorkspace();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const active = pages.indexOf(pathname);
  const [timeline, setTimeline] = useState("/app/timeline");
  const [menu, setMenu] = useState<"nav" | "account" | null>(null);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLButtonElement>(null);

  if (active === 1 && query && timeline !== pathname + "?" + query) {
    setTimeline(pathname + "?" + query);
  }

  useEffect(() => {
    const element = header.current!;
    const track = () => element.toggleAttribute("data-scrolled", scrollY > 8);
    track();
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, []);

  useEffect(() => {
    if (!menu) return;
    function dismiss(event: Event) {
      const target = event.target as HTMLElement;
      if (!target.closest(menu === "nav" ? ".ws-pages, .ws-toggle" : ".ws-account")) {
        setMenu(null);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(null);
        (menu === "nav" ? toggle : account).current?.focus();
      }
    }
    document.addEventListener("focusin", dismiss);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  return (
    <header ref={header} className={styles.header} onClick={(event) => {
      if ((event.target as Element).closest("a")) setMenu(null);
    }}>
      <nav className={`frame ${styles.nav}`} aria-label="Workspace">
        <div className={styles.brand}>
          <Link href="/app" aria-label="Dojo IQ home" className="inline-flex min-h-11 items-center gap-2 text-3xl">
            <Image src="/assets/logo.webp" alt="" width={66} height={44} />
            <Wordmark />
          </Link>
          <span className="ws-preview">Dev preview</span>
        </div>
        <button ref={toggle} className="ws-icon ws-toggle" aria-label="Navigation" aria-expanded={menu === "nav"}
          aria-controls="ws-pages" onClick={() => setMenu(menu === "nav" ? null : "nav")}>
          {menu === "nav" ? <X /> : <Menu />}
        </button>
        <div id="ws-pages" className="ws-pages" data-open={menu === "nav"}>
          {["Home", "Timeline", "Directory"].map((name, index) => (
            <Link key={name} href={index === 1 ? timeline : pages[index]}
              aria-current={index === active ? "page" : undefined}>{name}</Link>
          ))}
          <span aria-hidden className="ws-indicator"
            style={{ transform: `translateX(${100 * Math.max(active, 0)}%)`, opacity: Number(active >= 0) }} />
        </div>
        <div className="ws-tools">
          <Link href="/app/settings" className="ws-icon" aria-label="Settings" title="Settings"
            aria-current={pathname === "/app/settings" ? "page" : undefined}><Settings size={21} /></Link>
          <div className="ws-account">
            <button ref={account} className="ws-user" aria-expanded={menu === "account"}
              aria-controls="ws-user-links" aria-label={`Account for ${profile.displayName}`}
              onClick={() => setMenu(menu === "account" ? null : "account")}>
              <Avatar profile={profile} /><ChevronDown size={15} />
            </button>
            {menu === "account" && (
              <div id="ws-user-links" className="ws-dropdown ws-enter">
                <strong>{profile.displayName}</strong>
                <Link href="/app/profile"><UserRound size={17} />View Profile</Link>
                <Link href="/app/settings"><Settings size={17} />Settings</Link>
                <Link href="/"><LogOut size={17} />Exit preview</Link>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <WorkspaceProvider>
      <a className="ws-skip" href="#workspace">Skip to content</a>
      <Header />
      <main key={path} id="workspace" className="frame ws-enter" tabIndex={-1}>
        {children}
      </main>
    </WorkspaceProvider>
  );
}
