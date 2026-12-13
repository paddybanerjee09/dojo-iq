import Image from "next/image";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-svh max-w-[112rem] flex-col px-gutter">
      <header className="flex items-center justify-between border-b border-border py-5 md:py-7">
        <p className="font-display text-3xl leading-none font-extrabold italic md:text-4xl">
          DOJO <span className="text-brand-red">IQ</span>
        </p>
        <p className="text-xs font-semibold tracking-widest text-secondary uppercase">
          In development
        </p>
      </header>

      <main className="grid flex-1 content-center items-center gap-y-6 py-10 md:landscape:grid-cols-[46%_54%] md:py-14">
        <div className="w-full max-w-[34rem] justify-self-center md:landscape:max-w-none">
          <h1 className="font-display text-[clamp(3.5rem,18vw,7rem)] leading-[0.9] font-extrabold tracking-tight uppercase md:landscape:text-[min(9.4vw,10.5rem)]">
            Train with
            <br />
            precision<span className="text-brand-red">.</span>
          </h1>
          <p className="mt-6 max-w-[38ch] text-base leading-relaxed text-balance text-secondary md:mt-8 lg:text-xl">
            Computer vision and biomechanical analysis for martial artists.
          </p>
        </div>
        <Image
          src="/assets/logo.webp"
          alt="A red fighter throws a high kick as a blue fighter guards."
          width={1536}
          height={1024}
          sizes="(orientation: portrait) min(100vw, 544px), (min-width: 1792px) 908px, (min-width: 768px) 51vw, 100vw"
          className="h-auto w-full max-w-[34rem] justify-self-center md:landscape:-mt-[6%] md:landscape:w-[106%] md:landscape:max-w-none"
          preload
        />
      </main>

      <details className="group border-t border-border py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-semibold transition-colors hover:underline hover:underline-offset-4 active:text-secondary md:py-6 [&::-webkit-details-marker]:hidden">
          How it will work
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 10h16" />
            <path className="group-open:hidden" d="M10 2v16" />
          </svg>
        </summary>
        <p className="max-w-[65ch] pt-3 pb-6 leading-relaxed text-secondary">
          Dojo IQ will track joint movement in your training videos so you can
          review a strike frame by frame and compare it with earlier sessions.
          Uploads and analysis are still in development.
        </p>
      </details>
    </div>
  );
}
