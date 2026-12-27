import { Flag } from "lucide-react";
import { reportSchema } from "@shared/schemas";
import type { Reportable } from "@shared/types";
import { api } from "@/lib/api";
import { FormDialog } from "./ui/form-dialog";
import { Button } from "./ui/kit";

export const ReportButton = ({ target, id }: { target: Reportable; id: string }) => (
  <FormDialog title="Report this" description="Moderators will take a look. The person isn't told who reported them." submit="Send report" done="Thanks. A moderator will review it"
    schema={reportSchema.pick({ reason: true })} fields={[{ name: "reason", label: "What's wrong?", type: "area" }]} onSubmit={(v) => api.post("/reports", { ...v, target, targetId: id })}>
    <Button look="ghost" size="sm" className="text-muted-foreground"><Flag />Report</Button>
  </FormDialog>
);
