import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

export default async function LocalAnalysis({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV !== "development" || !process.env.DOJO_ANALYSIS_ORIGIN ||
      "https://" + (await headers()).get("host") !== process.env.DOJO_ANALYSIS_ORIGIN) notFound();
  return children;
}
