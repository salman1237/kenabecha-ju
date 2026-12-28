"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export const veilClass =
  "fixed inset-0 z-50 animate-dim bg-veil transition-opacity duration-150 data-ending-style:opacity-0";

/** A sheet from the bottom edge on phones, where thumbs are. A box in the middle everywhere else. */
export const boxClass =
  "fixed inset-x-0 bottom-0 z-50 grid max-h-[92dvh] w-full animate-slideup content-start gap-4 overflow-y-auto overscroll-contain rounded-t-4xl bg-surface p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-ink shadow-float transition-[opacity,translate] duration-150 data-ending-style:translate-y-8 data-ending-style:opacity-0 md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[min(88dvh,820px)] md:max-w-[480px] md:-translate-1/2 md:animate-popin md:rounded-3xl md:p-[26px] md:data-ending-style:-translate-y-[46%]";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & { showCloseButton?: boolean }) {
  const { t } = useLanguage();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className={veilClass} />
      <DialogPrimitive.Popup data-slot="dialog-content" className={cn(boxClass, className)} {...props}>
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            aria-label={t.common.close}
            className="absolute top-3.5 right-3.5"
            render={<Button variant="ghost" size="icon" />}
          >
            <X aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid gap-2 pr-12", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("mt-1 grid gap-2.5 md:flex md:flex-row-reverse md:justify-end", className)} {...props} />
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title className={cn("t-h2", className)} {...props} />;
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return <DialogPrimitive.Description className={cn("text-ink2", className)} {...props} />;
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
