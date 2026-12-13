import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "@/auth/auth-context";
import { StatusBadge } from "@/components/ui/badge";
import { Alert, PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { apiErrorMessage } from "@/lib/api";
import { validateLayout } from "@gaurav-ganguly/cardforge-card-renderer";
import type { CardLayoutV1 } from "@gaurav-ganguly/cardforge-card-renderer";
import { formatDateTime } from "@/lib/format";
import {
  usePublishTemplateVersion,
  useTemplate,
  useTemplateVersion,
  useUpdateTemplateVersion,
} from "@/lib/queries";
import { useState } from "react";
import { TemplateDesigner } from "./designer";

function parseLayout(value: unknown): CardLayoutV1 | null {
  try {
    return validateLayout(value);
  } catch {
    return null;
  }
}

export function TemplateVersionPage() {
  const params = useParams();
  const templateId = Number(params.id);
  const versionId = Number(params.versionId);
  const { session } = useAuth();
  const manage = ["owner", "admin"].includes(session?.user.role ?? "");

  const template = useTemplate(
    Number.isFinite(templateId) ? templateId : undefined,
  );
  const version = useTemplateVersion(
    Number.isFinite(templateId) ? templateId : undefined,
    Number.isFinite(versionId) ? versionId : undefined,
  );
  const updateVersion = useUpdateTemplateVersion(templateId);
  const publishVersion = usePublishTemplateVersion(templateId);

  const [notice, setNotice] = useState<string | null>(null);

  const backLink = (
    <Link
      to={`/templates/${templateId}`}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
    >
      <ArrowLeft className="h-4 w-4" />
      {template.data?.name ?? "Back to template"}
    </Link>
  );

  if (version.isLoading) {
    return (
      <div className="py-24 text-center text-sm text-slate-500">
        Loading design…
      </div>
    );
  }

  if (version.isError || !version.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Design not found" />
        <Panel>
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-slate-600">
              {apiErrorMessage(
                version.error,
                "This template version could not be loaded.",
              )}
            </p>
            <Link
              to={`/templates/${templateId}`}
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to template
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  const data = version.data;
  const front = parseLayout(data.frontLayout);
  const back = data.backLayout ? parseLayout(data.backLayout) : null;

  if (!front) {
    return (
      <div className="space-y-4">
        {backLink}
        <PageHeader title={`Version ${data.versionNumber}`} />
        <Alert>
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            This version stores a layout the designer cannot read. Create a new
            version and design it again.
          </span>
        </Alert>
      </div>
    );
  }

  const readOnly = data.status !== "draft" || !manage;

  const handleSave = async (
    nextFront: CardLayoutV1,
    nextBack: CardLayoutV1 | null,
  ) => {
    setNotice(null);

    try {
      await updateVersion.mutateAsync({
        versionId: data.id,
        layout: {
          frontLayout: nextFront,
          backLayout: nextBack ?? undefined,
        },
      });

      setNotice("Draft saved.");
    } catch (saveError) {
      throw new Error(
        apiErrorMessage(saveError, "Unable to save the draft."),
      );
    }
  };

  const handlePublish = async () => {
    setNotice(null);

    try {
      await publishVersion.mutateAsync(data.id);
      setNotice("Version published. It is now immutable.");
    } catch (publishError) {
      throw new Error(
        apiErrorMessage(publishError, "Unable to publish the version."),
      );
    }
  };

  return (
    <div className="space-y-5">
      {backLink}

      <PageHeader
        title={`${template.data?.name ?? "Card template"} · Version ${data.versionNumber}`}
        description={`Created ${formatDateTime(data.createdAt)}${
          data.publishedAt
            ? ` · published ${formatDateTime(data.publishedAt)}`
            : ""
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={data.status} />
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {data.widthMm} × {data.heightMm} mm
            </span>
          </div>
        }
      />

      {notice && <Alert tone="success">{notice}</Alert>}

      <TemplateDesigner
        key={data.id}
        initialFront={front}
        initialBack={back}
        readOnly={readOnly}
        saving={updateVersion.isPending}
        publishing={publishVersion.isPending}
        onSave={handleSave}
        onPublish={handlePublish}
      />
    </div>
  );
}
