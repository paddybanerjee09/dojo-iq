import Image from "next/image";

export function Wordmark() {
  return (
    <span className="font-display leading-none font-extrabold whitespace-nowrap italic">
      DOJO <span className="text-brand-red">IQ</span>
    </span>
  );
}

export function Brand() {
  return (
    <a
      href="#home"
      aria-label="Dojo IQ home"
      className="inline-flex min-h-11 items-center gap-2 text-3xl"
    >
      <Image src="/assets/logo.webp" width={66} height={44} alt="" />
      <Wordmark />
    </a>
  );
}
