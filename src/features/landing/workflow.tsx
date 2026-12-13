import { AccountLink } from "@/components/ui/actions";
import { Reveal } from "./reveal";
import styles from "./workflow.module.css";

const steps = [
  {
    title: "Upload",
    description: "Save a training clip to your private workspace. Add the date, martial art and type of training.",
  },
  {
    title: "Organize",
    description: "Group footage in folders and add tags to find specific drills or techniques.",
  },
  {
    title: "Review",
    description: "Play back a clip and write down what worked, what felt off and what to try next.",
  },
  {
    title: "Track",
    description: "Use your timeline to revisit past sessions and see how often you train.",
  },
];

export function Workflow({ signedIn }: { signedIn: boolean }) {
  return (
    <section
      id="how-it-works"
      tabIndex={-1}
      aria-labelledby="workflow-title"
      className={`frame section-space ${styles.workflow}`}
    >
      <Reveal>
        <h2 id="workflow-title" className="section-title">
          Your training history<span className="text-brand-red">.</span>
        </h2>
        <p className="mt-5 leading-relaxed text-secondary lg:text-lg">
          Start with a single clip and build a record of your practice.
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
        <AccountLink signedIn={signedIn} />
      </div>
    </section>
  );
}
