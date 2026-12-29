"use client";

import { ImagePlus, Send, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BroadcastTarget, type Target, type TargetKind } from "@/components/admin/BroadcastTarget";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { FieldError, FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { SmartImage } from "@/components/ui/SmartImage";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { useDebounce } from "@/hooks/useDebounce";
import { getBroadcastReach, sendBroadcast, testBroadcast, uploadBroadcastImage } from "@/lib/api/broadcasts";
import { translateApiError } from "@/lib/i18n/errors";
import type { BroadcastAudience, BroadcastReach } from "@/types/api";

/** What the server takes. */
const TITLE = 80;
const BODY = 300;
const MOST_A_DAY = 3;
const NOTHING = { title_en: "", title_bn: "", body_en: "", body_bn: "" };
type Words = typeof NOTHING;
const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text);

/** About what Android shows: the words, and the picture below them. */
function OnThePhone({ title, body, image }: { title: string; body: string; image: string | null }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-[26px] bg-sunk p-3.5">
      <div className="rounded-[20px] bg-surface p-4">
        <p className="flex items-center gap-2 text-sm text-ink2">
          <BrandMark className="size-5" />
          KenaBecha · {t.broadcasts.now}
        </p>
        <p className="mt-2 leading-snug font-semibold wrap-break-word">{title || t.broadcasts.sampleTitle}</p>
        <p className="mt-0.5 leading-snug wrap-break-word text-ink2">{body || t.broadcasts.sampleBody}</p>
        {image && (
          <div className="relative mt-3 aspect-2/1 overflow-hidden rounded-[13px]">
            <SmartImage src={image} alt="" sizes="360px" />
          </div>
        )}
      </div>
    </div>
  );
}

