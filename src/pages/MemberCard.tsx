import { useEffect, useState } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { RotateCw } from "lucide-react";
import QRCode from "qrcode";
import { Avatar, Button, PageHeader } from "@/components/ui/kit";
import { useMe, usePortal, useTitle } from "@/lib/hooks";

/** The card's rings are the member's own: one per year since they left, up to what fits. */
const Rings = ({ n }: { n: number }) => <svg aria-hidden viewBox="0 0 200 200" className="absolute -bottom-[45%] -right-[18%] w-[80%] opacity-35">{Array.from({ length: Math.min(14, Math.max(3, n)) }, (_, i) => <circle key={i} cx="100" cy="100" r={10 + i * 6.4} fill="none" stroke="#fff" strokeWidth="2.6" strokeDasharray="0.1 5.4" strokeLinecap="round" />)}</svg>;
export default function MemberCard() {
  const me = useMe();
  const { org } = usePortal();
  const still = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [qr, setQr] = useState("");
  const [x, y] = [useMotionValue(0.5), useMotionValue(0.5)];
  const spring = { stiffness: 180, damping: 18 };
  const rx = useSpring(useTransform(y, [0, 1], [14, -14]), spring);
  const tilt = useSpring(useTransform(x, [0, 1], [-18, 18]), spring);
  const turn = useSpring(0, { stiffness: 90, damping: 15 });
  const ry = useTransform([tilt, turn], ([a, b]: number[]) => a + b);
  const shine = useMotionTemplate`radial-gradient(420px circle at ${useTransform(x, (v) => v * 100)}% ${useTransform(y, (v) => v * 100)}%, rgb(255 255 255 / 0.28), transparent 60%)`;
  useTitle("Member card");
  useEffect(() => { void QRCode.toString(`${location.origin}/verify/${me.id}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then(setQr); }, [me.id]);
  const flip = () => { setFlipped(!flipped); if (still) turn.jump(flipped ? 0 : 180); else turn.set(flipped ? 0 : 180); };
  const face = "absolute inset-0 overflow-hidden rounded-[1.4rem] p-6 text-white shadow-2xl [backface-visibility:hidden] sm:p-8";
  return (
    <>
      <PageHeader title="Member card" sub="Show it at the gate, the library or an event desk. The code confirms you're a current member and shares nothing else." />
      <div className="grid place-items-center gap-8 py-4 [perspective:1300px]" onPointerMove={(e) => { if (still || e.pointerType === "touch") return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width); y.set((e.clientY - r.top) / r.height); }} onPointerLeave={() => { x.set(0.5); y.set(0.5); }}>
        <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }} className="relative aspect-[1.586] w-full max-w-[30rem]">
          <div aria-hidden={flipped} className={face} style={{ background: "#0c4a3b" }}>
            <Rings n={new Date().getFullYear() - me.cohort} />
            <div className="relative flex h-full flex-col justify-between">
              <div className="flex items-start justify-between gap-3"><span className="font-display text-xl font-bold leading-tight">{org.name}</span><Avatar person={me} size={56} className="ring-2 ring-white/60" /></div>
              <div><p className="font-display text-[clamp(1.5rem,6vw,2.1rem)] font-bold leading-tight">{me.name}</p><p className="opacity-90">{me.unit}</p><div className="mt-4 flex gap-8 text-sm"><span><span className="block opacity-80">{org.terms.cohort}</span><b className="text-base">{me.cohort}</b></span>{me.memberId && <span><span className="block opacity-80">{org.terms.memberId}</span><b className="text-base">{me.memberId}</b></span>}</div></div>
            </div>
            <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: shine }} />
          </div>
          <div aria-hidden={!flipped} className={`${face} grid place-content-center justify-items-center gap-3 [transform:rotateY(180deg)]`} style={{ background: "#0c4a3b" }}>
            <div role="img" aria-label="Code to verify this card" className="size-40 rounded-lg bg-white p-3 sm:size-48" dangerouslySetInnerHTML={{ __html: qr }} /><p className="text-sm">Scan to verify</p>
          </div>
        </motion.div>
        <Button look="outline" onClick={flip}><RotateCw />{flipped ? "Show the front" : "Show the code"}</Button>
      </div>
    </>
  );
}
