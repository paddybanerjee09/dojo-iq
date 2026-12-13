import { redirect } from "next/navigation";
import { signOut } from "@/features/auth/actions";
import styles from "@/features/auth/auth.module.css";
import { OnboardingForm } from "@/features/workspace/onboarding/form";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";

export const metadata = { title: "Athlete profile | Dojo IQ" };

export default async function OnboardingPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (data) redirect("/app");

  return (
    <div className={styles.screen}>
      <h1 className="section-title">Your athlete profile</h1>
      {error ? (
        <p className="my-6 text-warning" role="alert">
          We couldn’t load your profile. <a className="underline underline-offset-4" href="/onboarding">Try again</a>
        </p>
      ) : (
        <OnboardingForm accountId={user.id} />
      )}
      <form action={signOut} className="text-sm text-secondary">
        {user.email && <span className="wrap-anywhere">{user.email} · </span>}
        <button className="min-h-11 cursor-pointer font-semibold text-primary hover:underline">Sign out</button>
      </form>
    </div>
  );
}
