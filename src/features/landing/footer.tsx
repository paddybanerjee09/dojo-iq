import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { sections } from "./sections";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="frame flex min-h-28 flex-col items-start justify-between gap-5 py-8 lg:flex-row lg:items-center">
        <Brand />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm font-medium text-secondary xl:gap-x-9 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center [&_a]:transition-colors [&_a:hover]:text-primary [&_a:active]:text-secondary">
          {sections.map(({ id, label }) => (
            <a key={id} href={`#${id}`}>{label}</a>
          ))}
          <Link href="/login">Log In</Link>
          <Link href="/signup">Create Account</Link>
        </nav>
        <small className="text-sm text-secondary">
          © {new Date().getFullYear()} Dojo IQ
        </small>
      </div>
    </footer>
  );
}
