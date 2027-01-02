"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, Camera, Check, KeyRound, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { BlockedPeople } from "@/components/account/BlockedPeople";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { Button, ButtonLink } from "@/components/ui/button";
import { FieldError, FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Segmented } from "@/components/ui/segmented";
import { Status } from "@/components/ui/status";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { forgotPassword, updateProfile, updateWhatsAppNumber, uploadAvatar } from "@/lib/api/auth";
import { translateApiError } from "@/lib/i18n/errors";
import { PHONE_PATTERN } from "@/lib/validation/auth";

const BIO = 1000;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const schema = z.object({
  full_name: z.string().trim().min(2, "fullName").max(150, "tooLong"),
  bio: z.string().max(BIO, "tooLong"),
  whatsapp: z.string().trim().refine((v) => !v || PHONE_PATTERN.test(v), "phone"),
});

function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      className="grid gap-x-14 gap-y-4 border-t border-line py-7 first:border-t-0 first:pt-0 xl:grid-cols-[240px_minmax(0,560px)] xl:py-9"
    >
      <div>
        <h2 className="t-h3">{title}</h2>
        {hint && <p className="mt-1 text-ink2">{hint}</p>}
      </div>
      <div className="grid min-w-0 gap-5">{children}</div>
    </section>
  );
}

/** Something that cannot be changed here, in the shape of a field. */
function Fixed({ children, proof }: { children: React.ReactNode; proof?: string }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3.5 rounded-lg bg-sunk px-4 py-2">
      <span className="min-w-0 wrap-anywhere">{children}</span>
      {proof && (
        <Status tone="ok" icon={Check}>
          {proof}
        </Status>
      )}
    </div>
  );
}

