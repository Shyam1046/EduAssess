import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useState } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { createQueryClient } from "@/lib/queryClient";
import { AppRouter } from "@/routes/AppRouter";

export default function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={250}>
          <AppRouter />
          <Toaster position="bottom-right" offset={24} mobileOffset={{ bottom: 84 }} richColors closeButton toastOptions={{ classNames: { toast: "font-sans text-sm" } }} />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
