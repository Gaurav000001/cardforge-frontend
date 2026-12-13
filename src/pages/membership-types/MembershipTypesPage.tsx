import { Plus, Tags } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/auth/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert, EmptyState, PageHeader } from "@/components/ui/page-header";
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
import { TableToolbar } from "@/components/ui/toolbar";
import { apiErrorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import {
  useCreateMembershipType,
  useDeleteMembershipType,
  useMembershipTypes,
  useUpdateMembershipType,
} from "@/lib/queries";
import type { MembershipType } from "@/types/api";

interface TypeFormState {
  code: string;
  name: string;
  description: string;
}

const emptyForm: TypeFormState = { code: "", name: "", description: "" };

export function MembershipTypesPage() {
  const { session } = useAuth();
  const manage = ["owner", "admin"].includes(session?.user.role ?? "");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const types = useMembershipTypes(debouncedSearch || undefined);
  const deleteType = useDeleteMembershipType();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const onDelete = async (type: MembershipType) => {
    const confirmed = await confirm({
      title: "Delete membership type?",
      description: `Delete the "${type.name}" membership type? Types used by memberships cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deleteType.mutateAsync(type.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the membership type."));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Membership types"
        description="Categories such as Student, Staff or Member. Custom fields are scoped to a type."
        actions={
          manage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New type
            </Button>
          ) : undefined
        }
      />

      {error && <Alert>{error}</Alert>}

      <Panel>
        <TableToolbar
          search={
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search membership types…"
            />
          }
        />

        {types.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Type</TH>
                <TH>Code</TH>
                <TH>Description</TH>
                <TH>Memberships</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={5} />
            </TBody>
          </Table>
        ) : types.data && types.data.length > 0 ? (
          <Table>
            <THead>
              <TR>
                <TH>Type</TH>
                <TH>Code</TH>
                <TH>Description</TH>
                <TH>Memberships</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {types.data.map((type) => (
                <TR key={type.id}>
                  <TD className="font-medium text-slate-900">{type.name}</TD>
                  <TD>
                    <Badge>{type.code}</Badge>
                  </TD>
                  <TD className="max-w-md">
                    <span className="line-clamp-2">
                      {type.description ?? "—"}
                    </span>
                  </TD>
                  <TD>{type._count?.memberships ?? 0}</TD>
                  <TD>
                    {manage && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(type);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onDelete(type)}
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState
            icon={<Tags className="h-5 w-5" />}
            title="No membership types yet"
            description="Create a type such as Student or Staff to organise memberships and custom fields."
            action={
              manage ? (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  New type
                </Button>
              ) : undefined
            }
          />
        )}
      </Panel>

      <TypeFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        type={editing}
      />
    </div>
  );
}

function TypeFormModal({
  open,
  onClose,
  type,
}: {
  open: boolean;
  onClose: () => void;
  type: MembershipType | null;
}) {
  const createType = useCreateMembershipType();
  const updateType = useUpdateMembershipType();
  const [form, setForm] = useState<TypeFormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({
      code: type?.code ?? "",
      name: type?.name ?? "",
      description: type?.description ?? "",
    });
    setError(null);
  }, [open, type]);

  const onSubmit = async () => {
    if (!/^[A-Z0-9_-]{2,40}$/.test(form.code.trim())) {
      setError(
        "The code must be 2–40 characters using uppercase letters, digits, hyphens or underscores.",
      );
      return;
    }

    if (!form.name.trim()) {
      setError("Enter a name.");
      return;
    }

    setError(null);

    const body = {
      code: form.code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || undefined,
    };

    try {
      if (type) {
        await updateType.mutateAsync({ id: type.id, body });
      } else {
        await createType.mutateAsync(body);
      }

      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the membership type."));
    }
  };

  const busy = createType.isPending || updateType.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={type ? "Edit membership type" : "New membership type"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={busy}>
            Save type
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Code"
            required
            hint="Uppercase letters, digits, - or _."
          >
            <Input
              value={form.code}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  code: event.target.value.toUpperCase(),
                }))
              }
              placeholder="STAFF"
            />
          </Field>
          <Field label="Name" required>
            <Input
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="Staff"
            />
          </Field>
        </div>

        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            placeholder="What this membership type is used for."
          />
        </Field>
      </div>
    </Modal>
  );
}
