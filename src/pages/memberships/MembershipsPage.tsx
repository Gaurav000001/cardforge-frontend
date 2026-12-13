import { IdCard, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";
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
import { apiErrorMessage } from "@/lib/api";
import { formatDateOnly, personName } from "@/lib/format";
import { PersonAvatar } from "@/lib/images";
import { useDebouncedValue } from "@/lib/hooks";
import {
  useCreateMembership,
  useCustomFields,
  useDeleteMembership,
  useMemberships,
  useMembershipTypes,
  useOrganizations,
  usePeople,
  useUpdateMembership,
} from "@/lib/queries";
import type { CustomFieldDefinition, Membership } from "@/types/api";
import type { MembershipInput } from "@/lib/queries";

export function MembershipsPage() {
  const [params, setParams] = useSearchParams();
  const personFilter = params.get("personId");
  const organizationFilter = params.get("organizationId");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [organizationId, setOrganizationId] = useState(organizationFilter ?? "");
  const [membershipTypeId, setMembershipTypeId] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  const organizations = useOrganizations({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const types = useMembershipTypes();

  const memberships = useMemberships({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: status || undefined,
    organizationId: organizationId ? Number(organizationId) : undefined,
    membershipTypeId: membershipTypeId
      ? Number(membershipTypeId)
      : undefined,
    personId: personFilter ? Number(personFilter) : undefined,
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const deleteMembership = useDeleteMembership();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Membership | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const onDelete = async (membership: Membership) => {
    const confirmed = await confirm({
      title: "Delete membership?",
      description: `Delete the ${membership.membershipType.name} membership for ${personName(membership.person)} at ${membership.organization.name}? Memberships with issued cards cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteMembership.mutateAsync(membership.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the membership."));
    }
  };

  const clearPersonFilter = () => {
    params.delete("personId");
    setParams(params, { replace: true });
  };

  const updateFilters = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Memberships"
        description="Connect people to organizations and capture the data printed on their cards."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New membership
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}

      {personFilter && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
          Showing memberships for one person.
          <button
            type="button"
            onClick={clearPersonFilter}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200"
          >
            Clear filter
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <Panel>
        <TableToolbar
          search={
            <SearchInput
              value={search}
              onChange={(value) => updateFilters(() => setSearch(value))}
              placeholder="Search by person, organization or external ID…"
            />
          }
          filters={
            <>
              <FilterSelect
                value={organizationId}
                onChange={(value) => updateFilters(() => setOrganizationId(value))}
                ariaLabel="Filter by organization"
                options={[
                  { value: "", label: "All organizations" },
                  ...(organizations.data?.data.map((organization) => ({
                    value: String(organization.id),
                    label: organization.name,
                  })) ?? []),
                ]}
              />

              <FilterSelect
                value={membershipTypeId}
                onChange={(value) =>
                  updateFilters(() => setMembershipTypeId(value))
                }
                ariaLabel="Filter by membership type"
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

        {memberships.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Person</TH>
                <TH>Organization</TH>
                <TH>Type</TH>
                <TH>External ID</TH>
                <TH>Validity</TH>
                <TH>Cards</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={8} />
            </TBody>
          </Table>
        ) : memberships.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(memberships.error)}
          </div>
        ) : memberships.data && memberships.data.data.length > 0 ? (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Person</TH>
                  <TH>Organization</TH>
                  <TH>Type</TH>
                  <TH>External ID</TH>
                  <TH>Validity</TH>
                  <TH>Cards</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {memberships.data.data.map((membership) => (
                  <TR key={membership.id}>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar
                          name={personName(membership.person)}
                          attachmentId={membership.person.photoAttachment?.id}
                          className="h-8 w-8 text-[10px]"
                        />
                        <span className="font-medium text-slate-900">
                          {personName(membership.person)}
                        </span>
                      </div>
                    </TD>
                    <TD>{membership.organization.name}</TD>
                    <TD>{membership.membershipType.name}</TD>
                    <TD>{membership.externalIdentifier ?? "—"}</TD>
                    <TD>
                      {membership.validFrom || membership.validUntil
                        ? `${formatDateOnly(membership.validFrom)} – ${formatDateOnly(
                            membership.validUntil,
                          )}`
                        : "—"}
                    </TD>
                    <TD>{membership._count?.issuedCards ?? 0}</TD>
                    <TD>
                      <StatusBadge status={membership.status} />
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(membership);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onDelete(membership)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination
              page={page}
              limit={10}
              total={memberships.data.meta.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={<IdCard className="h-5 w-5" />}
            title="No memberships yet"
            description="Create a membership to connect a person to an organization before issuing cards."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New membership
              </Button>
            }
          />
        )}
      </Panel>

      <MembershipFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        membership={editing}
        defaults={{
          personId: personFilter ? Number(personFilter) : undefined,
          organizationId: organizationId ? Number(organizationId) : undefined,
        }}
      />
    </div>
  );
}

interface MembershipFormState {
  organizationId: string;
  personId: string;
  membershipTypeId: string;
  externalIdentifier: string;
  status: "active" | "inactive";
  validFrom: string;
  validUntil: string;
  customData: Record<string, string>;
}

function emptyForm(
  defaults: { personId?: number; organizationId?: number },
  membership: Membership | null,
): MembershipFormState {
  return {
    organizationId:
      membership?.organizationId?.toString() ??
      defaults.organizationId?.toString() ??
      "",
    personId:
      membership?.personId?.toString() ?? defaults.personId?.toString() ?? "",
    membershipTypeId: membership?.membershipTypeId?.toString() ?? "",
    externalIdentifier: membership?.externalIdentifier ?? "",
    status: membership?.status ?? "active",
    validFrom: membership?.validFrom?.slice(0, 10) ?? "",
    validUntil: membership?.validUntil?.slice(0, 10) ?? "",
    customData: {},
  };
}

function MembershipFormModal({
  open,
  onClose,
  membership,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  membership: Membership | null;
  defaults: { personId?: number; organizationId?: number };
}) {
  const createMembership = useCreateMembership();
  const updateMembership = useUpdateMembership();

  const organizations = useOrganizations({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const people = usePeople({
    page: 1,
    limit: 100,
    status: "active",
    sortBy: "firstName",
    sortOrder: "asc",
  });
  const types = useMembershipTypes();

  const [form, setForm] = useState<MembershipFormState>(() =>
    emptyForm(defaults, membership),
  );
  const [error, setError] = useState<string | null>(null);

  const fields = useCustomFields(
    form.organizationId ? Number(form.organizationId) : undefined,
    form.membershipTypeId ? Number(form.membershipTypeId) : undefined,
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    const initial = emptyForm(defaults, membership);
    const customData: Record<string, string> = {};

    if (membership) {
      for (const [key, value] of Object.entries(membership.customData ?? {})) {
        customData[key] =
          value === null || value === undefined ? "" : String(value);
      }
    }

    initial.customData = customData;
    setForm(initial);
    setError(null);
  }, [open, membership, defaults.personId, defaults.organizationId]);

  const update = (patch: Partial<MembershipFormState>) =>
    setForm((current) => ({ ...current, ...patch }));

  const setCustomValue = (key: string, value: string) =>
    setForm((current) => ({
      ...current,
      customData: { ...current.customData, [key]: value },
    }));

  const onSubmit = async () => {
    if (!membership) {
      if (!form.organizationId) {
        setError("Select an organization.");
        return;
      }
      if (!form.personId) {
        setError("Select a person.");
        return;
      }
      if (!form.membershipTypeId) {
        setError("Select a membership type.");
        return;
      }
    }

    if (
      form.validFrom &&
      form.validUntil &&
      form.validFrom > form.validUntil
    ) {
      setError("The end date must be on or after the start date.");
      return;
    }

    const definitions = fields.data ?? [];

    for (const definition of definitions) {
      if (
        definition.isRequired &&
        !form.customData[definition.fieldKey]?.trim()
      ) {
        setError(`"${definition.label}" is required.`);
        return;
      }
    }

    setError(null);

    const customData = buildCustomData(definitions, form.customData);

    try {
      if (membership) {
        const body: Partial<MembershipInput> = {
          externalIdentifier: form.externalIdentifier.trim() || undefined,
          status: form.status,
          validFrom: form.validFrom || undefined,
          validUntil: form.validUntil || undefined,
          customData,
        };

        await updateMembership.mutateAsync({ id: membership.id, body });
      } else {
        await createMembership.mutateAsync({
          organizationId: Number(form.organizationId),
          personId: Number(form.personId),
          membershipTypeId: Number(form.membershipTypeId),
          externalIdentifier: form.externalIdentifier.trim() || undefined,
          status: form.status,
          validFrom: form.validFrom || undefined,
          validUntil: form.validUntil || undefined,
          customData,
        });
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the membership."));
    }
  };

  const busy = createMembership.isPending || updateMembership.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={membership ? "Edit membership" : "New membership"}
      description="Memberships connect a person to an organization and hold the data used on cards."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            {membership ? "Save changes" : "Create membership"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization" required>
            <Select
              value={form.organizationId}
              onChange={(event) =>
                update({
                  organizationId: event.target.value,
                  customData: {},
                })
              }
              disabled={Boolean(membership)}
            >
              <option value="">Select an organization</option>
              {organizations.data?.data.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
              {membership &&
                organizations.data &&
                !organizations.data.data.some(
                  (organization) => organization.id === membership.organizationId,
                ) && (
                  <option value={membership.organizationId}>
                    {membership.organization.name}
                  </option>
                )}
            </Select>
          </Field>

          <Field label="Person" required>
            <Select
              value={form.personId}
              onChange={(event) => update({ personId: event.target.value })}
              disabled={Boolean(membership)}
            >
              <option value="">Select a person</option>
              {people.data?.data.map((person) => (
                <option key={person.id} value={person.id}>
                  {personName(person)}
                  {person.email ? ` · ${person.email}` : ""}
                </option>
              ))}
              {membership &&
                people.data &&
                !people.data.data.some(
                  (person) => person.id === membership.personId,
                ) && (
                  <option value={membership.personId}>
                    {personName(membership.person)}
                  </option>
                )}
            </Select>
          </Field>

          <Field label="Membership type" required>
            <Select
              value={form.membershipTypeId}
              onChange={(event) =>
                update({
                  membershipTypeId: event.target.value,
                  customData: {},
                })
              }
              disabled={Boolean(membership)}
            >
              <option value="">Select a type</option>
              {types.data?.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
              {membership &&
                types.data &&
                !types.data.some(
                  (type) => type.id === membership.membershipTypeId,
                ) && (
                  <option value={membership.membershipTypeId}>
                    {membership.membershipType.name}
                  </option>
                )}
            </Select>
          </Field>

          <Field label="External ID" hint="Student number, employee ID, etc.">
            <Input
              value={form.externalIdentifier}
              onChange={(event) =>
                update({ externalIdentifier: event.target.value })
              }
            />
          </Field>

          <Field label="Valid from">
            <Input
              type="date"
              value={form.validFrom}
              onChange={(event) => update({ validFrom: event.target.value })}
            />
          </Field>

          <Field label="Valid until">
            <Input
              type="date"
              value={form.validUntil}
              onChange={(event) => update({ validUntil: event.target.value })}
            />
          </Field>

          <Field label="Status">
            <Select
              value={form.status}
              onChange={(event) =>
                update({ status: event.target.value as "active" | "inactive" })
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>

        {form.organizationId && form.membershipTypeId ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-sm font-medium text-slate-800">Custom fields</p>

            {fields.isLoading ? (
              <p className="mt-2 text-sm text-slate-500">Loading fields…</p>
            ) : fields.data && fields.data.length > 0 ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {fields.data.map((definition) => (
                  <CustomFieldInput
                    key={definition.id}
                    definition={definition}
                    value={form.customData[definition.fieldKey] ?? ""}
                    onChange={(value) =>
                      setCustomValue(definition.fieldKey, value)
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                No custom fields for this organization and type. Add them from
                the organization page.
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-500">
            Select an organization and membership type to see custom fields.
          </p>
        )}
      </div>
    </Modal>
  );
}

function CustomFieldInput({
  definition,
  value,
  onChange,
}: {
  definition: CustomFieldDefinition;
  value: string;
  onChange: (value: string) => void;
}) {
  if (definition.dataType === "boolean") {
    return (
      <Field label={definition.label} required={definition.isRequired}>
        <Select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Not set</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </Select>
      </Field>
    );
  }

  if (definition.dataType === "select") {
    return (
      <Field label={definition.label} required={definition.isRequired}>
        <Select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Select an option</option>
          {definition.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </Field>
    );
  }

  return (
    <Field label={definition.label} required={definition.isRequired}>
      <Input
        type={
          definition.dataType === "number"
            ? "number"
            : definition.dataType === "date"
              ? "date"
              : "text"
        }
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function buildCustomData(
  definitions: CustomFieldDefinition[],
  values: Record<string, string>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const definition of definitions) {
    const raw = values[definition.fieldKey] ?? "";

    if (raw === "") {
      result[definition.fieldKey] = "";
      continue;
    }

    switch (definition.dataType) {
      case "number": {
        const parsed = Number(raw);

        result[definition.fieldKey] = Number.isFinite(parsed) ? parsed : "";
        break;
      }
      case "boolean":
        result[definition.fieldKey] = raw === "true";
        break;
      default:
        result[definition.fieldKey] = raw;
    }
  }

  return result;
}
