import Link from "next/link";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser } from "@/lib/supabase/user";
import { AuthForm } from "./auth-form";
import { callbackUrl, enabledProviders } from "./providers";
import styles from "./auth.module.css";

const screens = {
  login: {
    title: "Welcome back",
    description: "Log in to your athlete workspace.",
    question: "New to Dojo IQ?",
    href: "/signup",
    action: "Create Account",
  },
  signup: {
    title: "Create your account",
    description: "Next, tell us about your training to set up your athlete profile.",
    question: "Already have an account?",
    href: "/login",
    action: "Log In",
  },
};

export async function AuthScreen({
  mode, callbackFailed = false,
}: { mode: keyof typeof screens; callbackFailed?: boolean }) {
  if (await getUser()) redirect("/app");
  const { title, description, question, href, action } = screens[mode];
  const callback = callbackUrl();
  const available = isSupabaseConfigured() && (mode === "login" || callback);

  return (
    <div className={`enter ${styles.screen}`}>
      <h1 className="font-display leading-none font-extrabold tracking-tight text-balance uppercase">
        {title}<span className="text-brand-red">.</span>
      </h1>
      {available ? (
        <>
          <p className="mt-4 leading-relaxed text-balance text-secondary">{description}</p>
          <AuthForm mode={mode} providers={callback ? enabledProviders : []} callbackFailed={callbackFailed} />
        </>
      ) : (
        <p role="status" className="my-6 leading-relaxed text-balance text-secondary">
          {process.env.NODE_ENV === "development"
            ? "Add the Supabase project URL, publishable key and site URL to .env.local, then restart the development server."
            : "Account access is unavailable. Please try again later."}
        </p>
      )}
      <p className="flex flex-wrap items-center justify-center gap-x-2 border-t border-border pt-5 text-sm text-secondary">
        {question}
        <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 transition-colors hover:decoration-brand-red active:text-secondary">
          {action}
        </Link>
      </p>
    </div>
  );
}
