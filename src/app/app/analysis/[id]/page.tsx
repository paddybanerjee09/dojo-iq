import { notFound } from "next/navigation";
import { z } from "zod";
import { AnalysisReport } from "@/features/workspace/analysis/report";

export const metadata = { title: "Video analysis" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <AnalysisReport id={id} />;
}
