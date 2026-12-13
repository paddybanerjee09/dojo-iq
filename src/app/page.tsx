import { About } from "@/features/landing/about";
import { Footer } from "@/features/landing/footer";
import { Hero } from "@/features/landing/hero";
import { Navigation } from "@/features/landing/navigation";
import { Workflow } from "@/features/landing/workflow";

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
        <Workflow />
      </main>
      <Footer />
    </>
  );
}
