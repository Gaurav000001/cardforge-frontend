import { Layers, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { TemplateThumbnail } from "@/components/cards/card-thumbnail";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert, EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Panel } from "@/components/ui/panel";
import { SearchInput } from "@/components/ui/search-input";
import {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableLoading,
} from "@/components/ui/table";
import { FilterSelect, TableToolbar } from "@/components/ui/toolbar";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { apiErrorMessage } from "@/lib/api";
import { defaultFrontLayout } from "@/lib/card-layout";
import { formatDateTime } from "@/lib/format";
import { useDebouncedValue, useStoredPreference } from "@/lib/hooks";
import {
  createTemplateVersion,
  useCreateTemplate,
  useDeleteTemplate,
  useMembershipTypes,
  useOrganizations,
  useTemplates,
  useUpdateTemplate,
} from "@/lib/queries";
import type { CardTemplate } from "@/types/api";

export function TemplatesPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useStoredPreference<ViewMode>(
    "cardforge.templates.view",
    "grid",
  );
  const debouncedSearch = useDebouncedValue(search);
  const templates = useTemplates({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });
  const deleteTemplate = useDeleteTemplate();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CardTemplate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (template: CardTemplate) => {
    setEditing(template);
    setFormOpen(true);
  };

  const onDelete = async (template: CardTemplate) => {
    const confirmed = await confirm({
      title: "Delete template?",
      description: `Delete the "${template.name}" template? Templates with issued cards cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteTemplate.mutateAsync(template.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the template."));
    }
  };

  const updateFilters = (callback: () => void) => {
    callback();
    setPage(1);
  };

  const rows = templates.data?.data ?? [];

  const renderLoading = () =>
    view === "grid" ? (
      <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-xl border border-slate-200"
          >
            <div className="aspect-[85.6/54] animate-pulse bg-slate-200" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    ) : (
      <Table>
        <THead>
          <TR>
            <TH>Template</TH>
            <TH>Scope</TH>
            <TH>Versions</TH>
            <TH>Status</TH>
            <TH>Updated</TH>
            <TH className="text-right">Actions</TH>
          </TR>
        </THead>
        <TBody>
          <TableLoading colSpan={6} />
        </TBody>
      </Table>
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Card templates"
        description="Design front and back layouts, then publish a version to issue cards from."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New template
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}

      <Panel>
        <TableToolbar
          search={
            <SearchInput
              value={search}
              onChange={(value) => updateFilters(() => setSearch(value))}
              placeholder="Search templates…"
            />
          }
          filters={
            <FilterSelect
              value={status}
              onChange={(value) => updateFilters(() => setStatus(value))}
              ariaLabel="Filter by status"
              options={[
                { value: "", label: "All statuses" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          }
          actions={<ViewToggle value={view} onChange={setView} />}
        />

        {templates.isLoading ? (
          renderLoading()
        ) : templates.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(templates.error)}
          </div>
        ) : rows.length > 0 ? (
          <>
            {view === "grid" ? (
              <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
                {rows.map((template) => (
                  <TemplateGridCard
                    key={template.id}
                    template={template}
                    onEdit={() => openEdit(template)}
                    onDelete={() => void onDelete(template)}
                  />
                ))}
              </div>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Template</TH>
                    <TH>Scope</TH>
                    <TH>Versions</TH>
                    <TH>Status</TH>
                    <TH>Updated</TH>
                    <TH className="text-right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((template) => (
                    <TR key={template.id}>
                      <TD>
                        <Link
                          to={`/templates/${template.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {template.name}
                        </Link>
                        {template.description && (
                          <p className="max-w-sm truncate text-xs text-slate-500">
                            {template.description}
                          </p>
                        )}
                      </TD>
                      <TD>
                        <div className="flex flex-wrap gap-1">
                          <Badge>
                            {template.organization?.name ?? "All organizations"}
                          </Badge>
                          <Badge tone="info">
                            {template.membershipType?.name ?? "All types"}
                          </Badge>
                        </div>
                      </TD>
                      <TD>{template._count?.versions ?? 0}</TD>
                      <TD>
                        <StatusBadge status={template.status} />
                      </TD>
                      <TD>
                        {formatDateTime(template.updatedAt ?? template.createdAt)}
                      </TD>
                      <TD>
                        <div className="flex justify-end gap-1">
                          <Link to={`/templates/${template.id}`}>
                            <Button variant="ghost" size="sm">
                              Open
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(template)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void onDelete(template)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}

            <Pagination
              page={page}
              limit={10}
              total={templates.data?.meta.total ?? 0}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No card templates yet"
            description="Create a template, design the front and back, then publish it to start issuing cards."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                New template
              </Button>
            }
          />
        )}
      </Panel>

      <TemplateFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        template={editing}
        onCreated={async (template) => {
          try {
            const version = await createTemplateVersion(template.id, {
              frontLayout: defaultFrontLayout(),
            });

            navigate(`/templates/${template.id}/versions/${version.id}`);
          } catch {
            navigate(`/templates/${template.id}`);
          }
        }}
      />
    </div>
  );
}

