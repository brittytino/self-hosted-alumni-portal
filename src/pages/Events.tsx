import { useState } from "react";
import { MapPin, Plus, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { eventSchema } from "@shared/schemas";
import type { EventView } from "@shared/types";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Empty, Img, Item, List, PageHeader, Stack, Tabs } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { cap, time } from "@/lib/format";
import { useApi, usePortal, useTitle } from "@/lib/hooks";
import { DateTile } from "./Home";

const opts = (...v: string[]) => v.map((value) => ({ value, label: cap(value) }));
export const EVENT_FIELDS: FormField[] = [
  { name: "title", label: "Title" },
  { name: "startsAt", label: "Starts", type: "datetime", half: true }, { name: "endsAt", label: "Ends", type: "datetime", half: true },
  { name: "category", label: "Kind", type: "select", half: true, options: opts("reunion", "webinar", "workshop", "networking", "volunteering", "other") },
  { name: "mode", label: "Where people join", type: "select", half: true, options: opts("in-person", "online", "hybrid") },
  { name: "location", label: "Place", half: true }, { name: "capacity", label: "Places", type: "number", half: true, hint: "Leave empty for no limit" },
  { name: "url", label: "Joining link", type: "url", hint: "Shown only to people who are going" },
  { name: "description", label: "Description", type: "area" }, { name: "image", label: "Picture", type: "image" },
];
export default function Events() {
  const { staff } = usePortal();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const q = useApi<EventView[]>(`/events?when=${when}`);
  useTitle("Events");
  return (
    <>
      <PageHeader title="Events" sub="Reunions, talks and days out.">{staff && <FormDialog title="New event" fields={EVENT_FIELDS} schema={eventSchema} initial={{ category: "reunion", mode: "in-person" }} submit="Publish event" done="Event published. Members were notified" onSubmit={(v) => api.post("/events", v)}><Button><Plus />New event</Button></FormDialog>}</PageHeader>
      <Tabs label="When" value={when} onChange={setWhen} items={[{ id: "upcoming", label: "Upcoming" }, { id: "past", label: "Past" }]} />
      <Await q={q}>{(d) => d.length ? <List key={when} className="space-y-4">{d.map((e) => (
        <Item key={e.id}><Link to={`/events/${e.id}`} className="group block rounded-lg"><Card className="flex gap-4 transition-colors group-hover:border-foreground/40 sm:gap-5">
          <DateTile iso={e.startsAt} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold leading-snug">{e.title}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 text-muted-foreground [&_svg]:mr-1 [&_svg]:inline [&_svg]:size-4"><span>{time(e.startsAt)}</span><span>{e.mode === "online" ? <><Video />Online</> : <><MapPin />{e.location || cap(e.mode)}</>}</span></p>
            <div className="mt-3 flex flex-wrap items-center gap-2"><Badge>{cap(e.category)}</Badge>{e.mine === "going" && <Badge tone="primary">You're going</Badge>}{e.mine === "waitlist" && <Badge tone="marigold">On the waiting list</Badge>}{when === "upcoming" && e.capacity !== null && !e.mine && <Badge tone={e.going >= e.capacity ? "marigold" : "plain"}>{e.going >= e.capacity ? "Full" : `${e.capacity - e.going} places left`}</Badge>}</div>
          </div>
          <div className="hidden shrink-0 self-center md:block">{e.image ? <Img id={e.image} className="h-24 w-36 rounded-md" /> : <Stack people={e.people} more={Math.max(0, e.going - 5)} />}</div>
        </Card></Link></Item>
      ))}</List> : <Empty title={when === "past" ? "No past events" : "Nothing planned yet"} body={staff ? "Publish an event and every member gets a notification." : "You'll get a notification when something is announced."} />}</Await>
    </>
  );
}
