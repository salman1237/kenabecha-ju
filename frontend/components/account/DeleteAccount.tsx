"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { FormField } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { deleteAccount } from "@/lib/api/auth";

/** What happens stands before the button, and the password proves that it is not somebody at an open computer. */
export function DeleteAccount() {
  const { t } = useLanguage();
  const { user, setUser } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  if (!user) return null;

  return (
    <>
      <ul className="grid list-disc gap-1.5 pl-5">
        {Object.values(t.settings.deleteFacts).map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {user.has_password ? (
        <Button type="button" variant="destructive" size="sm" className="justify-self-start" onClick={() => setOpen(true)}>
          <Trash2 aria-hidden="true" />
          {t.settings.deleteAccount}
        </Button>
      ) : (
        <p className="rounded-lg bg-sunk px-4 py-3.5">{t.settings.deleteNeedsPassword}</p>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setPassword("");
        }}
        title={t.settings.deleteQuestion}
        body={t.settings.deleteBody}
        action={t.settings.deleteAccount}
        disabled={!password}
        fields={
          <FormField label={t.auth.password} htmlFor="delete-password">
            <PasswordInput
              id="delete-password"
              autoComplete="current-password"
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
        }
        onConfirm={async () => {
          await deleteAccount(password);
          router.replace("/");
          setUser(null);
          toast.success(t.settings.deleted);
        }}
      />
    </>
  );
}
