import { Link, useLocation, useRouteError } from "react-router-dom";
import { ArrowLeft, Compass, Lock, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { useAuth } from "@/context/AuthContext";
import { HOME } from "@/routes/guards";

function Frame({ icon, code, title, description, children }: { icon: React.ReactNode; code: string; title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="px-6 py-5">
        <Logo />
      </header>
      <main className="flex flex-1 items-center justify-center px-6 pb-24">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-xl border border-line bg-surface text-navy-900 shadow-card [&_svg]:size-5">{icon}</div>
          <div className="font-mono text-xs font-medium tracking-wider text-muted">{code}</div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
          <div className="mt-6 flex justify-center gap-2">{children}</div>
        </div>
      </main>
    </div>
  );
}

function HomeButton() {
  const { user } = useAuth();
  return (
    <Button asChild>
      <Link to={user ? HOME[user.role] : "/login"}>
        <ArrowLeft /> {user ? "Back to your workspace" : "Go to sign in"}
      </Link>
    </Button>
  );
}

export function NotFoundPage() {
  return (
    <Frame icon={<Compass />} code="404" title="Page not found" description="The page you're looking for doesn't exist or has moved.">
      <HomeButton />
    </Frame>
  );
}

export function ForbiddenPage() {
  const { state } = useLocation() as { state?: { attempted?: string } };
  return (
    <Frame icon={<Lock />} code="403" title="This area isn't available to your role" description={`Your account doesn't have access${state?.attempted ? ` to ${state.attempted}` : " to that page"}. Administrator and candidate workspaces are kept separate.`}>
      <HomeButton />
    </Frame>
  );
}

export function RouteErrorPage() {
  const error = useRouteError() as Error | undefined;
  return (
    <Frame icon={<TriangleAlert />} code="ERROR" title="Something went wrong" description={error?.message ?? "An unexpected error occurred while rendering this page."}>
      <Button variant="secondary" onClick={() => window.location.reload()}>Reload</Button>
      <HomeButton />
    </Frame>
  );
}
