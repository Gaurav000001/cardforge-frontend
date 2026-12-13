import { Building2, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "@/auth/auth-context";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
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
import { apiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { getAttachmentObjectUrl } from "@/lib/images";
import { useDebouncedValue } from "@/lib/hooks";
import {
  useDeleteOrganization,
  useOrganizations,
  useOrganizationTypes,
} from "@/lib/queries";
import type { Organization } from "@/types/api";
import { OrganizationFormModal } from "./OrganizationFormModal";

export function OrganizationsPage() {
  const { session } = useAuth();
  const canDelete = ["owner", "admin"].includes(session?.user.role ?? "");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const types = useOrganizationTypes();
  const deleteOrganization = useDeleteOrganization();

  const organizations = useOrganizations({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    organizationTypeId: typeId ? Number(typeId) : undefined,
    status: status || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (organization: Organization) => {
    setEditing(organization);
    setFormOpen(true);
  };

  const onDelete = async (organization: Organization) => {
    const confirmed = await confirm({
      title: "Delete organization?",
      description: `Delete ${organization.name}? This cannot be undone. Organizations with memberships or templates cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteOrganization.mutateAsync(organization.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the organization."));
    }
  };

  const updateFilters = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations"
        description="The schools, companies and clubs you issue cards for."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New organization
          </Button>
        }
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Panel>
        <TableToolbar
          search={
            <SearchInput
              value={search}
              onChange={(value) => updateFilters(() => setSearch(value))}
              placeholder="Search by name or code…"
            />
          }
          filters={
            <>
              <FilterSelect
                value={typeId}
                onChange={(value) => updateFilters(() => setTypeId(value))}
                ariaLabel="Filter by type"
                options={[
                  { value: "", label: "All types" },
                  ...(types.data?.map((type) => ({
                    value: String(type.id),
                    label: type.name,
                  })) ?? []),
                ]}
              />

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
            </>
          }
        />

        {organizations.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Organization</TH>
                <TH>Type</TH>
                <TH>Contact</TH>
                <TH>Status</TH>
                <TH>Created</TH>
                <TH />
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={6} />
            </TBody>
          </Table>
        ) : organizations.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(organizations.error)}
          </div>
        ) : organizations.data && organizations.data.data.length > 0 ? (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Organization</TH>
                  <TH>Type</TH>
                  <TH>Email / phone</TH>
                  <TH>Status</TH>
                  <TH>Created</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {organizations.data.data.map((organization) => (
                  <OrganizationRow
                    key={organization.id}
                    organization={organization}
                    canDelete={canDelete}
                    onEdit={() => openEdit(organization)}
                    onDelete={() => void onDelete(organization)}
                  />
                ))}
              </TBody>
            </Table>
            <Pagination
              page={page}
              limit={10}
              total={organizations.data.meta.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No organizations yet"
            description="Add the first organization to start managing memberships and cards."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                New organization
              </Button>
            }
          />
        )}
      </Panel>

      <OrganizationFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        organization={editing}
      />
    </div>
  );
}

function OrganizationRow({
  organization,
  canDelete,
  onEdit,
  onDelete,
}: {
  organization: Organization;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const attachmentId = organization.attachment?.id;

  useEffect(() => {
    let active = true;

    if (attachmentId) {
      void getAttachmentObjectUrl(attachmentId).then((url) => {
        if (active) {
          setLogoUrl(url);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [attachmentId]);

  return (
    <TR>
      <TD>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={organization.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <Building2 className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <Link
              to={`/organizations/${organization.id}`}
              className="block truncate font-medium text-slate-900 hover:text-indigo-600"
            >
              {organization.name}
            </Link>
            {organization.code && (
              <p className="text-xs text-slate-500">{organization.code}</p>
            )}
          </div>
        </div>
      </TD>
      <TD>{organization.organizationType.name}</TD>
      <TD>
        <div className="space-y-0.5">
          {organization.email && <p>{organization.email}</p>}
          {organization.phone && (
            <p className="text-xs text-slate-500">{organization.phone}</p>
          )}
          {!organization.email && !organization.phone && "—"}
        </div>
      </TD>
      <TD>
        <StatusBadge status={organization.status} />
      </TD>
      <TD>{formatDate(organization.createdAt)}</TD>
      <TD>
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit
          </Button>
          {canDelete && (
            <Button variant="ghost" size="sm" onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
      </TD>
    </TR>
  );
}
