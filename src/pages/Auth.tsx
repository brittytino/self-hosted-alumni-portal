import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "@shared/schemas";
import type { Me } from "@shared/types";
import type { z } from "zod";
import { Brand, ThemeButton } from "@/components/Brand";
import { Button, Check, Field, Input, Select } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useAction, usePortal, useTitle } from "@/lib/hooks";
import { Scene } from "@/three/Scene";

export function useForm<T extends Record<string, unknown>>(schema: z.ZodType, start: T) {
  const [v, setV] = useState(start);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const set = (k: keyof T, value: unknown) => { setV((x) => ({ ...x, [k]: value })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const bind = (k: keyof T) => ({ value: String(v[k] ?? ""), onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const check = () => {
    const r = schema.safeParse(v);
    const next: Record<string, string> = {};
    for (const i of r.error?.issues ?? []) next[String(i.path[0])] ??= i.message;
    setErrors(next);
    return r.success;
  };
  return { v, set, bind, errors, check };
}

export const AuthFrame = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-6">
      <div className="flex items-center justify-between"><Brand /><ThemeButton /></div>
      <div className="my-auto py-10"><h1 className="text-4xl font-bold">{title}</h1>{sub && <p className="mt-2 text-muted-foreground">{sub}</p>}<div className="mt-7">{children}</div></div>
    </main>
    <Scene className="hidden border-l lg:sticky lg:top-0 lg:block lg:h-dvh" />
  </div>
);

export default function Auth({ view }: { view: "login" | "register" | "forgot" | "reset" }) {
  const { me, needsSetup } = usePortal();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (needsSetup) return <Navigate to="/setup" replace />;
  if (me && view !== "reset") return <Navigate to={from ?? "/home"} replace />;
  return { login: <Login />, register: <Register />, forgot: <Forgot />, reset: <Reset /> }[view];
}

const useEnter = () => { const { setMe } = usePortal(); return (r: { user: Me }) => setMe(r.user); };
const DEMO_PASSWORD = "demo-password";

function Login() {
  const { org, demo } = usePortal();
  const enter = useEnter();
  const f = useForm(loginSchema, { identifier: "", password: "" });
  const go = useAction((v: { identifier: string; password: string }) => api.post<{ user: Me }>("/auth/login", v), { then: enter, quiet: true });
  useTitle("Sign in");
  return (
    <AuthFrame title="Welcome back" sub={demo ? "This demo runs in your browser with invented people. Pick who to be." : undefined}>
      {demo && (
        <div className="mb-7 grid gap-2">
          {([["member@example.org", "A member", "Ananya, a designer in Chennai"], ["mod@example.org", "A moderator", "Daniel, who runs events and news"], ["admin@example.org", "An administrator", "Meera, who runs the alumni office"]] as const).map(([identifier, label, who]) => (
            <button key={identifier} type="button" disabled={go.isPending} onClick={() => go.mutate({ identifier, password: DEMO_PASSWORD })} className="rounded-lg border border-input/60 bg-card px-4 py-3 text-left transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-60"><span className="font-semibold">{label}</span><span className="block text-sm text-muted-foreground">{who}</span></button>
          ))}
          <p className="mt-3 text-sm text-muted-foreground">Or sign in with a demo account you created:</p>
        </div>
      )}
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (f.check()) go.mutate(f.v); }}>
        <Field label={`Email or ${org.terms.memberId.toLowerCase()}`} error={f.errors.identifier}>{(p) => <Input {...p} {...f.bind("identifier")} autoComplete="username" autoCapitalize="none" />}</Field>
        <Field label="Password" error={f.errors.password}>{(p) => <Input {...p} {...f.bind("password")} type="password" autoComplete="current-password" />}</Field>
        {go.error && <p role="alert" className="font-medium text-destructive">{go.error.message}</p>}
        <Button type="submit" size="lg" className="w-full" busy={go.isPending}>Sign in</Button>
      </form>
      <div className="mt-6 flex justify-between text-[0.95rem]"><Link className="link" to="/register">Join the network</Link><Link className="link" to="/forgot">Forgot password?</Link></div>
    </AuthFrame>
  );
}

function Register() {
  const { org } = usePortal();
  const [params] = useSearchParams();
  const enter = useEnter();
  const f = useForm(registerSchema, { name: "", email: "", password: "", memberId: "", unit: "", cohort: "", kind: "alumni", invite: params.get("invite") ?? "", consent: false });
  const go = useAction(() => api.post<{ user: Me }>("/auth/register", f.v), { then: enter, quiet: true });
  const { terms } = org;
  useTitle("Join");
  return (
    <AuthFrame title={`Join ${org.name}`} sub={{ approval: "An administrator checks each new member, usually within a few days.", open: "It takes about a minute.", invite: "You'll need an invite code from the organisers." }[org.registration]}>
      <form noValidate className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); if (f.check()) go.mutate(); }}>
        <Field className="col-span-2" label="Full name" hint="As it appears in the records" error={f.errors.name}>{(p) => <Input {...p} {...f.bind("name")} autoComplete="name" />}</Field>
        <Field className="col-span-2" label="Email" error={f.errors.email}>{(p) => <Input {...p} {...f.bind("email")} type="email" autoComplete="email" />}</Field>
        <Field className="col-span-2" label="Password" hint="At least 10 characters" error={f.errors.password}>{(p) => <Input {...p} {...f.bind("password")} type="password" autoComplete="new-password" />}</Field>
        <Field className="col-span-2" label={terms.unit} error={f.errors.unit}>{(p) => <Select {...p} {...f.bind("unit")}><option value="">Choose…</option>{org.units.map((u) => <option key={u}>{u}</option>)}</Select>}</Field>
        <Field label={terms.cohort} hint="Four-digit year" error={f.errors.cohort && "Enter a year"}>{(p) => <Input {...p} {...f.bind("cohort")} inputMode="numeric" maxLength={4} />}</Field>
        <Field label="I am" error={f.errors.kind}>{(p) => <Select {...p} {...f.bind("kind")}><option value="alumni">{org.type === "association" ? "A member" : org.type === "company" ? "A former employee" : "A graduate"}</option>{org.type !== "company" && org.type !== "association" && <option value="student">A student</option>}<option value="staff">Staff</option></Select>}</Field>
        <Field className="col-span-2" label={`${terms.memberId} (optional)`} hint="Helps the administrator confirm who you are" error={f.errors.memberId}>{(p) => <Input {...p} {...f.bind("memberId")} />}</Field>
        {(org.registration === "invite" || f.v.invite) && <Field className="col-span-2" label="Invite code" error={f.errors.invite}>{(p) => <Input {...p} {...f.bind("invite")} />}</Field>}
        <div className="col-span-2">
          <Check checked={f.v.consent as boolean} onChange={(e) => f.set("consent", e.target.checked)} label={`I agree that ${org.name} may store these details to run this network`} hint="Members see your name and profile. You decide who sees your email and phone, and you can download or delete everything in Settings." />
          {f.errors.consent && <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">{f.errors.consent}</p>}
        </div>
        {go.error && <p role="alert" className="col-span-2 font-medium text-destructive">{go.error.message}</p>}
        <Button type="submit" size="lg" className="col-span-2" busy={go.isPending}>Create account</Button>
      </form>
      <p className="mt-6">Already a member? <Link className="link" to="/login">Sign in</Link></p>
    </AuthFrame>
  );
}