export function Settings() {
  const { t, fmt, locale, setLocale } = useLanguage();
  const { user, setUser, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const say = useFieldError();
  const picker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [link, setLink] = useState<"" | "busy" | "sent">("");
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    values: { full_name: user?.full_name ?? "", bio: user?.bio ?? "", whatsapp: user?.whatsapp_number ?? "" },
    resetOptions: { keepDirtyValues: true },
  });
  const bio = useWatch({ control, name: "bio" });
  if (!user) return null;

  const save = async (values: z.infer<typeof schema>) => {
    try {
      let next = await updateProfile({ full_name: values.full_name, bio: values.bio.trim() || null });
      if (values.whatsapp !== (user.whatsapp_number ?? "")) next = await updateWhatsAppNumber(values.whatsapp || null);
      setUser(next);
      reset({ full_name: next.full_name, bio: next.bio ?? "", whatsapp: next.whatsapp_number ?? "" });
      toast.success(t.settings.saved);
    } catch (err) {
      toast.error(translateApiError(err, t));
    }
  };

  const changePhoto = async (file: File) => {
    const good = TYPES.includes(file.type) && file.size <= 5 * 1024 * 1024;
    setPhotoError(good ? null : t.listingForm.photoWrong.replace("{name}", file.name));
    if (!good) return;
    setUploading(true);
    try {
      setUser(await uploadAvatar(file));
      toast.success(t.shops.photoSaved);
    } catch (err) {
      setPhotoError(translateApiError(err, t));
    } finally {
      setUploading(false);
    }
  };

  const sendLink = async () => {
    setLink("busy");
    try {
      await forgotPassword(user.email);
      setLink("sent");
    } catch (err) {
      setLink("");
      toast.error(translateApiError(err, t));
    }
  };

  return (
    <form onSubmit={handleSubmit(save)} noValidate>
      <PageTitle>{t.nav.settings}</PageTitle>
      <div>
        <Part title={t.settings.photo} hint={t.settings.photoHint}>
          <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
            <UserAvatar
              key={user.avatar_url}
              name={user.full_name}
              avatarUrl={user.avatar_url}
              sizes="92px"
              className="size-[92px] text-[2rem]"
            />
            <div>
              <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => picker.current?.click()}>
                {!uploading && <Camera aria-hidden="true" />}
                {t.profile.changePhoto}
              </Button>
              <p className="mt-2 text-sm text-ink2">{t.shops.imageHint}</p>
            </div>
            <input
              ref={picker}
              type="file"
              accept={TYPES.join()}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) changePhoto(file);
              }}
            />
          </div>
          <FieldError>{photoError}</FieldError>
        </Part>

        <Part title={t.settings.public}>
          <FormField label={t.profile.name} htmlFor="full_name" error={say(errors.full_name)}>
            <Input id="full_name" autoComplete="name" maxLength={150} {...register("full_name")} />
          </FormField>
          <FormField
            label={t.settings.about}
            htmlFor="bio"
            optional
            error={say(errors.bio)}
            hint={fmt.count(BIO - bio.length, t.settings.lettersLeft)}
          >
            <Textarea id="bio" rows={3} maxLength={BIO} {...register("bio")} />
          </FormField>
        </Part>

        <Part title={t.settings.reach} hint={t.settings.reachHint}>
          <FieldGroup label={t.settings.call} hint={t.settings.callHint}>
            <Fixed proof={user.phone ? t.settings.verified : undefined}>{user.phone ?? t.profile.notSet}</Fixed>
          </FieldGroup>
          <FormField
            label={t.profile.whatsappNumber}
            htmlFor="whatsapp"
            optional
            error={say(errors.whatsapp)}
            hint={t.settings.whatsappHint}
          >
            <Input
              id="whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              {...register("whatsapp")}
            />
          </FormField>
        </Part>

        <Part title={t.settings.ju}>
          {(user.ju_verified || user.profile_complete) && (
            <div className="flex gap-4 rounded-[20px] bg-leaf-soft p-5">
              <BadgeCheck className="size-[30px] shrink-0 stroke-[1.7] text-leaf" aria-hidden="true" />
              <div className="min-w-0">
                <b className="t-h4">{user.ju_verified ? t.settings.youAreVerified : t.settings.detailsGiven}</b>
                <p className="wrap-break-word">
                  {[
                    user.department?.name,
                    user.batch && `${t.profile.batch} ${fmt.plainNumber(user.batch)}`,
                    user.session && `${t.profile.session} ${user.session}`,
                    user.hall?.name,
                    user.registration_no && `${t.profile.registrationNo} ${user.registration_no}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>
          )}
          {!user.profile_complete && (
            <div className="mt-3.5 grid justify-items-start gap-3.5 rounded-[20px] bg-surface p-5 first:mt-0">
              <p>{user.ju_verified ? t.profile.addPhone : t.profile.finishJu}</p>
              <ButtonLink size="sm" href="/complete-profile?next=/dashboard/settings">
                {user.ju_verified ? t.auth.phoneAction : t.auth.completeAction}
              </ButtonLink>
            </div>
          )}
        </Part>

        <Part title={t.settings.look}>
          <FieldGroup label={t.nav.language}>
            <Segmented
              label={t.nav.language}
              value={locale}
              onChange={setLocale}
              options={[
                { value: "en", label: "English" },
                { value: "bn", label: "বাংলা" },
              ]}
              className="justify-self-start"
            />
          </FieldGroup>
          <FieldGroup label={t.settings.colours}>
            <Segmented
              label={t.settings.colours}
              value={resolvedTheme === "dark" ? "dark" : "light"}
              onChange={setTheme}
              options={[
                { value: "light", label: t.settings.light, icon: Sun },
                { value: "dark", label: t.settings.dark, icon: Moon },
              ]}
              className="justify-self-start"
            />
          </FieldGroup>
        </Part>

        <Part title={t.settings.signIn} hint={user.auth_provider === "google" ? t.settings.google : undefined}>
          <Fixed proof={user.is_verified ? t.settings.verified : undefined}>{user.email}</Fixed>
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={link === "busy"}
              disabled={link === "sent"}
              onClick={sendLink}
            >
              {link !== "busy" && <KeyRound aria-hidden="true" />}
              {link === "sent" ? t.auth.verifyTitle : t.settings.passwordLink}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={logout}>
              <LogOut aria-hidden="true" />
              {t.nav.logout}
            </Button>
          </div>
        </Part>

        <Part title={t.block.list} hint={t.block.listHint}>
          <BlockedPeople />
        </Part>
        <Part title={t.settings.deleteAccount}>
          <DeleteAccount />
        </Part>
      </div>

      {isDirty && (
        <div className="sticky bottom-[calc(var(--bar,0px)+1rem)] z-20 flex max-w-[856px] animate-popin flex-wrap items-center justify-between gap-x-3.5 gap-y-1 rounded-[18px] bg-ink py-3 pr-3 pl-5 text-page shadow-float">
          <span role="status" className="font-[580]">
            {t.settings.unsaved}
          </span>
          <span className="flex gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-page hover:bg-page/15"
              disabled={isSubmitting}
              onClick={() => reset(undefined, { keepDirtyValues: false })}
            >
              {t.settings.discard}
            </Button>
            <Button type="submit" size="sm" loading={isSubmitting}>
              {t.common.save}
            </Button>
          </span>
        </div>
      )}
    </form>
  );
}