export function BroadcastForm({ left, onSent }: { left: number | null; onSent: () => void }) {
  const { t, fmt, locale } = useLanguage();
  const [words, setWords] = useState<Words>(NOTHING);
  const [image, setImage] = useState<string | null>(null);
  const [opens, setOpens] = useState<TargetKind | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [audience, setAudience] = useState<BroadcastAudience>("everybody");
  const [email, setEmail] = useState("");
  const [reach, setReach] = useState<{ of: string; is?: BroadcastReach; wrong?: string } | null>(null);
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<"test" | "picture" | null>(null);
  const field = useRef<HTMLInputElement>(null);
  /** The same message keeps its key, so that pressing again after a lost answer does not send it twice. */
  const last = useRef({ message: "", key: "" });

  const person = useDebounce(email.trim());
  const asked = audience === "person" ? person : audience;
  useEffect(() => {
    if (audience === "person" && !isEmail(person)) return;
    let current = true;
    getBroadcastReach(audience, audience === "person" ? person : undefined).then(
      (is) => current && setReach({ of: asked, is }),
      (err) => current && setReach({ of: asked, wrong: translateApiError(err, t) }),
    );
    return () => {
      current = false;
    };
  }, [audience, person, asked, t, left]);
  const now = reach?.of === asked && (audience !== "person" || person === email.trim()) ? reach : null;

  const missing = (key: keyof Words) => (tried && !words[key].trim() ? t.fieldErrors.required : undefined);
  const wordsDone = Object.values(words).every((text) => text.trim()) && (!opens || !!target);
  const who = { everybody: t.broadcasts.everybody, shop_owners: t.broadcasts.shopOwners, person: email.trim() };
  const usedUp = left === 0 && audience !== "person";

  const message = () => ({
    title_en: words.title_en.trim(),
    title_bn: words.title_bn.trim(),
    body_en: words.body_en.trim(),
    body_bn: words.body_bn.trim(),
    image_url: image,
    link: target && { kind: target.kind, id: target.id },
  });

  const run = async (kind: "test" | "picture", work: () => Promise<void>) => {
    setBusy(kind);
    try {
      await work();
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };

  const test = () => {
    setTried(true);
    if (!wordsDone) return;
    run("test", async () => {
      const { phones, delivered } = await testBroadcast(message());
      if (delivered) toast.success(t.broadcasts.tested);
      else toast.error(phones ? t.broadcasts.testFailed : t.broadcasts.testNoPhone);
    });
  };

  const send = async () => {
    const payload = { ...message(), audience, person_email: audience === "person" ? email.trim() : null };
    const text = JSON.stringify(payload);
    if (last.current.message !== text) last.current = { message: text, key: crypto.randomUUID() };
    await sendBroadcast({ ...payload, key: last.current.key });
    toast.success(t.broadcasts.sent);
    last.current = { message: "", key: "" };
    setWords(NOTHING);
    setImage(null);
    setOpens(null);
    setTarget(null);
    setTried(false);
    onSent();
  };

  const text = (key: keyof Words, label: string, most: number) => {
    const Field = most === TITLE ? Input : Textarea;
    return (
      <FormField
        label={label}
        htmlFor={key}
        error={missing(key)}
        aside={`${fmt.number(words[key].length)}/${fmt.number(most)}`}
      >
        <Field
          id={key}
          lang={key.endsWith("bn") ? "bn" : "en"}
          maxLength={most}
          value={words[key]}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            setWords((before) => ({ ...before, [key]: e.target.value }))
          }
        />
      </FormField>
    );
  };

  const pick = (kind: TargetKind | null) => {
    setOpens(kind);
    if (kind !== target?.kind) setTarget(null);
  };
  const shown = locale === "bn" ? [words.title_bn, words.body_bn] : [words.title_en, words.body_en];

  return (
    <Panel aria-labelledby="write">
      <h2 id="write" className="t-h2">
        {t.broadcasts.write}
      </h2>
      <div className="mt-5 grid items-start gap-x-10 gap-y-7 xl:grid-cols-[minmax(0,1fr)_360px]">
        <form
          noValidate
          className="grid min-w-0 gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (wordsDone && now?.is) setAsking(true);
          }}
        >
          <div className="grid gap-x-5 gap-y-[18px] md:grid-cols-2">
            {text("title_en", t.broadcasts.titleEn, TITLE)}
            {text("title_bn", t.broadcasts.titleBn, TITLE)}
            {text("body_en", t.broadcasts.bodyEn, BODY)}
            {text("body_bn", t.broadcasts.bodyBn, BODY)}
          </div>
          <p className="-mt-3 text-sm text-ink2">{t.broadcasts.languages}</p>

          <FieldGroup label={t.broadcasts.opens} error={tried && opens && !target ? t.broadcasts.chooseOne : undefined}>
            <div className="flex flex-wrap gap-2">
              <Chip pressed={!opens} onClick={() => pick(null)}>
                {t.broadcasts.opensNothing}
              </Chip>
              <Chip pressed={opens === "shop"} onClick={() => pick("shop")}>
                {t.broadcasts.opensShop}
              </Chip>
              <Chip pressed={opens === "listing"} onClick={() => pick("listing")}>
                {t.broadcasts.opensListing}
              </Chip>
            </div>
            {opens && (
              <div className="mt-3">
                <BroadcastTarget key={opens} kind={opens} value={target} onChange={setTarget} />
              </div>
            )}
          </FieldGroup>

          <FieldGroup label={t.broadcasts.picture} optional hint={t.broadcasts.pictureHint}>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={busy === "picture"}
                onClick={() => field.current?.click()}
              >
                {busy !== "picture" && <ImagePlus aria-hidden="true" />}
                {image ? t.broadcasts.changePicture : t.broadcasts.addPicture}
              </Button>
              {target?.image && target.image !== image && target.image.startsWith("/media/") && (
                <Button type="button" variant="outline" size="sm" onClick={() => setImage(target.image)}>
                  {t.broadcasts.usePhoto}
                </Button>
              )}
              {image && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setImage(null)}>
                  <X aria-hidden="true" />
                  {t.broadcasts.removePicture}
                </Button>
              )}
            </div>
            <input
              ref={field}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) run("picture", async () => setImage((await uploadBroadcastImage(file)).image_url));
              }}
            />
          </FieldGroup>

          <FieldGroup label={t.broadcasts.who}>
            <div className="flex flex-wrap gap-2">
              {(["everybody", "shop_owners", "person"] as const).map((key) => (
                <Chip key={key} pressed={audience === key} onClick={() => setAudience(key)}>
                  {key === "person" ? t.broadcasts.person : who[key]}
                </Chip>
              ))}
            </div>
            {audience === "person" && (
              <FormField
                label={t.broadcasts.personEmail}
                htmlFor="person-email"
                className="mt-4"
                error={tried && !isEmail(email.trim()) ? t.fieldErrors.email : now?.wrong}
              >
                <Input
                  id="person-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </FormField>
            )}
            <div className="mt-3 min-h-12" aria-live="polite">
              {now?.is && (
                <p className="font-medium">
                  {t.broadcasts.reach
                    .replace("{people}", fmt.count(now.is.people, t.broadcasts.people))
                    .replace("{phones}", fmt.count(now.is.phones, t.broadcasts.phones))}{" "}
                  {now.is.visitors > 0 && fmt.count(now.is.visitors, t.broadcasts.visitors)}
                </p>
              )}
              {audience !== "person" && <FieldError>{now?.wrong}</FieldError>}
              <p className="text-sm text-ink2">{t.broadcasts.reachHint}</p>
            </div>
          </FieldGroup>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={usedUp || busy === "picture"}>
              <Send aria-hidden="true" />
              {t.broadcasts.send}
            </Button>
            <Button type="button" variant="outline" loading={busy === "test"} disabled={busy === "picture"} onClick={test}>
              {busy !== "test" && <Smartphone aria-hidden="true" />}
              {t.broadcasts.test}
            </Button>
            {left !== null && audience !== "person" && (
              <p className="basis-full text-sm text-ink2">
                {usedUp ? fmt.count(MOST_A_DAY, t.broadcasts.noneLeft) : fmt.count(left, t.broadcasts.left)}
              </p>
            )}
          </div>
        </form>

        <div className="xl:sticky xl:top-9">
          <p className="mb-2.5 leading-[1.3] font-semibold">{t.broadcasts.preview}</p>
          <OnThePhone title={shown[0]} body={shown[1]} image={image} />
        </div>
      </div>

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        variant="default"
        title={t.broadcasts.sendQuestion.replace("{who}", who[audience])}
        body={t.broadcasts.sendBody
          .replace("{title}", shown[0])
          .replace("{people}", fmt.count(now?.is?.people ?? 0, t.broadcasts.people))
          .replace("{phones}", fmt.count(now?.is?.phones ?? 0, t.broadcasts.phones))}
        action={t.broadcasts.send}
        onConfirm={send}
      />
    </Panel>
  );
}
