"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/ui/brand";
import { sections, type SectionId } from "./sections";
import styles from "./navigation.module.css";

export function Navigation({ signedIn }: { signedIn: boolean }) {
  const [current, setCurrent] = useState<SectionId>("home");
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const links = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = header.current!;
    const targets = sections.map(({ id }) => ({
      id,
      section: document.getElementById(id),
    }));

    function track() {
      const edge = Math.max(bar.offsetHeight + 1, window.innerHeight * 0.32);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      let active: SectionId = "home";
      for (const { id, section } of targets) {
        if (section && (section.getBoundingClientRect().top <= edge || atEnd)) {
          active = id;
        }
      }
      bar.toggleAttribute("data-scrolled", window.scrollY > 8);
      setCurrent(active);
    }

    track();
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", track);
    return () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
    };
  }, []);

  useEffect(() => {
    const list = links.current!;
    function placeIndicator() {
      const selected = list.querySelector<HTMLElement>('[aria-current="location"]')!;
      list.style.setProperty("--left", selected.offsetLeft + "px");
      list.style.setProperty("--width", String(selected.offsetWidth));
    }

    const observer = new ResizeObserver(placeIndicator);
    observer.observe(list);
    placeIndicator();
    return () => observer.disconnect();
  }, [current]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 56rem)");
    function close() {
      setOpen(false);
    }
    function dismiss(event: Event) {
      if (!header.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        toggle.current?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      desktop.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <header
      className={styles.header}
      ref={header}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) setOpen(false);
      }}
    >
      <nav className={`frame ${styles.nav}`} aria-label="Main">
        <div className={styles.brand}>
          <Brand />
          <span>In development</span>
        </div>
        <button
          type="button"
          ref={toggle}
          aria-expanded={open}
          aria-controls="navigation"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className={styles.toggle}
        >
          <span />
          <span />
        </button>
        <div id="navigation" className={styles.menu} data-open={open}>
          <div className={styles.links} ref={links}>
            {sections.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={id === current ? "location" : undefined}
              >
                {label}
              </a>
            ))}
          </div>
          <div className={styles.account}>
            {!signedIn && <Link href="/login">Log In</Link>}
            <Link href={signedIn ? "/app" : "/signup"} className="action action-primary min-h-11 px-5 text-sm">
              {signedIn ? "Open Workspace" : "Create Account"}
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}
