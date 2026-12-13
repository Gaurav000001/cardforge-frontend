import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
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
import { formatDate, formatDateOnly, personName } from "@/lib/format";
import { PersonAvatar } from "@/lib/images";
import { useDebouncedValue } from "@/lib/hooks";
import {
  useDeletePerson,
  usePeople,
} from "@/lib/queries";
import type { Person } from "@/types/api";
import { PersonFormModal } from "./PersonFormModal";

export function PeoplePage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  const people = usePeople({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: status || undefined,
    sortBy: "firstName",
    sortOrder: "asc",
  });
  const deletePerson = useDeletePerson();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (person: Person) => {
    setEditing(person);
    setFormOpen(true);
  };

  const onDelete = async (person: Person) => {
    const confirmed = await confirm({
      title: "Delete person?",
      description: `Delete ${personName(person)}? This cannot be undone. People with memberships cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deletePerson.mutateAsync(person.id);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the person."));
    }
  };

  const updateFilters = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="People"
        description="Individuals who can be issued cards."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New person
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
              placeholder="Search by name, email or phone…"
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
        />

        {people.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Person</TH>
                <TH>Contact</TH>
                <TH>Date of birth</TH>
                <TH>Status</TH>
                <TH>Added</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={6} />
            </TBody>
          </Table>
        ) : people.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(people.error)}
          </div>
        ) : people.data && people.data.data.length > 0 ? (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Person</TH>
                  <TH>Contact</TH>
                  <TH>Date of birth</TH>
                  <TH>Status</TH>
                  <TH>Added</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {people.data.data.map((person) => (
                  <TR key={person.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <PersonAvatar
                          name={personName(person)}
                          attachmentId={person.photoAttachment?.id}
                        />
                        <div className="min-w-0">
                          <Link
                            to={`/people/${person.id}`}
                            className="block truncate font-medium text-slate-900 hover:text-indigo-600"
                          >
                            {personName(person)}
                          </Link>
                          {person.displayName && (
                            <p className="truncate text-xs text-slate-500">
                              {person.firstName} {person.lastName}
                            </p>
                          )}
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <div className="space-y-0.5">
                        {person.email && <p>{person.email}</p>}
                        {person.phone && (
                          <p className="text-xs text-slate-500">
                            {person.phone}
                          </p>
                        )}
                        {!person.email && !person.phone && "—"}
                      </div>
                    </TD>
                    <TD>{formatDateOnly(person.dateOfBirth)}</TD>
                    <TD>
                      <StatusBadge status={person.status} />
                    </TD>
                    <TD>{formatDate(person.createdAt)}</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Link to={`/people/${person.id}`}>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(person)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onDelete(person)}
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
              total={people.data.meta.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No people yet"
            description="Add people so you can enroll them in memberships and issue cards."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                New person
              </Button>
            }
          />
        )}
      </Panel>

      <PersonFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        person={editing}
      />
    </div>
  );
}
