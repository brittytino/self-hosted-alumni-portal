import { ExternalLink, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { businessSchema } from "@shared/schemas";
import type { BusinessView } from "@shared/types";
import { ReportButton } from "@/components/Report";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Confirm, Empty, Item, List, PageHeader, PersonRow } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useAction, useApi, useTitle } from "@/lib/hooks";

const FIELDS: FormField[] = [
  { name: "name", label: "Business name" }, { name: "category", label: "What kind?", half: true, placeholder: "Accounting" }, { name: "city", label: "City", half: true },
  { name: "description", label: "What do you do?", type: "area" }, { name: "url", label: "Website (optional)", type: "url" }, { name: "offer", label: "Offer for members (optional)" },
];
export default function Businesses() {
  const q = useApi<BusinessView[]>("/businesses");
  const remove = useAction((id: string) => api.del(`/businesses/${id}`), { done: "Listing removed" });
  useTitle("Businesses");
  return (
    <>
      <PageHeader title="Businesses" sub="Run by people you studied or worked with."><FormDialog title="List your business" fields={FIELDS} schema={businessSchema} submit="Add listing" done="Your business is listed" onSubmit={(v) => api.post("/businesses", v)}><Button><Plus />List your business</Button></FormDialog></PageHeader>
      <Await q={q}>{(d) => d.length ? <List className="grid gap-4 md:grid-cols-2">{d.map((b) => (
        <Item key={b.id}><Card className="flex h-full flex-col">
          <h2 className="text-xl font-semibold">{b.name}</h2><p className="text-muted-foreground">{b.category}{b.city && `, ${b.city}`}</p><p className="prose-text mt-3">{b.description}</p>
          {b.offer && <Badge tone="marigold" className="mt-4 self-start whitespace-normal rounded-md py-1"><Tag />{b.offer}</Badge>}
          <div className="mt-auto pt-5"><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><PersonRow person={b.owner} size={34} sub="Owner" />
            <div className="flex">{b.url && <Button asChild look="ghost" size="sm"><a href={b.url} target="_blank" rel="noreferrer">Visit<ExternalLink /></a></Button>}
              {b.canEdit ? <><FormDialog title="Edit listing" fields={FIELDS} schema={businessSchema} initial={{ ...b }} submit="Save changes" onSubmit={(v) => api.put(`/businesses/${b.id}`, v)}><Button look="ghost" size="sm" aria-label="Edit"><Pencil /></Button></FormDialog><Confirm title={`Remove ${b.name}?`} body="You can list it again later." action="Remove" onConfirm={() => remove.mutate(b.id)}><Button look="ghost" size="sm" aria-label="Remove"><Trash2 /></Button></Confirm></> : <ReportButton target="businesses" id={b.id} />}
            </div></div></div>
        </Card></Item>
      ))}</List> : <Empty title="No businesses listed" body="Run something of your own? Put it in front of people who already know you." />}</Await>
    </>
  );
}
