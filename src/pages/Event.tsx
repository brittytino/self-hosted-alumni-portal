import { useState } from "react";
import { CalendarPlus, Check, Download, Pencil, Trash2, Video } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { eventSchema } from "@shared/schemas";
import type { EventView } from "@shared/types";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Confirm, Img, Input, PersonRow } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { cap, count, day, save, span, toCsv, toIcs } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { EVENT_FIELDS } from "./Events";

export default function Event() {
  const { id } = useParams();
  const { staff, org } = usePortal();
  const go = useNavigate();
  const q = useApi<EventView>(`/events/${id}`);
  const [find, setFind] = useState("");
  const rsvp = useAction(() => api.post<EventView>(`/events/${id}/rsvp`), { done: (e) => e.mine === "going" ? "You're going" : e.mine ? "You're on the waiting list" : "Your place has been released" });
  const mark = useAction((uid: string) => api.post(`/events/${id}/checkin/${uid}`));
  const remove = useAction(() => api.del(`/events/${id}`), { done: "Event deleted", then: () => go("/events") });
  useTitle(q.data?.title ?? "Event");
  return (
    <Await q={q}>{(e) => {
      const over = Date.parse(e.endsAt) < Date.now();
      const full = e.capacity !== null && e.going >= e.capacity;
      const come = e.attendees?.filter((a) => a.name.toLowerCase().includes(find.toLowerCase()));
      return (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            {e.image && <Img id={e.image} className="mb-6 aspect-[21/9] w-full rounded-lg" />}
            <div className="mb-3 flex gap-2"><Badge>{cap(e.category)}</Badge><Badge>{cap(e.mode)}</Badge></div>
            <h1 className="text-4xl font-bold sm:text-5xl">{e.title}</h1>
            <p className="mt-4 text-lg font-medium">{span(e.startsAt, e.endsAt)}</p>
            {e.location && <p className="text-lg text-muted-foreground">{e.location}</p>}
            <p className="prose-text mt-6">{e.description}</p>
            {staff && (
              <div className="mt-6 flex flex-wrap gap-2">
                <FormDialog title="Edit event" fields={EVENT_FIELDS} schema={eventSchema} initial={{ ...e }} submit="Save changes" done="Event updated" onSubmit={(v) => api.put(`/events/${e.id}`, v)}><Button look="outline"><Pencil />Edit</Button></FormDialog>
                <Confirm title="Delete this event?" body={over ? "Its attendance record will be lost." : "Everyone who registered will be told it was cancelled."} action="Delete event" onConfirm={() => remove.mutate()}><Button look="danger"><Trash2 />Delete</Button></Confirm>
              </div>
            )}
            {e.attendees && come && (
              <Card className="mt-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div><h2 className="text-xl font-semibold">Check-in</h2><p className="text-muted-foreground">{e.attendees.filter((a) => a.checkedIn).length} of {e.attendees.length} arrived</p></div>
                  <Button look="outline" size="sm" onClick={() => save(`${e.title}.csv`, toCsv([["Name", org.terms.unit, org.terms.cohort, "Attended"], ...e.attendees!.map((a) => [a.name, a.unit, a.cohort, a.checkedIn ? "Yes" : "No"])]), "text/csv")}><Download />Export</Button>
                </div>
                {e.attendees.length > 6 && <Input type="search" aria-label="Find someone" placeholder="Find someone" className="mb-3" value={find} onChange={(x) => setFind(x.target.value)} />}
                <div className="divide-y">{come.map((a) => <div key={a.id} className="py-2.5"><PersonRow person={a} sub={`${a.unit} · ${a.cohort}`}><Button look={a.checkedIn ? "primary" : "outline"} size="sm" aria-pressed={a.checkedIn} onClick={() => mark.mutate(a.id)}>{a.checkedIn && <Check />}{a.checkedIn ? "Arrived" : "Check in"}</Button></PersonRow></div>)}</div>
                {!e.attendees.length && <p className="text-muted-foreground">No one has registered yet.</p>}
              </Card>
            )}
          </div>
          <Card className="space-y-4 lg:sticky lg:top-24">
            <div><p className="font-display text-2xl font-bold">{e.going}{e.capacity !== null && <span className="text-muted-foreground"> of {e.capacity}</span>} going</p>{e.waiting > 0 && <p className="text-muted-foreground">{count(e.waiting, "person", "people")} waiting</p>}</div>
            {over ? <p className="text-muted-foreground">This event ended on {day(e.endsAt)}.</p> : <Button size="lg" look={e.mine ? "outline" : "primary"} className="w-full" busy={rsvp.isPending} onClick={() => rsvp.mutate()}>{e.mine === "going" ? "Can't make it" : e.mine ? "Leave the waiting list" : full ? "Join the waiting list" : "I'm going"}</Button>}
            {e.mine === "waitlist" && <p className="text-sm text-muted-foreground">If someone drops out, you move up and get a notification.</p>}
            {e.url && !over && <Button asChild className="w-full"><a href={e.url} target="_blank" rel="noreferrer"><Video />Join online</a></Button>}
            {!over && <Button look="ghost" className="w-full" onClick={() => save(`${e.title}.ics`, toIcs(e), "text/calendar")}><CalendarPlus />Add to calendar</Button>}
            {e.people.length > 0 && <div className={cn("space-y-3 border-t pt-4")}>{e.people.map((p) => <PersonRow key={p.id} person={p} size={34} sub={`${p.unit} · ${p.cohort}`} />)}</div>}
          </Card>
        </div>
      );
    }}</Await>
  );
}
