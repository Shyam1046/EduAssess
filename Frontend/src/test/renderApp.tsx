import { render } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { createQueryClient } from "@/lib/queryClient";
import { routes } from "@/routes/AppRouter";
import { tokenStorage } from "@/services/auth/tokenStorage";
import { makeToken } from "./server";

export function renderApp(path: string, opts: { as?: "ADMIN" | "STUDENT"; token?: string } = {}) {
  if (opts.token) tokenStorage.set(opts.token, false);
  else if (opts.as) tokenStorage.set(makeToken(opts.as === "ADMIN" ? "admin" : "student", opts.as), false);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = createQueryClient();
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}
