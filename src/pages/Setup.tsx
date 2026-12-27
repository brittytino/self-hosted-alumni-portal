import { Navigate } from "react-router-dom";
import { PRESETS } from "@shared/presets";
import { setupSchema } from "@shared/schemas";
import type { Me, OrgType } from "@shared/types";
import { Button, Field, Input } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useAction, usePortal, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { AuthFrame, useForm } from "./Auth";

export default function Setup() {
  const { needsSetup, setMe } = usePortal();
  const f = useForm(setupSchema, { token: "", orgName: "", orgType: "college" as OrgType, name: "", email: "", password: "" });
  const go = useAction(() => api.post<{ user: Me }>("/setup", f.v), { then: (r) => setMe(r.user), quiet: true });
  useTitle("Set up");
  if (!needsSetup) return <Navigate to="/home" replace />;
  return (
    <AuthFrame title="Set up your portal" sub="Two minutes now. Everything can be changed later.">
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (f.check()) go.mutate(); }}>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">What is it for?</legend>
          <div className="grid gap-2">
            {(Object.keys(PRESETS) as OrgType[]).map((t) => (
              <label key={t} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-2.5 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-primary", f.v.orgType === t ? "border-primary bg-primary/10" : "border-input/60 bg-card hover:border-foreground/40")}>
                <input type="radio" name="type" className="size-4 accent-[hsl(var(--primary))]" checked={f.v.orgType === t} onChange={() => f.set("orgType", t)} />
                <span><span className="font-semibold">{PRESETS[t].label}</span><span className="block text-sm text-muted-foreground">{PRESETS[t].hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Name of the organisation" error={f.errors.orgName}>{(p) => <Input {...p} {...f.bind("orgName")} autoComplete="organization" />}</Field>
        <Field label="Your name" error={f.errors.name}>{(p) => <Input {...p} {...f.bind("name")} autoComplete="name" />}</Field>
        <Field label="Your email" hint="This becomes the first administrator account" error={f.errors.email}>{(p) => <Input {...p} {...f.bind("email")} type="email" autoComplete="email" />}</Field>
        <Field label="Password" hint="At least 10 characters" error={f.errors.password}>{(p) => <Input {...p} {...f.bind("password")} type="password" autoComplete="new-password" />}</Field>
        <Field label="Setup code" hint="Printed in the server log when it started" error={f.errors.token}>{(p) => <Input {...p} {...f.bind("token")} autoComplete="off" />}</Field>
        {go.error && <p role="alert" className="font-medium text-destructive">{go.error.message}</p>}
        <Button type="submit" size="lg" className="w-full" busy={go.isPending}>Create the portal</Button>
      </form>
    </AuthFrame>
  );
}
