"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";

/** One button for both ways. Which icon and label it shows is decided in CSS, so the server can draw it too. */
export function ThemeToggle({ labelled = false, ...props }: { labelled?: boolean } & React.ComponentProps<typeof Button>) {
  const { t } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const text = labelled ? "" : "sr-only";
  return (
    <Button
      variant="ghost"
      size={labelled ? "sm" : "icon"}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      {...props}
    >
      <Moon className="dark:hidden" aria-hidden="true" />
      <Sun className="hidden dark:block" aria-hidden="true" />
      <span className="dark:hidden">
        <span className={text}>{t.nav.toDark}</span>
      </span>
      <span className="hidden dark:inline">
        <span className={text}>{t.nav.toLight}</span>
      </span>
    </Button>
  );
}
