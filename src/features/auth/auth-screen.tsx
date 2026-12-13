import Link from "next/link";
import { ProviderOptions } from "./provider-options";
import styles from "./auth.module.css";

const screens = {
  login: {
    title: "Welcome back",
    description: "Use the same provider you chose when creating your Dojo IQ account.",
    question: "New to Dojo IQ?",
    href: "/signup",
    action: "Create Account",
  },
  signup: {
    title: "Create your account",
    description: "Choose how you’d like to sign in to Dojo IQ.",
    question: "Already have an account?",
    href: "/login",
    action: "Log In",
  },
};

export function AuthScreen({ mode }: { mode: keyof typeof screens }) {
  const { title, description, question, href, action } = screens[mode];

  return (
    <div className={`enter ${styles.screen}`}>
      <h1 className="font-display leading-none font-extrabold tracking-tight text-balance uppercase">
        {title}<span className="text-brand-red">.</span>
      </h1>
      <p className="mt-4 leading-relaxed text-balance text-secondary">{description}</p>
      <ProviderOptions state={{ status: "unavailable" }} />
      <p className="flex flex-wrap items-center justify-center gap-x-2 border-t border-border pt-5 text-sm text-secondary">
        {question}
        <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 transition-colors hover:decoration-brand-red active:text-secondary">
          {action}
        </Link>
      </p>
    </div>
  );
}
