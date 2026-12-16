"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

/**
 * next-themes renders an inline script that sets the theme before paint. A 404 renders the
 * root again in the browser, where React warns about any executable <script> it creates;
 * that copy can never run anyway, so it is marked as data there. The server copy still runs.
 */
const THEME_SCRIPT_PROPS =
  typeof window === "undefined" ? undefined : { type: "text/plain" };

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={THEME_SCRIPT_PROPS}
    >
      {children}
      <Toaster richColors />
    </ThemeProvider>
  );
}
