import Image from "next/image";
import Link from "next/link";

export function Wordmark() {
  return (
    <span className="font-display leading-none font-extrabold whitespace-nowrap italic">
      DOJO <span className="text-brand-red">IQ</span>
    </span>
  );
}

export function Brand({ fromAuth = false }: { fromAuth?: boolean }) {
  const mark = (
    <>
      <Image src="/assets/logo.webp" width={66} height={44} alt="" />
      <Wordmark />
    </>
  );
  const className = "inline-flex min-h-11 items-center gap-2 text-3xl";

  return fromAuth ? (
    <Link href="/#home" className={className} aria-label="Dojo IQ home">
      {mark}
    </Link>
  ) : (
    <a href="#home" className={className} aria-label="Dojo IQ home">
      {mark}
    </a>
  );
}
