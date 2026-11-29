import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, ShieldCheck, Timer, Workflow } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/Field";
import { Logo } from "@/components/common/Logo";
import { InlineNotice } from "@/components/common/States";
import { registerSchema, type RegisterForm } from "@/schemas";
import { ApiError } from "@/services/api/errors";
import { HOME } from "@/routes/guards";

const FEATURES = [
  { icon: Timer, title: "Time-bound CBT experience", text: "Question palette, review flags and a drift-free countdown." },
  { icon: Workflow, title: "Automated evaluation pipeline", text: "Submissions flow straight to the evaluation service." },
  { icon: ShieldCheck, title: "Role-based access", text: "Separate administrator and candidate workspaces, secured with JWT." },
];

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: "", fullName: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await registerUser({
        username: values.username.trim(),
        password: values.password,
        fullName: values.fullName?.trim() || undefined,
        email: values.email?.trim() || undefined,
      });
      toast.success(`Welcome, ${user.username}!`);
      navigate(HOME[user.role], { replace: true });
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Registration failed. Please try again.");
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
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.15] tracking-tight xl:text-[40px]">Create your candidate account.</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-blue-100/75">
              Register as a student to access scheduled examinations, submit answers, and view your evaluation results immediately.
            </p>
          </div>
          <ul className="mt-auto grid gap-5 pt-12 xl:grid-cols-3">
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
            <h2 className="text-2xl font-semibold tracking-tight">Create a student account</h2>
            <p className="mt-1.5 text-sm text-muted">Register below to enter your candidate workspace right away.</p>

            {formError && (
              <InlineNotice tone="danger" className="mt-6">
                {formError}
              </InlineNotice>
            )}

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <Field id="username" label="Username" error={errors.username?.message}>
                <Input id="username" autoComplete="username" autoFocus placeholder="Choose a username (e.g. student4)" aria-invalid={!!errors.username} {...register("username")} className="h-10" />
              </Field>
              <Field id="fullName" label="Full name" error={errors.fullName?.message}>
                <Input id="fullName" autoComplete="name" placeholder="Optional (e.g. Aarav Sharma)" aria-invalid={!!errors.fullName} {...register("fullName")} className="h-10" />
              </Field>
              <Field id="email" label="Email" error={errors.email?.message}>
                <Input id="email" type="email" autoComplete="email" placeholder="Optional (e.g. student@example.com)" aria-invalid={!!errors.email} {...register("email")} className="h-10" />
              </Field>
              <Field id="password" label="Password" error={errors.password?.message}>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Choose a password"
                    aria-invalid={!!errors.password}
                    className="h-10 pr-10"
                    {...register("password")}
                  />
                  <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                {isSubmitting ? "Creating account…" : "Register & Sign in"}
                {!isSubmitting && <ArrowRight />}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-brand hover:underline">
                Sign in
              </Link>
            </p>
          </motion.div>
        </div>
        <footer className="text-center text-xs text-subtle">© {new Date().getFullYear()} EduAssess Global · Distributed Online Examination &amp; Automated Evaluation Engine</footer>
      </section>
    </div>
  );
}
