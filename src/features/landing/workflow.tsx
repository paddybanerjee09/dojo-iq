import { CreateAccount } from "@/components/ui/actions";
import { Reveal } from "./reveal";
import styles from "./workflow.module.css";

const steps = [
  {
    title: "Upload",
    description: "Upload footage of your training, whether you're shadowboxing, working the heavy bag, hitting pads or sparring.",
  },
  {
    title: "Analyze",
    description: "Computer vision tracks your movement throughout the footage, allowing Dojo IQ to examine positioning, timing and mechanics.",
  },
  {
    title: "Understand",
    description: "Review your performance through visual overlays, movement breakdowns and personalized observations.",
  },
  {
    title: "Improve",
    description: "Apply your feedback during training and compare future sessions to measure your development.",
  },
];

export function Workflow() {
  return (
    <section
      id="how-it-works"
      tabIndex={-1}
      aria-labelledby="workflow-title"
      className={`frame section-space ${styles.workflow}`}
    >
      <Reveal>
        <h2 id="workflow-title" className="section-title">
          From footage to feedback<span className="text-brand-red">.</span>
        </h2>
        <p className="mt-5 leading-relaxed text-secondary lg:text-lg">
          Here’s how you’ll review a training session once Dojo IQ launches.
        </p>
      </Reveal>
      <ol className={styles.steps} role="list">
        {steps.map(({ title, description }, index) => (
          <li key={title}>
            <Reveal className={styles.step}>
              <span className={styles.number} aria-hidden="true">0{index + 1}</span>
              <div>
                <h3 className="font-display text-4xl font-extrabold uppercase">{title}</h3>
                <p className="mt-3 max-w-[55ch] leading-relaxed text-secondary">{description}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <div>
        <CreateAccount />
      </div>
    </section>
  );
}
