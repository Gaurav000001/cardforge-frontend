import { useEffect, useState } from "react";

import { AddressFields } from "@/components/address-fields";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/page-header";
import { apiErrorMessage } from "@/lib/api";
import { buildFormData, compactAddress } from "@/lib/forms";
import { AuthenticatedImage } from "@/lib/images";
import {
  useCreateOrganization,
  useOrganizationTypes,
  useUpdateOrganization,
} from "@/lib/queries";
import type { AddressInput, Organization } from "@/types/api";

interface OrganizationFormState {
  name: string;
  organizationTypeId: string;
  code: string;
  email: string;
  phone: string;
  address: AddressInput;
}

function initialState(organization: Organization | null): OrganizationFormState {
  return {
    name: organization?.name ?? "",
    organizationTypeId: organization
      ? String(organization.organizationType.id)
      : "",
    code: organization?.code ?? "",
    email: organization?.email ?? "",
    phone: organization?.phone ?? "",
    address: {
      addressLine1: organization?.address?.addressLine1 ?? "",
      locality: organization?.address?.locality ?? "",
      city: organization?.address?.city ?? "",
      postalCode: organization?.address?.postalCode ?? "",
      countryId: organization?.address?.country?.id,
      stateId: organization?.address?.state?.id,
    },
  };
}

export function OrganizationFormModal({
  open,
  onClose,
  organization,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  organization?: Organization | null;
  onCreated?: (organization: Organization) => void;
}) {
  const types = useOrganizationTypes();
  const createOrganization = useCreateOrganization();
  const updateOrganization = useUpdateOrganization();

  const [form, setForm] = useState<OrganizationFormState>(
    initialState(organization ?? null),
  );
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(initialState(organization ?? null));
    setLogoFile(null);
    setLogoPreview(null);
    setError(null);
  }, [open, organization]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }

    const url = URL.createObjectURL(logoFile);

    setLogoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const update = (patch: Partial<OrganizationFormState>) =>
    setForm((current) => ({ ...current, ...patch }));

  const onSubmit = async () => {
    setError(null);

    if (!form.name.trim()) {
      setError("Enter the organization name.");
      return;
    }

    if (!form.organizationTypeId) {
      setError("Select an organization type.");
      return;
    }

    const body = buildFormData(
      {
        name: form.name.trim(),
        organizationTypeId: Number(form.organizationTypeId),
        code: form.code.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        address: compactAddress(form.address),
      },
      { field: "logo", file: logoFile },
    );

    try {
      if (organization) {
        await updateOrganization.mutateAsync({ id: organization.id, form: body });
      } else {
        const created = await createOrganization.mutateAsync(body);

        onCreated?.(created);
      }

      onClose();
    } catch (submitError) {
      setError(
        apiErrorMessage(submitError, "Unable to save the organization."),
      );
    }
  };

  const busy = createOrganization.isPending || updateOrganization.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={organization ? "Edit organization" : "New organization"}
      description="Organizations are the schools, companies and clubs you issue cards for."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            {organization ? "Save changes" : "Create organization"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required className="sm:col-span-2">
            <Input
              value={form.name}
              onChange={(event) => update({ name: event.target.value })}
              placeholder="Riverside School"
            />
          </Field>

          <Field label="Organization type" required>
            <Select
              value={form.organizationTypeId}
              onChange={(event) =>
                update({ organizationTypeId: event.target.value })
              }
            >
              <option value="">Select a type</option>
              {types.data?.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Code" hint="Used as the card number prefix.">
            <Input
              value={form.code}
              onChange={(event) => update({ code: event.target.value })}
              placeholder="RVS"
            />
          </Field>

          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(event) => update({ email: event.target.value })}
            />
          </Field>

          <Field label="Phone">
            <Input
              value={form.phone}
              onChange={(event) => update({ phone: event.target.value })}
            />
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Logo</p>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="h-full w-full object-contain"
                />
              ) : organization?.attachment ? (
                <AuthenticatedImage
                  attachmentId={organization.attachment.id}
                  alt={organization.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">None</span>
              )}
            </div>
            <div className="flex-1">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
              />
              <p className="mt-1 text-xs text-slate-500">
                PNG, JPEG or WebP. Uploading a new logo replaces the old one.
              </p>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Address</p>
          <AddressFields
            value={form.address}
            onChange={(address) => update({ address })}
          />
        </div>
      </div>
    </Modal>
  );
}
