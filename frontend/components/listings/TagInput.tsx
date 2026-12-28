"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { chipClass } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/LanguageContext";
import { autocompleteTags } from "@/lib/api/tags";
import { cn } from "@/lib/utils";

/** Words that help people find something. Enter, a comma or the button adds one. */
export function TagInput({
  id,
  value,
  onChange,
  max = 10,
}: {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  max?: number;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const [found, setFound] = useState<string[]>([]);
  const typed = text.trim();

  useEffect(() => {
    if (!typed) return;
    let current = true;
    const timer = setTimeout(() => {
      autocompleteTags(typed)
        .then((tags) => current && setFound(tags.map((tag) => tag.name)))
        .catch(() => {});
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [typed]);

  const add = (tags: string) => {
    const next = [...value];
    for (const tag of tags.split(",").map((s) => s.trim())) if (tag && !next.includes(tag) && next.length < max) next.push(tag);
    onChange(next);
    setText("");
  };
  const suggestions = typed ? found.filter((name) => !value.includes(name) && name !== typed).slice(0, 6) : [];

  return (
    <div className="grid gap-2.5">
      <div className="flex gap-2">
        <Input
          id={id}
          value={text}
          maxLength={50}
          autoComplete="off"
          disabled={value.length >= max}
          onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            add(text);
          }}
          // A word that is typed but not confirmed is meant to count too.
          onBlur={() => typed && !suggestions.length && add(text)}
        />
        {typed && (
          <Button type="button" variant="outline" onClick={() => add(text)}>
            <Plus aria-hidden="true" />
            {t.listingForm.tagAdd}
          </Button>
        )}
      </div>
      {suggestions.length > 0 && (
        <div role="group" aria-label={t.listingForm.tagSuggestions} className="flex flex-wrap gap-2">
          {suggestions.map((name) => (
            <button key={name} type="button" className={chipClass} onClick={() => add(name)}>
              <Plus aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== tag))}
                aria-label={t.listingForm.tagRemove.replace("{tag}", tag)}
                className={cn(chipClass, "animate-popin bg-sunk shadow-none")}
              >
                {tag}
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
