import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { sections } from "./sections";

export function Footer({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="frame flex min-h-28 flex-col items-start justify-between gap-5 py-8 lg:flex-row lg:items-center">
        <Brand />
        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-6 text-sm font-medium text-secondary xl:gap-x-9"
        >
          <div className="footer-links">
            {sections.map(({ id, label }) => (
              <a key={id} href={`#${id}`}>{label}</a>
            ))}
          </div>
          <div className="footer-links">
            <Link href="/app">Athlete Workspace</Link>
            {!signedIn && <Link href="/signup">Create Account</Link>}
          </div>
        </nav>
        <small className="text-sm text-secondary">
          © {new Date().getFullYear()} Dojo IQ
        </small>
      </div>
    </footer>
  );
}
