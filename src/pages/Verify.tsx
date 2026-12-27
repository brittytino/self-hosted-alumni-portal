import { BadgeCheck, CircleX } from "lucide-react";
import { useParams } from "react-router-dom";
import type { Kind } from "@shared/types";
import { Brand } from "@/components/Brand";
import { Await } from "@/components/ui/kit";
import { cap } from "@/lib/format";
import { useApi, usePortal, useTitle } from "@/lib/hooks";
import { ApiError } from "@/lib/api";

export default function Verify() {
  const { id } = useParams();
  const { org } = usePortal();
  const q = useApi<{ name: string; unit: string; cohort: number; kind: Kind }>(`/verify/${id}`);
  useTitle("Verify card");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-8 p-6">
      <Brand />
      {q.error instanceof ApiError && q.error.status === 404 ? <div className="space-y-3"><CircleX className="size-14 text-destructive" /><h1 className="text-4xl font-bold">Not a valid card</h1><p className="text-lg text-muted-foreground">This card doesn't belong to a current member.</p></div>
        : <Await q={q} rows={1}>{(d) => <div className="space-y-3"><BadgeCheck className="size-14 text-primary" /><h1 className="text-4xl font-bold">{d.name}</h1><p className="text-lg">{d.unit}, {org.terms.cohort} {d.cohort}</p><p className="font-semibold text-primary">Current member{d.kind !== "alumni" && ` (${cap(d.kind).toLowerCase()})`}</p></div>}</Await>}
    </main>
  );
}
