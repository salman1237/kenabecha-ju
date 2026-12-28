"use client";

import { CircleCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/api/client";
import { subscribeNewsletter } from "@/lib/api/public";

export function NewsletterForm() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState<string>();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError(t.newsletter.invalidEmail);
    setStatus("loading");
    setError(undefined);
    try {
      await subscribeNewsletter(email.trim());
      setStatus("done");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof ApiError && err.status === 422 ? t.newsletter.invalidEmail : t.newsletter.failed);
    }
  };

  return (
    <div aria-live="polite">
      {status === "done" ? (
        <p className="flex animate-popin items-center gap-2.5 text-lg font-semibold text-leaf">
          <CircleCheck className="size-6 shrink-0" aria-hidden="true" />
          {t.newsletter.done}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <FormField label={t.newsletter.emailLabel} htmlFor="newsletter-email" error={error}>
            <div className="flex items-start gap-2">
              <Input
                id="newsletter-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@juniv.edu"
              />
              <Button type="submit" variant="ink" loading={status === "loading"}>
                {t.newsletter.subscribe}
              </Button>
            </div>
          </FormField>
        </form>
      )}
    </div>
  );
}
