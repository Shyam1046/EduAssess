import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck, UserRound, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/Logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { env } from "@/config/env";
import type { Role } from "@/types/domain";
import { cn } from "@/utils/cn";
import { NAV, SEGMENT_LABELS, type NavItem } from "./navigation";

const COLLAPSE_KEY = "eduassess.sidebar.collapsed";

function SidebarNav({ items, collapsed, onNavigate }: { items: NavItem[]; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {items.map((item) => {
        const link = (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13.5px] font-medium transition-colors",
                isActive ? "bg-white/10 text-white" : "text-blue-100/70 hover:bg-white/5 hover:text-white",
                collapsed && "justify-center px-0",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="nav-active" className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-accent" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                <item.icon className="size-[18px] shrink-0" aria-hidden />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        );
        return collapsed ? (
          <Tooltip key={item.to} content={item.label} side="right">
            {link}
          </Tooltip>
        ) : (
          link
        );
      })}
    </nav>
  );
}

function SidebarFooter({ role, collapsed }: { role: Role; collapsed: boolean }) {
  if (collapsed) return null;
  let host = env.apiBaseUrl || window.location.origin;
  try {
    host = new URL(host, window.location.origin).host;
  } catch {
    /* keep raw */
  }
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-2xs text-blue-100/60">
      <div className="flex items-center gap-1.5 font-medium text-blue-100/80">
        <ShieldCheck className="size-3.5 text-accent" /> {role === "ADMIN" ? "Administrator workspace" : "Candidate workspace"}
      </div>
      <div className="mt-1 truncate font-mono">Gateway · {host}</div>
    </div>
  );
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments.map((seg, i) => {
    const to = "/" + segments.slice(0, i + 1).join("/");
    const isId = /^\d+$/.test(seg);
    const prev = segments[i - 1];
    const label = isId ? (prev === "exams" ? `EX-${seg.padStart(3, "0")}` : prev === "submissions" ? `SUB-${seg.padStart(4, "0")}` : `#${seg}`) : SEGMENT_LABELS[seg] ?? seg;
    return { to, label };
  });
  // Drop the portal root ("Admin"/"Student") — it isn't a page.
  const visible = crumbs.slice(1);
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-[13px] sm:flex">
      <span className="text-muted">{crumbs[0]?.label}</span>
      {visible.map((c, i) => (
        <span key={c.to} className="flex min-w-0 items-center gap-1">
          <ChevronRight className="size-3.5 shrink-0 text-subtle" aria-hidden />
          {i === visible.length - 1 ? (
            <span className="truncate font-medium text-ink" aria-current="page">{c.label}</span>
          ) : (
            <Link to={c.to} className="truncate text-muted hover:text-ink">{c.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}

function NotificationsButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold">Notifications</h4>
          <Badge tone="neutral">Not connected</Badge>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          EduAssess doesn't have a notification service yet, so nothing will appear here. Exam and result updates are shown on the relevant pages instead.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  if (!user) return null;
  const initials = user.username.slice(0, 2).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-lg p-1 pr-2 transition-colors hover:bg-hover" aria-label="Account menu">
          <span className="flex size-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">{initials}</span>
          <span className="hidden text-left leading-tight md:block">
            <span className="block text-[13px] font-medium text-ink">{user.username}</span>
            <span className="block text-2xs text-muted">{user.role === "ADMIN" ? "Administrator" : `Candidate · ${user.studentId ?? "—"}`}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel>
          <div className="font-medium text-ink">{user.username}</div>
          <div className="mt-0.5">{user.role === "ADMIN" ? "Administrator" : "Student"}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>
          <UserRound /> Session expires {new Date(user.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => logout("manual")}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ role }: { role: Role }) {
  const items = NAV[role];
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Desktop sidebar */}
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-navy-950 bg-navy-900 transition-[width] duration-200 lg:flex", collapsed ? "w-[68px]" : "w-60")}>
        <div className={cn("flex h-16 items-center", collapsed ? "justify-center" : "px-5")}>
          <Link to={items[0].to} aria-label="EduAssess home">
            <Logo inverted collapsed={collapsed} />
          </Link>
        </div>
        <div className={cn("flex-1 overflow-y-auto py-3", collapsed ? "px-2.5" : "px-3")}>
          {!collapsed && <div className="mb-2 px-2.5 text-2xs font-semibold uppercase tracking-wider text-blue-100/40">{role === "ADMIN" ? "Workspace" : "Candidate"}</div>}
          <SidebarNav items={items} collapsed={collapsed} />
        </div>
        <div className={cn("space-y-3 p-3", collapsed && "px-2.5")}>
          <SidebarFooter role={role} collapsed={collapsed} />
          <button
            onClick={() => setCollapsed((c) => !c)}
            className={cn("flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-[13px] text-blue-100/60 transition-colors hover:bg-white/5 hover:text-white", collapsed && "justify-center px-0")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-navy-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-navy-900 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              <div className="flex h-16 items-center justify-between px-5">
                <Logo inverted />
                <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-blue-100/70 hover:bg-white/10 hover:text-white" aria-label="Close navigation">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 px-3 py-3">
                <SidebarNav items={items} collapsed={false} onNavigate={() => setMobileOpen(false)} />
              </div>
              <div className="p-3">
                <SidebarFooter role={role} collapsed={false} />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu />
          </Button>
          <div className="lg:hidden">
            <Logo collapsed />
          </div>
          <Breadcrumbs />
          <div className="ml-auto flex items-center gap-1">
            <NotificationsButton />
            <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
            <ProfileMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: "easeOut" }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
