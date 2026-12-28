"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { useLanguage } from "@/context/LanguageContext";
import { updateSiteInfo } from "@/lib/api/navigation";
import { translateApiError } from "@/lib/i18n/errors";
import type { SiteInfo } from "@/types/api";

/** Which versions of the phone app may go on. Asks first, because it can lock people out. */
export function PhoneApp({ info, onSaved }: { info: SiteInfo; onSaved: (info: SiteInfo) => void }) {
  const { t } = useLanguage();
  const [version, setVersion] = useState(info.app_min_version ?? "");
  const [link, setLink] = useState(info.app_update_url ?? "");
  const [wrong, setWrong] = useState<{ version?: string; link?: string }>({});
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const wanted = version.trim();

  const save = async () => {
    onSaved(await updateSiteInfo({ app_min_version: wanted || null, app_update_url: link.trim() || null }));
    toast.success(t.admin.appSaved);
  };

  const submit = async () => {
    const found = {
      version: !wanted || /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(wanted) ? undefined : t.fieldErrors.version,
      link: !link.trim() || /^https:\/\/\S+$/.test(link.trim()) ? undefined : t.fieldErrors.httpsLink,
    };
    setWrong(found);
    if (found.version || found.link) return;
    if (wanted && wanted !== info.app_min_version) return setAsking(true);
    setBusy(true);
    try {
      await save();
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="phone-app">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="grid items-start gap-5 md:grid-cols-2">
          <FormField label={t.admin.appVersion} htmlFor="app-version" optional error={wrong.version} hint={t.admin.appVersionHint}>
            <Input
              id="app-version"
              inputMode="decimal"
              autoComplete="off"
              placeholder="1.2.0"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </FormField>
          <FormField label={t.admin.appLink} htmlFor="app-link" optional error={wrong.link} hint={t.admin.appLinkHint}>
            <Input
              id="app-link"
              type="url"
              maxLength={300}
              placeholder="https://"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </FormField>
        </div>
        <Button type="submit" className="w-fit" loading={busy}>
          {t.common.save}
        </Button>
      </form>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.admin.appQuestion.replace("{version}", wanted)}
        body={t.admin.appQuestionBody.replace("{version}", wanted)}
        action={t.admin.appStop}
        onConfirm={save}
      />
    </Panel>
  );
}
