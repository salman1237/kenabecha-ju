import { useLanguage } from "@/context/LanguageContext";

/** Says what is wrong with a field in the reader's language. The forms' rules (lib/validation) only name the text. */
export function useFieldError() {
  const { t } = useLanguage();
  return (error: { message?: string } | undefined) =>
    error && (t.fieldErrors[error.message as keyof typeof t.fieldErrors] ?? error.message ?? t.fieldErrors.required);
}
