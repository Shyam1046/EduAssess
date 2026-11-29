import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Timer, Workflow } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/forms/Field";
import { Logo } from "@/components/common/Logo";
import { InlineNotice } from "@/components/common/States";
import { loginSchema, type LoginForm } from "@/schemas";
import { ApiError } from "@/services/api/errors";
import { HOME } from "@/routes/guards";

function AssessmentGraphic() {
  // Abstract product illustration: a question card, navigation palette, timer and score ring.
  const palette = ["a", "a", "c", "a", "r", "a", "n", "a", "a", "c", "n", "n", "a", "a", "n", "n"];
  const fill: Record<string, string> = { a: "#16A34A", c: "#2563EB", r: "#F59E0B", n: "rgba(255,255,255,0.10)" };
  return (
    <svg viewBox="0 0 440 300" className="w-full max-w-[440px]" role="img" aria-label="Illustration of an online examination interface">
      <defs>
        <linearGradient id="card" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.04)" />
        </linearGradient>
      </defs>
      {/* question card */}
      <rect x="0" y="20" width="276" height="250" rx="14" fill="url(#card)" stroke="rgba(255,255,255,0.14)" />
      <rect x="22" y="44" width="70" height="8" rx="4" fill="#38BDF8" opacity="0.9" />
      <rect x="22" y="66" width="220" height="8" rx="4" fill="rgba(255,255,255,0.55)" />
      <rect x="22" y="82" width="170" height="8" rx="4" fill="rgba(255,255,255,0.35)" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(22 ${108 + i * 36})`}>
          <rect width="232" height="28" rx="7" fill={i === 1 ? "rgba(37,99,235,0.35)" : "rgba(255,255,255,0.06)"} stroke={i === 1 ? "#60A5FA" : "rgba(255,255,255,0.12)"} />
          <circle cx="16" cy="14" r="7" fill="none" stroke={i === 1 ? "#93C5FD" : "rgba(255,255,255,0.35)"} strokeWidth="1.5" />
          {i === 1 && <circle cx="16" cy="14" r="3.5" fill="#BFDBFE" />}
          <rect x="32" y="11" width={[120, 150, 96, 132][i]} height="6" rx="3" fill="rgba(255,255,255,0.45)" />
        </g>
      ))}
      {/* palette */}
      <rect x="292" y="20" width="148" height="160" rx="14" fill="url(#card)" stroke="rgba(255,255,255,0.14)" />
      <rect x="308" y="38" width="56" height="6" rx="3" fill="rgba(255,255,255,0.5)" />
      {palette.map((s, i) => (
        <rect key={i} x={308 + (i % 4) * 30} y={56 + Math.floor(i / 4) * 28} width="22" height="20" rx="5" fill={fill[s]} stroke={i === 9 ? "#ffffff" : "none"} strokeWidth="1.5" />
      ))}
      {/* timer + score */}
      <rect x="292" y="192" width="148" height="78" rx="14" fill="url(#card)" stroke="rgba(255,255,255,0.14)" />
      <circle cx="330" cy="231" r="20" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
      <circle cx="330" cy="231" r="20" fill="none" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" strokeDasharray="125.6" strokeDashoffset="38" transform="rotate(-90 330 231)" />
      <rect x="362" y="219" width="58" height="8" rx="4" fill="rgba(255,255,255,0.6)" />
      <rect x="362" y="235" width="40" height="6" rx="3" fill="rgba(255,255,255,0.3)" />
    </svg>
  );
}

const FEATURES = [
  { icon: Timer, title: "Time-bound CBT experience", text: "Question palette, review flags and a drift-free countdown." },
  { icon: Workflow, title: "Automated evaluation pipeline", text: "Submissions flow straight to the evaluation service." },
  { icon: ShieldCheck, title: "Role-based access", text: "Separate administrator and candidate workspaces, secured with JWT." },
];

export default function LoginPage() {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { username: "", password: "", remember: false } });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await login({ username: values.username.trim(), password: values.password }, values.remember);
      const from = location.state?.from;
      const target = from && from.startsWith(user.role === "ADMIN" ? "/admin" : "/student") ? from : HOME[user.role];
      toast.success(`Signed in as ${user.username}`);
      navigate(target, { replace: true });
    } catch (e) {
      // Keep the username, clear only the password.
      setValue("password", "");
      setFormError(e instanceof ApiError ? e.message : "Sign-in failed. Please try again.");
    }
  });

  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-navy-900 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
        <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-brand/25 blur-[120px]" />
        <div className="relative flex flex-1 flex-col px-12 py-10 xl:px-16">
          <Logo inverted />
          <div className="mt-auto max-w-lg pt-16">
            <p className="text-sm font-medium tracking-wide text-accent">Assess. Evaluate. Excel.</p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.15] tracking-tight xl:text-[40px]">Secure online examinations with automated evaluation.</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-blue-100/75">
              EduAssess Global helps institutions and certification bodies author examinations, run time-bound assessments and publish results, all on one distributed platform.
            </p>
          </div>
          <motion.div className="mt-10" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
            <AssessmentGraphic />
          </motion.div>
          <ul className="mt-10 grid gap-5 xl:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="text-[13px]">
                <f.icon className="mb-2 size-4 text-accent" aria-hidden />
                <div className="font-medium text-white">{f.title}</div>
                <div className="mt-1 leading-relaxed text-blue-100/60">{f.text}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Form panel */}
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <h2 className="text-2xl font-semibold tracking-tight">Sign in to EduAssess</h2>
            <p className="mt-1.5 text-sm text-muted">Use the credentials issued by your institution. You'll be taken to your administrator or candidate workspace automatically.</p>

            {sessionNotice && (
              <InlineNotice tone="warning" icon={<Lock />} className="mt-6" action={<button className="text-xs font-medium underline" onClick={clearSessionNotice}>Dismiss</button>}>
                {sessionNotice}
              </InlineNotice>
            )}
            {formError && (
              <InlineNotice tone="danger" className="mt-6">
                {formError}
              </InlineNotice>
            )}

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <Field id="username" label="Username" error={errors.username?.message}>
                <Input id="username" autoComplete="username" autoFocus placeholder="Enter your username" aria-invalid={!!errors.username} aria-describedby={errors.username ? "username-error" : undefined} {...register("username")} className="h-10" />
              </Field>
              <Field id="password" label="Password" error={errors.password?.message}>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "password-error" : undefined}
                    className="h-10 pr-10"
                    {...register("password")}
                  />
                  <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <div className="flex items-start gap-2.5 pt-1">
                <Checkbox id="remember" checked={watch("remember")} onCheckedChange={(v) => setValue("remember", v === true)} className="mt-0.5" />
                <div>
                  <Label htmlFor="remember" className="font-normal">Keep me signed in on this device</Label>
                  <p className="mt-0.5 text-xs text-muted">Stays signed in after the browser closes, until your session expires (1 hour). Avoid on shared computers.</p>
                </div>
              </div>
              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                {isSubmitting ? "Signing in…" : "Sign in"}
                {!isSubmitting && <ArrowRight />}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              New student?{" "}
              <Link to="/register" className="font-medium text-brand hover:underline">
                Create an account
              </Link>
            </p>
          </motion.div>
        </div>
        <footer className="text-center text-xs text-subtle">© {new Date().getFullYear()} EduAssess Global · Distributed Online Examination &amp; Automated Evaluation Engine</footer>
      </section>
    </div>
  );
}
