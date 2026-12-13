"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { authenticate } from "./actions";
import type { enabledProviders } from "./providers";
import styles from "./auth.module.css";

type Props = {
  mode: "login" | "signup";
  providers: typeof enabledProviders;
  callbackFailed: boolean;
};

export function AuthForm({ mode, providers, callbackFailed }: Props) {
  const signup = mode === "signup";
  const [email, setEmail] = useState("");
  const [state, action, pending] = useActionState(authenticate.bind(null, mode), null);

  if (state && "confirm" in state) {
    return (
      <p role="status" className="my-6 leading-relaxed">
        Check your inbox and open the confirmation link in this browser.
        If you already have an account, log in below.
      </p>
    );
  }

  const message = state?.error ?? (callbackFailed
    ? "That link didn’t complete sign-in. Try logging in again in the browser where you started."
    : null);

  return (
    <>
      <form action={action} className={styles.form}>
        <label className={styles.field}>
          Email address
          <input
            name="email" type="email" autoComplete="username" autoCapitalize="none"
            value={email} onChange={(event) => setEmail(event.target.value)}
            maxLength={254} required
          />
        </label>
        <label className={styles.field}>
          Password
          <input
            name="password" type="password" required
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : undefined}
            aria-describedby={signup ? "password-hint" : undefined}
          />
          {signup && <span id="password-hint" className="font-normal text-secondary">
            Use at least 8 characters.
          </span>}
        </label>
        {message && <p role="alert" className="text-left text-sm text-warning">{message}</p>}
        <button disabled={pending} className={`action action-primary ${styles.submit}`}>
          {pending ? "Connecting…" : signup ? "Create Account" : "Log In"}
        </button>
      </form>
      {providers.length > 0 && (
        <form action={action} className="mb-6 grid gap-3">
          <p className="text-sm text-secondary">or</p>
          {providers.map(({ id, label, image }) => (
            <button key={id} name="provider" value={id} className={styles.provider} disabled={pending}>
              {id === "google" ? (
                <Image src={image} width={18} height={18} unoptimized alt="" />
              ) : (
                <Image src={image} width={216} height={40} unoptimized alt="" />
              )}
              <span className={id === "apple" ? "sr-only" : undefined}>{label}</span>
            </button>
          ))}
        </form>
      )}
    </>
  );
}
