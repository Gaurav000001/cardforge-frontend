import {
  ArrowLeft,
  ArrowUpRight,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useAuth } from "@/auth/auth-context";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Alert, PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Spinner } from "@/components/ui/spinner";
import {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
} from "@/components/ui/table";
import { apiErrorMessage } from "@/lib/api";
import { defaultFrontLayout } from "@/lib/card-layout";
import { formatDateTime } from "@/lib/format";
import {
  fetchTemplateVersion,
  useCreateTemplateVersion,
  useDeleteTemplate,
  useDeleteTemplateVersion,
  usePublishTemplateVersion,
  useTemplate,
} from "@/lib/queries";
import type { CardTemplate } from "@/types/api";
import { TemplateFormModal } from "./TemplatesPage";

export function TemplateDetailPage() {
  const params = useParams();
  const templateId = Number(params.id);
  const navigate = useNavigate();
  const { session } = useAuth();
  const manage = ["owner", "admin"].includes(session?.user.role ?? "");

  const template = useTemplate(Number.isFinite(templateId) ? templateId : undefined);
  const createVersion = useCreateTemplateVersion(templateId);
  const publishVersion = usePublishTemplateVersion(templateId);
  const deleteVersion = useDeleteTemplateVersion(templateId);
  const deleteTemplate = useDeleteTemplate();

  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creatingVersion, setCreatingVersion] = useState(false);
  const confirm = useConfirm();

  if (template.isLoading) {
    return (
      <div className="py-24 text-center text-sm text-slate-500">
        Loading template…
      </div>
    );
  }

  if (template.isError || !template.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Template not found" />
        <Panel>
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-slate-600">
              {apiErrorMessage(
                template.error,
                "This template could not be loaded.",
              )}
            </p>
            <Link
              to="/templates"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to templates
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  const data = template.data;

  const onCreateVersion = async () => {
    setError(null);
    setNotice(null);
    setCreatingVersion(true);

    try {
      const latest = data.versions[0];
      let frontLayout: unknown = defaultFrontLayout();
      let backLayout: unknown = undefined;

      if (latest) {
        const full = await fetchTemplateVersion(data.id, latest.id);

        frontLayout = full.frontLayout;
        backLayout = full.backLayout ?? undefined;
      }

      const created = await createVersion.mutateAsync({
        frontLayout,
        backLayout,
      });

      navigate(`/templates/${data.id}/versions/${created.id}`);
    } catch (createError) {
      setError(
        apiErrorMessage(createError, "Unable to create a new version."),
      );
    } finally {
      setCreatingVersion(false);
    }
  };

  const onPublish = async (versionId: number) => {
    const confirmed = await confirm({
      title: "Publish version?",
      description:
        "Publish this version? Published versions are immutable, and cards can then be issued from it.",
      confirmLabel: "Publish",
    });

    if (!confirmed) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      await publishVersion.mutateAsync(versionId);
      setNotice("Version published. Cards can now be issued from it.");
    } catch (publishError) {
      setError(apiErrorMessage(publishError, "Unable to publish the version."));
    }
  };

  const onDeleteVersion = async (versionId: number) => {
    const confirmed = await confirm({
      title: "Delete draft version?",
      description: "Delete this draft version? This cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      await deleteVersion.mutateAsync(versionId);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the version."));
    }
  };

  const onDeleteTemplate = async () => {
    const confirmed = await confirm({
      title: "Delete template?",
      description: `Delete the "${data.name}" template? Templates with issued cards cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteTemplate.mutateAsync(data.id);
      navigate("/templates", { replace: true });
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the template."));
    }
  };

  const published = data.versions.find((version) => version.status === "published");

  return (
    <div className="space-y-6">
      <Link
        to="/templates"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Card templates
      </Link>

      <PageHeader
        title={data.name}
        description={data.description ?? "No description."}
        actions={
          <>
            {manage && (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
            {manage && (
              <Button
                onClick={() => void onCreateVersion()}
                loading={creatingVersion}
              >
                <Plus className="h-4 w-4" />
                New version
              </Button>
            )}
            {manage && (
              <Button variant="danger" onClick={() => void onDeleteTemplate()}>
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            )}
          </>
        }
      />

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={data.status} />
        <Badge>{data.organization?.name ?? "All organizations"}</Badge>
        <Badge tone="info">
          {data.membershipType?.name ?? "All membership types"}
        </Badge>
        {published ? (
          <Badge tone="success">
            Published version v{published.versionNumber}
          </Badge>
        ) : (
          <Badge tone="warning">No published version yet</Badge>
        )}
      </div>

      <Panel>
        <PanelHeader
          title="Versions"
          description="Draft versions can be edited in the designer. Publishing freezes a version for card issuing."
        />

        {data.versions.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <Layers className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No versions yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create the first version, design the card, then publish it.
            </p>
            {manage && (
              <Button
                className="mt-4"
                onClick={() => void onCreateVersion()}
                loading={creatingVersion}
              >
                <Plus className="h-4 w-4" />
                Create version
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Version</TH>
                <TH>Size</TH>
                <TH>Status</TH>
                <TH>Published</TH>
                <TH>Created</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {data.versions.map((version) => (
                <TR key={version.id}>
                  <TD className="font-medium text-slate-900">
                    v{version.versionNumber}
                  </TD>
                  <TD>
                    {version.widthMm} × {version.heightMm} mm
                  </TD>
                  <TD>
                    <StatusBadge status={version.status} />
                  </TD>
                  <TD>{formatDateTime(version.publishedAt)}</TD>
                  <TD>{formatDateTime(version.createdAt)}</TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Link
                        to={`/templates/${data.id}/versions/${version.id}`}
                      >
                        <Button variant="ghost" size="sm">
                          {version.status === "draft" && manage
                            ? "Design"
                            : "View"}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      {manage && version.status === "draft" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onPublish(version.id)}
                          loading={publishVersion.isPending}
                        >
                          Publish
                        </Button>
                      )}
                      {manage && version.status === "draft" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onDeleteVersion(version.id)}
                          loading={deleteVersion.isPending}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      {creatingVersion && (
        <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
          <Spinner className="h-4 w-4 text-indigo-600" />
          Preparing a new version…
        </div>
      )}

      <TemplateFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        template={data as CardTemplate}
        onCreated={() => undefined}
      />
    </div>
  );
}
