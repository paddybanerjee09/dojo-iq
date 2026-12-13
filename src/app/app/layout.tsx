import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/features/workspace/shell";
import "./workspace.css";

export const metadata = {
  title: { default: "Home | Dojo IQ", template: "%s | Dojo IQ" },
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
