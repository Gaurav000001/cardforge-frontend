import {
  ArrowLeft,
  Building2,
  IdCard,
  Layers,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { AddressFields } from "@/components/address-fields";
import { useAuth } from "@/auth/auth-context";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Alert } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { apiErrorMessage } from "@/lib/api";
import { compactAddress } from "@/lib/forms";
import { formatDate } from "@/lib/format";
import { AuthenticatedImage } from "@/lib/images";
import {
  useCreateContact,
  useCreateCustomField,
  useCustomFields,
  useDeleteContact,
  useDeleteCustomField,
  useDeleteOrganization,
  useMembershipTypes,
  useOrganization,
  useUpdateContact,
  useUpdateCustomField,
} from "@/lib/queries";
import type {
  AddressInput,
  ContactPerson,
  CustomFieldDefinition,
  Organization,
} from "@/types/api";
import { OrganizationFormModal } from "./OrganizationFormModal";

export function OrganizationDetailPage() {
  const params = useParams();
  const organizationId = Number(params.id);
  const navigate = useNavigate();
  const { session } = useAuth();
  const manage = ["owner", "admin"].includes(session?.user.role ?? "");

  const organization = useOrganization(
    Number.isFinite(organizationId) ? organizationId : undefined,
  );
  const membershipTypes = useMembershipTypes();
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const fields = useCustomFields(
    organizationId,
    selectedTypeId ? Number(selectedTypeId) : undefined,
    true,
  );

  const deleteOrganization = useDeleteOrganization();
  const [editOpen, setEditOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactPerson | null>(null);
  const [fieldOpen, setFieldOpen] = useState(false);
  const [editingField, setEditingField] = useState<CustomFieldDefinition | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    if (selectedTypeId || !membershipTypes.data?.length) {
      return;
    }

    setSelectedTypeId(String(membershipTypes.data[0].id));
  }, [membershipTypes.data, selectedTypeId]);
  if (organization.isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        Loading organization…
      </div>
    );
  }

  if (organization.isError || !organization.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Organization not found" />
        <Panel>
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-slate-600">
              {apiErrorMessage(organization.error, "This organization could not be loaded.")}
            </p>
            <Link
              to="/organizations"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to organizations
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  const data = organization.data;

  const onDelete = async () => {
    const confirmed = await confirm({
      title: "Delete organization?",
      description: `Delete ${data.name}? This cannot be undone. Organizations with memberships or templates cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteOrganization.mutateAsync(data.id);
      navigate("/organizations", { replace: true });
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the organization."));
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/organizations"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Organizations
      </Link>

      <PageHeader
        title={data.name}
        description={data.organizationType.name}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            {manage && (
              <Button variant="danger" onClick={() => void onDelete()}>
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            )}
          </>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryTile
          icon={<Users className="h-5 w-5" />}
          label="Memberships"
          value={data._count.memberships}
        />
        <SummaryTile
          icon={<Layers className="h-5 w-5" />}
          label="Card templates"
          value={data._count.cardTemplates}
        />
        <SummaryTile
          icon={<IdCard className="h-5 w-5" />}
          label="Custom fields"
          value={data._count.customFieldDefinitions}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader title="Details" />
          <div className="grid gap-6 px-5 py-5 sm:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {data.attachment ? (
                    <AuthenticatedImage
                      attachmentId={data.attachment.id}
                      alt={data.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Building2 className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {data.name}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge status={data.status} />
                    {data.code && <Badge>{data.code}</Badge>}
                  </div>
                </div>
              </div>

              <InfoRow icon={<Mail className="h-4 w-4" />} label="Email">
                {data.email ?? "—"}
              </InfoRow>
              <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone">
                {data.phone ?? "—"}
              </InfoRow>
              <InfoRow icon={<IdCard className="h-4 w-4" />} label="Created">
                {formatDate(data.createdAt)}
              </InfoRow>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-900">
                <MapPin className="h-4 w-4 text-slate-400" />
                Address
              </p>
              {data.address ? (
                <address className="space-y-0.5 text-sm not-italic text-slate-600">
                  {data.address.addressLine1 && (
                    <p>{data.address.addressLine1}</p>
                  )}
                  {data.address.locality && <p>{data.address.locality}</p>}
                  <p>
                    {[data.address.city, data.address.state?.name]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p>
                    {[data.address.postalCode, data.address.country?.name]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </address>
              ) : (
                <p className="text-sm text-slate-500">No address on file.</p>
              )}
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Contact people"
            description="Primary contacts for this organization."
            actions={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingContact(null);
                  setContactOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add
              </Button>
            }
          />
          {data.contactPersons.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {data.contactPersons.map((contact) => (
                <li key={contact.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        {contact.fullName}
                        {contact.isPrimary && (
                          <Badge tone="info">Primary</Badge>
                        )}
                      </p>
                      {contact.jobTitle && (
                        <p className="text-xs text-slate-500">
                          {contact.jobTitle}
                        </p>
                      )}
                      {contact.email && (
                        <p className="truncate text-xs text-slate-500">
                          {contact.email}
                        </p>
                      )}
                      {contact.phone && (
                        <p className="text-xs text-slate-500">{contact.phone}</p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingContact(contact);
                          setContactOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <ContactDeleteButton
                        organizationId={data.id}
                        contactId={contact.id}
                        name={contact.fullName}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No contact people yet.
            </p>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Custom fields"
          description="Extra membership data that can appear on cards."
          actions={
            manage ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={!selectedTypeId}
                onClick={() => {
                  setEditingField(null);
                  setFieldOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add field
              </Button>
            ) : undefined
          }
        />

        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <span>Membership type</span>
            <Select
              value={selectedTypeId}
              onChange={(event) => setSelectedTypeId(event.target.value)}
              className="sm:w-64"
              aria-label="Membership type"
            >
              {membershipTypes.data?.length ? (
                membershipTypes.data.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name} ({type.code})
                  </option>
                ))
              ) : (
                <option value="">No membership types yet</option>
              )}
            </Select>
          </div>
          {!membershipTypes.data?.length && (
            <p className="mt-2 text-xs text-slate-500">
              Create a membership type first, then add fields for it.
            </p>
          )}
        </div>

        {fields.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            Loading fields…
          </p>
        ) : fields.data && fields.data.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {fields.data.map((field) => (
              <li
                key={field.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
              >
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    {field.label}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-normal text-slate-500">
                      {field.fieldKey}
                    </span>
                    {!field.isActive && <Badge tone="danger">Inactive</Badge>}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {field.dataType}
                    {field.isRequired ? " · required" : ""}
                    {field.isSearchable ? " · searchable" : ""}
                    {field.options?.length
                      ? ` · ${field.options.join(", ")}`
                      : ""}
                  </p>
                </div>

                {manage && (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingField(field);
                        setFieldOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <FieldDeleteButton
                      organizationId={data.id}
                      field={field}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            {selectedTypeId
              ? "No custom fields for this membership type."
              : "Select a membership type to see its fields."}
          </p>
        )}
      </Panel>

      <OrganizationFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        organization={data as Organization}
      />

      <ContactModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        organizationId={data.id}
        contact={editingContact}
      />

      <CustomFieldModal
        open={fieldOpen}
        onClose={() => setFieldOpen(false)}
        organizationId={data.id}
        membershipTypeId={Number(selectedTypeId)}
        field={editingField}
      />
    </div>
  );
}

function SummaryTile({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        {icon}
      </div>
      <div>
        <p className="text-xl font-semibold text-slate-900">{value}</p>
        <p className="text-sm text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-sm text-slate-700">{children}</p>
      </div>
    </div>
  );
}

function ContactDeleteButton({
  organizationId,
  contactId,
  name,
}: {
  organizationId: number;
  contactId: number;
  name: string;
}) {
  const remove = useDeleteContact();
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const onClick = async () => {
    const confirmed = await confirm({
      title: "Delete contact?",
      description: `Delete contact ${name}?`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    try {
      await remove.mutateAsync({ organizationId, contactId });
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the contact."));
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void onClick()}
        loading={remove.isPending}
      >
        Delete
      </Button>
      {error && <span className="sr-only">{error}</span>}
    </>
  );
}

function ContactModal({
  open,
  onClose,
  organizationId,
  contact,
}: {
  open: boolean;
  onClose: () => void;
  organizationId: number;
  contact: ContactPerson | null;
}) {
  const createContact = useCreateContact();
  const updateContact = useUpdateContact();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    jobTitle: "",
    isPrimary: false,
    address: {} as AddressInput,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({
      fullName: contact?.fullName ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      jobTitle: contact?.jobTitle ?? "",
      isPrimary: contact?.isPrimary ?? false,
      address: {
        addressLine1: contact?.address?.addressLine1 ?? "",
        locality: contact?.address?.locality ?? "",
        city: contact?.address?.city ?? "",
        postalCode: contact?.address?.postalCode ?? "",
        countryId: contact?.address?.country?.id,
        stateId: contact?.address?.state?.id,
      },
    });
    setError(null);
  }, [open, contact]);

  const onSubmit = async () => {
    if (!form.fullName.trim()) {
      setError("Enter the contact name.");
      return;
    }

    const body = {
      fullName: form.fullName.trim(),
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      jobTitle: form.jobTitle.trim() || undefined,
      isPrimary: form.isPrimary,
      address: compactAddress(form.address),
    };

    setError(null);

    try {
      if (contact) {
        await updateContact.mutateAsync({
          organizationId,
          contactId: contact.id,
          body: {
            fullName: body.fullName,
            email: body.email,
            phone: body.phone,
            jobTitle: body.jobTitle,
            isPrimary: body.isPrimary,
          },
        });
      } else {
        await createContact.mutateAsync({ organizationId, body });
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the contact."));
    }
  };

  const busy = createContact.isPending || updateContact.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={contact ? "Edit contact" : "New contact"}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            Save contact
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required className="sm:col-span-2">
            <Input
              value={form.fullName}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  fullName: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
            />
          </Field>
          <Field label="Phone">
            <Input
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({ ...current, phone: event.target.value }))
              }
            />
          </Field>
          <Field label="Job title" className="sm:col-span-2">
            <Input
              value={form.jobTitle}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  jobTitle: event.target.value,
                }))
              }
            />
          </Field>
        </div>

        <Checkbox
          label="Primary contact"
          checked={form.isPrimary}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              isPrimary: event.target.checked,
            }))
          }
        />

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Address</p>
          <AddressFields
            value={form.address}
            onChange={(address) =>
              setForm((current) => ({ ...current, address }))
            }
          />
        </div>
      </div>
    </Modal>
  );
}

function FieldDeleteButton({
  organizationId,
  field,
}: {
  organizationId: number;
  field: CustomFieldDefinition;
}) {
  const remove = useDeleteCustomField(organizationId);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const onClick = async () => {
    const confirmed = await confirm({
      title: "Delete field?",
      description: `Delete the "${field.label}" field? Existing membership values for it will be ignored.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    try {
      await remove.mutateAsync(field.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the field."));
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void onClick()}
        loading={remove.isPending}
      >
        Delete
      </Button>
      {error && <span className="sr-only">{error}</span>}
    </>
  );
}

function CustomFieldModal({
  open,
  onClose,
  organizationId,
  membershipTypeId,
  field,
}: {
  open: boolean;
  onClose: () => void;
  organizationId: number;
  membershipTypeId: number;
  field: CustomFieldDefinition | null;
}) {
  const createField = useCreateCustomField(organizationId);
  const updateField = useUpdateCustomField(organizationId);
  const [form, setForm] = useState({
    fieldKey: "",
    label: "",
    dataType: "text" as CustomFieldInputType,
    options: "",
    isRequired: false,
    isSearchable: false,
    sortOrder: 0,
    isActive: true,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({
      fieldKey: field?.fieldKey ?? "",
      label: field?.label ?? "",
      dataType: field?.dataType ?? "text",
      options: field?.options?.join(", ") ?? "",
      isRequired: field?.isRequired ?? false,
      isSearchable: field?.isSearchable ?? false,
      sortOrder: field?.sortOrder ?? 0,
      isActive: field?.isActive ?? true,
    });
    setError(null);
  }, [open, field]);

  const options = form.options
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);

  const onSubmit = async () => {
    if (!form.label.trim()) {
      setError("Enter a label for the field.");
      return;
    }

    if (!field && !/^[a-z][a-zA-Z0-9_]*$/.test(form.fieldKey.trim())) {
      setError(
        "The field key must start with a letter and use only letters, digits and underscores.",
      );
      return;
    }

    if (form.dataType === "select" && options.length === 0) {
      setError("Add at least one option for a select field.");
      return;
    }

    setError(null);

    try {
      if (field) {
        await updateField.mutateAsync({
          id: field.id,
          body: {
            label: form.label.trim(),
            isRequired: form.isRequired,
            isSearchable: form.isSearchable,
            sortOrder: Number(form.sortOrder) || 0,
            isActive: form.isActive,
            ...(form.dataType === "select" ? { options } : {}),
          },
        });
      } else {
        await createField.mutateAsync({
          membershipTypeId,
          fieldKey: form.fieldKey.trim(),
          label: form.label.trim(),
          dataType: form.dataType,
          isRequired: form.isRequired,
          isSearchable: form.isSearchable,
          sortOrder: Number(form.sortOrder) || 0,
          ...(form.dataType === "select" ? { options } : {}),
        });
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the field."));
    }
  };

  const busy = createField.isPending || updateField.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={field ? "Edit custom field" : "New custom field"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            Save field
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Field key" required hint="Used in card bindings.">
            <Input
              value={form.fieldKey}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  fieldKey: event.target.value,
                }))
              }
              placeholder="department"
              disabled={Boolean(field)}
            />
          </Field>

          <Field label="Label" required>
            <Input
              value={form.label}
              onChange={(event) =>
                setForm((current) => ({ ...current, label: event.target.value }))
              }
              placeholder="Department"
            />
          </Field>

          <Field label="Data type">
            <Select
              value={form.dataType}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  dataType: event.target.value as CustomFieldInputType,
                }))
              }
              disabled={Boolean(field)}
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="date">Date</option>
              <option value="boolean">Yes / no</option>
              <option value="select">Select</option>
            </Select>
          </Field>

          <Field label="Sort order">
            <Input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  sortOrder: Number(event.target.value),
                }))
              }
            />
          </Field>

          {form.dataType === "select" && (
            <Field
              label="Options"
              required
              hint="Separate options with commas."
              className="sm:col-span-2"
            >
              <Input
                value={form.options}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    options: event.target.value,
                  }))
                }
                placeholder="Science, Arts, Commerce"
              />
            </Field>
          )}
        </div>

        <div className="flex flex-wrap gap-4">
          <Checkbox
            label="Required"
            checked={form.isRequired}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                isRequired: event.target.checked,
              }))
            }
          />
          <Checkbox
            label="Searchable"
            checked={form.isSearchable}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                isSearchable: event.target.checked,
              }))
            }
          />
          {field && (
            <Checkbox
              label="Active"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isActive: event.target.checked,
                }))
              }
            />
          )}
        </div>
      </div>
    </Modal>
  );
}

type CustomFieldInputType = "text" | "number" | "date" | "boolean" | "select";