function Forgot() {
  const { org, mail } = usePortal();
  const f = useForm(forgotSchema, { email: "" });
  const go = useAction(() => api.post("/auth/forgot", f.v), { quiet: true });
  useTitle("Reset password");
  if (!mail) return (
    <AuthFrame title="Reset your password"><p>This portal doesn't send email, so an administrator will create a reset link for you.{org.contactEmail && <> Write to <a className="link" href={`mailto:${org.contactEmail}`}>{org.contactEmail}</a>.</>}</p><Button asChild look="outline" className="mt-6"><Link to="/login">Back to sign in</Link></Button></AuthFrame>
  );
  if (go.isSuccess) return <AuthFrame title="Check your email" sub={`If ${f.v.email} belongs to an account, a link is on its way. It works for one hour.`}><Button asChild look="outline"><Link to="/login">Back to sign in</Link></Button></AuthFrame>;
  return (
    <AuthFrame title="Reset your password" sub="We'll email you a link to set a new one.">
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (f.check()) go.mutate(); }}>
        <Field label="Email" error={f.errors.email ?? go.error?.message}>{(p) => <Input {...p} {...f.bind("email")} type="email" autoComplete="email" />}</Field>
        <Button type="submit" size="lg" className="w-full" busy={go.isPending}>Send the link</Button>
      </form>
      <p className="mt-6"><Link className="link" to="/login">Back to sign in</Link></p>
    </AuthFrame>
  );
}

function Reset() {
  const [params] = useSearchParams();
  const enter = useEnter();
  const nav = useNavigate();
  const f = useForm(resetSchema, { token: params.get("token") ?? "", password: "" });
  const go = useAction(() => api.post<{ user: Me }>("/auth/reset", f.v), { then: (r) => { enter(r); nav("/home", { replace: true }); }, quiet: true });
  useTitle("Set a password");
  return (
    <AuthFrame title="Set a new password" sub="You'll be signed in straight away, and signed out everywhere else.">
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (f.check()) go.mutate(); }}>
        <Field label="New password" hint="At least 10 characters" error={f.errors.password ?? (f.errors.token ? "This link is incomplete. Copy the whole address" : go.error?.message)}>{(p) => <Input {...p} {...f.bind("password")} type="password" autoComplete="new-password" />}</Field>
        <Button type="submit" size="lg" className="w-full" busy={go.isPending}>Save and continue</Button>
      </form>
    </AuthFrame>
  );
}
