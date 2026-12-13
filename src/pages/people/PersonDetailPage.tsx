import {
  ArrowLeft,
  CalendarDays,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { PageHeader, Alert } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
} from "@/components/ui/table";
import { apiErrorMessage } from "@/lib/api";
import {
  formatDate,
  formatDateOnly,
  formatDateTime,
  personName,
} from "@/lib/format";
import { PersonAvatar } from "@/lib/images";
import {
  useCards,
  useDeletePerson,
  useMemberships,
  usePerson,
} from "@/lib/queries";
import type { Person } from "@/types/api";
import { PersonFormModal } from "./PersonFormModal";

export function PersonDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const navigate = useNavigate();
  const person = usePerson(Number.isFinite(id) ? id : undefined);
  const memberships = useMemberships({
    personId: Number.isFinite(id) ? id : undefined,
    limit: 20,
  });
  const cards = useCards({ personId: id, limit: 10 });
  const deletePerson = useDeletePerson();

  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  if (person.isLoading) {
    return (
      <div className="py-24 text-center text-sm text-slate-500">
        Loading person…
      </div>
    );
  }

  if (person.isError || !person.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Person not found" />
        <Panel>
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-slate-600">
              {apiErrorMessage(person.error, "This person could not be loaded.")}
            </p>
            <Link
              to="/people"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to people
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  const data = person.data;

  const onDelete = async () => {
    const confirmed = await confirm({
      title: "Delete person?",
      description: `Delete ${personName(data)}? This cannot be undone. People with memberships cannot be deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);

    try {
      await deletePerson.mutateAsync(data.id);
      navigate("/people", { replace: true });
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Unable to delete the person."));
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/people"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        People
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <PersonAvatar
            name={personName(data)}
            attachmentId={data.photoAttachment?.id}
            className="h-16 w-16 text-lg"
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {personName(data)}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge status={data.status} />
              {data.email && (
                <span className="text-sm text-slate-500">{data.email}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
          <Button variant="danger" onClick={() => void onDelete()}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel>
          <PanelHeader title="Profile" />
          <div className="space-y-4 px-5 py-5">
            <InfoRow icon={<Mail className="h-4 w-4" />} label="Email">
              {data.email ?? "—"}
            </InfoRow>
            <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone">
              {data.phone ?? "—"}
            </InfoRow>
            <InfoRow
              icon={<CalendarDays className="h-4 w-4" />}
              label="Date of birth"
            >
              {formatDateOnly(data.dateOfBirth)}
            </InfoRow>
            <InfoRow
              icon={<CalendarDays className="h-4 w-4" />}
              label="Added on"
            >
              {formatDate(data.createdAt)}
            </InfoRow>
          </div>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="Address" />
          <div className="px-5 py-5">
            {data.address ? (
              <address className="flex gap-3 text-sm not-italic text-slate-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="space-y-0.5">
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
                </div>
              </address>
            ) : (
              <p className="text-sm text-slate-500">No address on file.</p>
            )}
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Memberships"
          description="Organizations this person belongs to."
          actions={
            <Link to={`/memberships?personId=${data.id}`}>
              <Button size="sm" variant="secondary">
                <Plus className="h-4 w-4" />
                New membership
              </Button>
            </Link>
          }
        />

        {memberships.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            Loading memberships…
          </p>
        ) : memberships.data && memberships.data.data.length > 0 ? (
          <Table>
            <THead>
              <TR>
                <TH>Organization</TH>
                <TH>Type</TH>
                <TH>External ID</TH>
                <TH>Valid until</TH>
                <TH>Cards</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {memberships.data.data.map((membership) => (
                <TR key={membership.id}>
                  <TD className="font-medium text-slate-900">
                    {membership.organization.name}
                  </TD>
                  <TD>{membership.membershipType.name}</TD>
                  <TD>{membership.externalIdentifier ?? "—"}</TD>
                  <TD>{formatDateOnly(membership.validUntil)}</TD>
                  <TD>{membership._count?.issuedCards ?? 0}</TD>
                  <TD>
                    <StatusBadge status={membership.status} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            This person has no memberships yet.
          </p>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Issued cards"
          description="Cards issued to this person."
          actions={
            <Link
              to={`/cards?personId=${data.id}`}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              View all
            </Link>
          }
        />

        {cards.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            Loading cards…
          </p>
        ) : cards.data && cards.data.data.length > 0 ? (
          <Table>
            <THead>
              <TR>
                <TH>Card number</TH>
                <TH>Organization</TH>
                <TH>Status</TH>
                <TH>Issued</TH>
              </TR>
            </THead>
            <TBody>
              {cards.data.data.map((card) => (
                <TR key={card.id}>
                  <TD className="font-medium text-slate-900">
                    {card.cardNumber}
                  </TD>
                  <TD>{card.membership.organization.name}</TD>
                  <TD>
                    <StatusBadge status={card.status} />
                  </TD>
                  <TD>{formatDateTime(card.issuedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No cards issued to this person yet.
          </p>
        )}
      </Panel>

      <PersonFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        person={data as Person}
      />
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
