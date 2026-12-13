import { About } from "@/features/landing/about";
import { Hero } from "@/features/landing/hero";
import { Navigation } from "@/features/landing/navigation";

export default function Home() {
  return (
    <>
      <a
        href="#home"
        className="fixed top-3 left-3 z-20 -translate-y-[200%] bg-elevated p-3 focus:translate-y-0"
      >
        Skip to content
      </a>
      <Navigation />
      <main>
        <Hero />
        <About />
      </main>
    </>
  );
}
