"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";

/** Opens the phone's own share sheet, or copies the link where there is none. Shares this page, or the one at `path`. */
export function ShareButton({
  title,
  text,
  path,
  iconOnly = false,
  ...props
}: { title: string; text?: string; path?: string; iconOnly?: boolean } & Pick<
  React.ComponentProps<typeof Button>,
  "variant" | "size" | "className"
>) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const onShare = async () => {
    const url = path ? window.location.origin + path : window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        // The person closed the sheet. Any other failure falls through to copying.
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t.common.linkCopied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t.common.copyFailed);
    }
  };

  const label = copied ? t.common.copied : t.common.share;
  const Icon = copied ? Check : Share2;
  return (
    <Button
      variant={iconOnly ? "edge" : "outline"}
      size={iconOnly ? "icon" : "sm"}
      onClick={onShare}
      aria-label={iconOnly ? label : undefined}
      {...props}
    >
      <Icon aria-hidden="true" />
      {!iconOnly && label}
    </Button>
  );
}
