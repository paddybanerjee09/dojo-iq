import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Arrow } from "@/components/ui/actions";
import { Wordmark } from "@/components/ui/brand";
import styles from "@/features/auth/auth.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.layout}>
      <Link className={styles.back} href="/#home">
        <Arrow className="rotate-180" />
        Back to Home
      </Link>
      <div className={styles.identity}>
        <Link href="/#home" aria-label="Dojo IQ home" className="enter">
          <Image
            src="/assets/logo.webp"
            width={1536}
            height={1024}
            sizes="(max-width: 895px) 140px, (max-width: 1680px) 43vw, 720px"
            alt=""
            preload
          />
          <Wordmark />
        </Link>
      </div>
      <div className={styles.panel}>{children}</div>
    </main>
  );
}
