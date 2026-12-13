import Image from "next/image";
import { Arrow, CreateAccount } from "@/components/ui/actions";
import { Wordmark } from "@/components/ui/brand";
import styles from "./hero.module.css";

function Trajectory({ side }: { side: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 560"
      preserveAspectRatio="none"
      className={styles[side]}
      fill="none"
      stroke="currentColor"
    >
      <g strokeWidth="0.8">
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            opacity={0.12 + (15 - i) * 0.012}
            d={`M-10 ${30 + i * 29} C150 ${60 + i * 24}, 220 ${470 - i * 17}, 610 ${250 - i * 5}`}
          />
        ))}
      </g>
      <path
        d="M-10 175 C150 180 220 385 610 225"
        strokeWidth="1.5"
        pathLength="1"
        className={styles.trace}
      />
    </svg>
  );
}

export function Hero() {
  return (
    <section
      id="home"
      aria-labelledby="product"
      tabIndex={-1}
      className={styles.hero}
    >
      <div className={styles.field} aria-hidden="true">
        <Trajectory side="left" />
        <Trajectory side="right" />
      </div>
      <div className={styles.content}>
        <Image
          src="/assets/logo.webp"
          alt="A red fighter throws a high kick as a blue fighter guards."
          width={1536}
          height={1024}
          sizes="(max-width: 600px) 92vw, (max-height: 900px) 460px, 620px"
          className={styles.fighters}
          preload
        />
        <h1 id="product" className={`enter ${styles.title}`}>
          <Wordmark />
        </h1>
        <p className={`enter ${styles.tagline}`}>Understand every movement.</p>
        <p className={`enter ${styles.description}`}>
          Dojo IQ uses computer vision and biomechanical analysis to turn your
          training footage into measurable insights. Examine your technique,
          understand your performance and track your development as a martial artist.
        </p>
        <div className={`enter ${styles.actions}`}>
          <CreateAccount />
          <a href="#how-it-works" className={`action ${styles.secondary}`}>
            How It Works
            <Arrow className="rotate-90" />
          </a>
        </div>
      </div>
      <a href="#about" aria-label="Scroll to About" className={styles.scroll}>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="m5 6 7 7 7-7" opacity=".45" />
          <path d="m5 12 7 7 7-7" />
        </svg>
      </a>
    </section>
  );
}
