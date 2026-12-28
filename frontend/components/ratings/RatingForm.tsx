"use client";

import { Star } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError, FormField } from "@/components/ui/FormField";
import { Panel } from "@/components/ui/panel";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { createRating } from "@/lib/api/ratings";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import type { Rating } from "@/types/api";

export function RatingForm({
  listingId,
  name,
  title,
  hint,
  className,
  onSuccess,
}: {
  listingId: string;
  /** Who is rated. */
  name: string;
  /** Instead of "Rate {name}". */
  title?: string;
  hint?: string;
  className?: string;
  onSuccess: (rating: Rating) => void;
}) {
  const { t, fmt } = useLanguage();
  const id = useId();
  const [stars, setStars] = useState(0);
  const [pointed, setPointed] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stars) return setError(t.ratings.pickStars);
    setBusy(true);
    setError(null);
    try {
      onSuccess(await createRating(listingId, stars, text.trim() || undefined));
    } catch (err) {
      setError(translateApiError(err, t));
      setBusy(false);
    }
  };

  return (
    <Panel className={cn("mt-4 md:p-[22px]", className)}>
      <form onSubmit={submit} className="grid gap-4">
        <fieldset onMouseLeave={() => setPointed(0)}>
          <legend className="t-h4">{title ?? t.ratings.title.replace("{name}", name)}</legend>
          {hint && <p className="text-ink2">{hint}</p>}
          <div className="mt-2 -ml-2 flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                onMouseEnter={() => setPointed(n)}
                className="grid size-11 cursor-pointer place-items-center rounded-md has-focus-visible:outline-3 has-focus-visible:outline-sky"
              >
                <input
                  type="radio"
                  name={id}
                  checked={stars === n}
                  onChange={() => setStars(n)}
                  aria-label={fmt.count(n, t.ratings.stars)}
                  className="sr-only"
                />
                <Star
                  className={cn(
                    "size-[30px] transition-transform duration-200 ease-snap",
                    (pointed || stars) >= n ? "scale-108 fill-star text-star" : "text-ctl",
                  )}
                  aria-hidden="true"
                />
              </label>
            ))}
          </div>
        </fieldset>
        <FormField label={t.ratings.review} htmlFor={`${id}-text`} optional>
          <Textarea id={`${id}-text`} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        </FormField>
        <FieldError>{error}</FieldError>
        <Button type="submit" loading={busy} className="justify-self-start">
          {t.ratings.submit}
        </Button>
      </form>
    </Panel>
  );
}
