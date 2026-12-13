import Image from "next/image";
import { providers, type ProviderState } from "./providers";
import styles from "./auth.module.css";

export function ProviderOptions({ state }: { state: ProviderState }) {
  return (
    <div className="my-8 space-y-3">
      {providers.map(({ id, label, image }) => {
        const loading = state.status === "loading" && state.provider === id;
        return (
          <button
            key={id}
            type="button"
            className={styles.provider}
            disabled
            aria-busy={loading}
            aria-describedby="provider-status"
          >
            {loading ? (
              <span className={styles.spinner} aria-hidden="true" />
            ) : id === "google" ? (
              <Image src={image} width={18} height={18} unoptimized alt="" />
            ) : (
              <Image src={image} width={216} height={40} unoptimized alt="" />
            )}
            <span className={id === "apple" && !loading ? "sr-only" : undefined}>{label}</span>
          </button>
        );
      })}
      <p
        id="provider-status"
        role={state.status === "error" ? "alert" : "status"}
        className="flex items-center justify-center gap-2 pt-2 text-center text-sm leading-relaxed text-secondary"
      >
        {state.status === "error" ? (
          <span className="text-error">{state.message}</span>
        ) : state.status === "loading" ? (
          "Connecting to the provider…"
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
              <rect x="5" y="10" width="14" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
            </svg>
            Sign-in and registration aren’t available yet.
          </>
        )}
      </p>
    </div>
  );
}