function TemplateGridCard({
  template,
  onEdit,
  onDelete,
}: {
  template: CardTemplate;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <Link
        to={`/templates/${template.id}`}
        className="block bg-slate-100 p-3"
        aria-label={`Open ${template.name}`}
      >
        <TemplateThumbnail
          templateId={template.id}
          alt={`${template.name} preview`}
          className="aspect-[85.6/54] w-full bg-white shadow-sm ring-1 ring-slate-900/5 transition group-hover:shadow-md"
        />
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/templates/${template.id}`}
              className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
            >
              {template.name}
            </Link>
            {template.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                {template.description}
              </p>
            )}
          </div>
          <StatusBadge status={template.status} />
        </div>

        <div className="flex flex-wrap gap-1">
          <Badge>{template.organization?.name ?? "All organizations"}</Badge>
          <Badge tone="info">
            {template.membershipType?.name ?? "All types"}
          </Badge>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">
            {template._count?.versions ?? 0} version
            {(template._count?.versions ?? 0) === 1 ? "" : "s"} ·{" "}
            {formatDateTime(template.updatedAt ?? template.createdAt)}
          </p>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit}>
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete}>
              Delete
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TemplateFormModal({
  open,
  onClose,
  template,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  template: CardTemplate | null;
  onCreated: (template: CardTemplate) => Promise<void> | void;
}) {
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const organizations = useOrganizations({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const types = useMembershipTypes();

  const [form, setForm] = useState({
    name: "",
    description: "",
    organizationId: "",
    membershipTypeId: "",
    status: "active" as "active" | "inactive",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({
      name: template?.name ?? "",
      description: template?.description ?? "",
      organizationId: template?.organizationId?.toString() ?? "",
      membershipTypeId: template?.membershipTypeId?.toString() ?? "",
      status: template?.status ?? "active",
    });
    setError(null);
  }, [open, template]);

  const onSubmit = async () => {
    if (!form.name.trim()) {
      setError("Enter a template name.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      if (template) {
        await updateTemplate.mutateAsync({
          id: template.id,
          body: {
            name: form.name.trim(),
            description: form.description.trim() || null,
            status: form.status,
          },
        });
      } else {
        const created = await createTemplate.mutateAsync({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          organizationId: form.organizationId
            ? Number(form.organizationId)
            : undefined,
          membershipTypeId: form.membershipTypeId
            ? Number(form.membershipTypeId)
            : undefined,
        });

        await onCreated(created);
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the template."));
    } finally {
      setSubmitting(false);
    }
  };

  const busy =
    submitting || createTemplate.isPending || updateTemplate.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={template ? "Edit template" : "New card template"}
      description="Scope a template to one organization or membership type, or leave it available to all."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            {template ? "Save changes" : "Create and design"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <Field label="Name" required>
          <Input
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Staff ID card"
          />
        </Field>

        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            placeholder="What this template is used for."
          />
        </Field>

        {!template && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Organization" hint="Leave blank to apply to all.">
              <Select
                value={form.organizationId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    organizationId: event.target.value,
                  }))
                }
              >
                <option value="">All organizations</option>
                {organizations.data?.data.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Membership type" hint="Leave blank to apply to all.">
              <Select
                value={form.membershipTypeId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    membershipTypeId: event.target.value,
                  }))
                }
              >
                <option value="">All types</option>
                {types.data?.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        {template && (
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as "active" | "inactive",
                }))
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        )}
      </div>
    </Modal>
  );
}
