import Link from "next/link";

export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}

export function AccountLink({ signedIn }: { signedIn: boolean }) {
  return (
    <Link href={signedIn ? "/app" : "/signup"} className="action action-primary">
      {signedIn ? "Open Workspace" : "Create Account"}
      <Arrow />
    </Link>
  );
}
