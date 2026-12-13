import { useEffect, useState } from "react";

import { AddressFields } from "@/components/address-fields";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/page-header";
import { apiErrorMessage } from "@/lib/api";
import { buildFormData, compactAddress } from "@/lib/forms";
import { AuthenticatedImage } from "@/lib/images";
import { useCreatePerson, useUpdatePerson } from "@/lib/queries";
import type { AddressInput, Person } from "@/types/api";

interface PersonFormState {
  firstName: string;
  middleName: string;
  lastName: string;
  displayName: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  status: "active" | "inactive";
  address: AddressInput;
}

function initialState(person: Person | null): PersonFormState {
  return {
    firstName: person?.firstName ?? "",
    middleName: person?.middleName ?? "",
    lastName: person?.lastName ?? "",
    displayName: person?.displayName ?? "",
    dateOfBirth: person?.dateOfBirth?.slice(0, 10) ?? "",
    email: person?.email ?? "",
    phone: person?.phone ?? "",
    status: person?.status ?? "active",
    address: {
      addressLine1: person?.address?.addressLine1 ?? "",
      locality: person?.address?.locality ?? "",
      city: person?.address?.city ?? "",
      postalCode: person?.address?.postalCode ?? "",
      countryId: person?.address?.country?.id,
      stateId: person?.address?.state?.id,
    },
  };
}

export function PersonFormModal({
  open,
  onClose,
  person,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  person?: Person | null;
  onCreated?: (person: Person) => void;
}) {
  const createPerson = useCreatePerson();
  const updatePerson = useUpdatePerson();
  const [form, setForm] = useState<PersonFormState>(initialState(person ?? null));
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(initialState(person ?? null));
    setPhotoFile(null);
    setPhotoPreview(null);
    setError(null);
  }, [open, person]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }

    const url = URL.createObjectURL(photoFile);

    setPhotoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const update = (patch: Partial<PersonFormState>) =>
    setForm((current) => ({ ...current, ...patch }));

  const onSubmit = async () => {
    if (!form.firstName.trim()) {
      setError("Enter the first name.");
      return;
    }

    setError(null);

    const body = buildFormData(
      {
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
        displayName: form.displayName.trim() || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        status: person ? form.status : undefined,
        address: compactAddress(form.address),
      },
      { field: "photo", file: photoFile },
    );

    try {
      if (person) {
        await updatePerson.mutateAsync({ id: person.id, form: body });
      } else {
        const created = await createPerson.mutateAsync(body);

        onCreated?.(created);
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the person."));
    }
  };

  const busy = createPerson.isPending || updatePerson.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={person ? "Edit person" : "New person"}
      description="People are the individuals who receive cards."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            {person ? "Save changes" : "Create person"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-400">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Photo preview"
                className="h-full w-full object-cover"
              />
            ) : person?.photoAttachment ? (
              <AuthenticatedImage
                attachmentId={person.photoAttachment.id}
                alt={`${person.firstName} ${person.lastName ?? ""}`}
                className="h-full w-full object-cover"
              />
            ) : (
              "No photo"
            )}
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-700">Photo</p>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
            />
            <p className="mt-1 text-xs text-slate-500">
              A clear face photo works best. Uploading a new photo replaces the
              old one.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" required>
            <Input
              value={form.firstName}
              onChange={(event) => update({ firstName: event.target.value })}
            />
          </Field>
          <Field label="Middle name">
            <Input
              value={form.middleName}
              onChange={(event) => update({ middleName: event.target.value })}
            />
          </Field>
          <Field label="Last name">
            <Input
              value={form.lastName}
              onChange={(event) => update({ lastName: event.target.value })}
            />
          </Field>
          <Field label="Display name" hint="Printed instead of the full name.">
            <Input
              value={form.displayName}
              onChange={(event) => update({ displayName: event.target.value })}
            />
          </Field>
          <Field label="Date of birth">
            <Input
              type="date"
              value={form.dateOfBirth}
              onChange={(event) => update({ dateOfBirth: event.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(event) =>
                update({ status: event.target.value as "active" | "inactive" })
              }
              disabled={!person}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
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
