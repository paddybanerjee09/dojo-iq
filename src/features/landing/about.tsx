import { PoseFigure } from "./pose-figure";
import { Reveal } from "./reveal";
import styles from "./about.module.css";

const capabilities = [
  {
    title: "Biomechanical Analysis",
    description: "Examine joint angles, body positioning, rotational movement and coordination throughout individual techniques.",
  },
  {
    title: "Technical Analysis",
    description: "Identify recurring movement patterns, inconsistencies and potential areas for technical improvement.",
  },
  {
    title: "Performance Analysis",
    description: "Explore movement speed, execution timing, activity levels and changes in performance throughout a training session.",
  },
  {
    title: "Progress Tracking",
    description: "Compare training sessions over time and monitor how your technique and physical performance develop.",
  },
];

export function About() {
  return (
    <section
      id="about"
      tabIndex={-1}
      aria-labelledby="about-title"
      className="border-y border-border bg-surface"
    >
      <div className="frame section-space">
        <Reveal className={styles.columns}>
          <h2 id="about-title" className="section-title">
            See what you&apos;re missing<span className="text-brand-red">.</span>
          </h2>
          <div className="max-w-[65ch] space-y-4 leading-relaxed text-secondary lg:text-lg">
            <p>
              Every movement in martial arts is the result of a complex interaction
              between timing, positioning, coordination and mechanics. Many of these
              details are difficult to identify at full speed, even when reviewing your
              own footage.
            </p>
            <p>
              Dojo IQ is being developed to make those details visible. By combining
              computer vision with biomechanical analysis, it aims to give athletes
              and coaches a deeper understanding of how they move and perform.
            </p>
          </div>
        </Reveal>
        <Reveal className={`${styles.columns} mt-10 items-center md:mt-16`}>
          <figure className="bg-canvas">
            <PoseFigure />
            <figcaption className="flex flex-wrap items-center justify-between gap-x-4 border-t border-border px-4 py-2 text-sm sm:px-6">
              <span className="font-medium text-secondary">Pose tracking demo</span>
              <label className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="checkbox" defaultChecked className="size-4 cursor-pointer accent-brand-blue" />
                Joint overlay
              </label>
            </figcaption>
          </figure>
          <div>
            <h3 className="mb-4 text-xs font-semibold tracking-widest text-secondary uppercase">
              Planned capabilities
            </h3>
            <dl>
              {capabilities.map(({ title, description }) => (
                <div key={title} className="border-t border-border py-5 last:pb-0">
                  <dt className="text-xl font-semibold tracking-tight lg:text-2xl">{title}</dt>
                  <dd className="mt-2 max-w-[62ch] leading-relaxed text-secondary">
                    {description}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
