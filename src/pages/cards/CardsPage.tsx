import {
  CreditCard,
  Download,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  ShieldOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { StatusBadge } from "@/components/ui/badge";
import { CardThumbnail } from "@/components/cards/card-thumbnail";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert, EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Panel } from "@/components/ui/panel";
import { SearchInput } from "@/components/ui/search-input";
import { Spinner } from "@/components/ui/spinner";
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
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime, personName } from "@/lib/format";
import { useDebouncedValue, useStoredPreference } from "@/lib/hooks";
import { PersonAvatar } from "@/lib/images";
import {
  cardPdfRequest,
  cardSvgRequest,
  downloadResponse,
  printSheetRequest,
  useCards,
  useIssueCard,
  useMemberships,
  useOrganizations,
  useReplaceCard,
  useRevokeCard,
  useTemplate,
  useTemplates,
} from "@/lib/queries";
import type { IssuedCard, TemplateVersion } from "@/types/api";

export function CardsPage() {
  const [params, setParams] = useSearchParams();
  const personFilter = params.get("personId");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [printSide, setPrintSide] = useState<"front" | "back" | "both">("front");
  const [printing, setPrinting] = useState(false);
  const confirm = useConfirm();
  const [view, setView] = useStoredPreference<ViewMode>(
    "cardforge.cards.view",
    "grid",
  );
  const debouncedSearch = useDebouncedValue(search);

  const organizations = useOrganizations({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });

  const cards = useCards({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: status || undefined,
    organizationId: organizationId ? Number(organizationId) : undefined,
    personId: personFilter ? Number(personFilter) : undefined,
  });

  const revokeCard = useRevokeCard();
  const replaceCard = useReplaceCard();

  const [issueOpen, setIssueOpen] = useState(false);
  const [previewCard, setPreviewCard] = useState<IssuedCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rows = cards.data?.data ?? [];
  const allSelected = rows.length > 0 && rows.every((card) => selectedIds.includes(card.id));

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : rows.map((card) => card.id));
  };

  const onRevoke = async (card: IssuedCard) => {
    const confirmed = await confirm({
      title: "Revoke card?",
      description: `Revoke card ${card.cardNumber}? The card can no longer be used or reprinted.`,
      confirmLabel: "Revoke card",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      await revokeCard.mutateAsync(card.id);
      setNotice(`Card ${card.cardNumber} was revoked.`);
    } catch (revokeError) {
      setError(apiErrorMessage(revokeError, "Unable to revoke the card."));
    }
  };

  const onReplace = async (card: IssuedCard) => {
    const confirmed = await confirm({
      title: "Replace card?",
      description: `Replace card ${card.cardNumber}? A new card number will be issued with the current membership data, and the old card will be marked replaced.`,
      confirmLabel: "Replace card",
    });

    if (!confirmed) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      const replacement = await replaceCard.mutateAsync({ id: card.id });
      setNotice(`Issued replacement card ${replacement.cardNumber}.`);
    } catch (replaceError) {
      setError(apiErrorMessage(replaceError, "Unable to replace the card."));
    }
  };

  const onPrint = async () => {
    if (selectedIds.length === 0) {
      setError("Select at least one card to print.");
      return;
    }

    setError(null);
    setPrinting(true);

    try {
      await downloadResponse(
        printSheetRequest({ cardIds: selectedIds, side: printSide }),
        "cardforge-print-sheet.pdf",
      );
    } catch (printError) {
      setError(apiErrorMessage(printError, "Unable to build the print sheet."));
    } finally {
      setPrinting(false);
    }
  };

  const clearPersonFilter = () => {
    params.delete("personId");
    setParams(params, { replace: true });
  };

  const updateFilters = (callback: () => void) => {
    callback();
    setPage(1);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issued cards"
        description="Preview, download, print, revoke and replace cards issued from published templates."
        actions={
          <Button onClick={() => setIssueOpen(true)}>
            <Plus className="h-4 w-4" />
            Issue card
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {personFilter && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
          Showing cards for one person.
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
              placeholder="Search by card number or person…"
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
                value={status}
                onChange={(value) => updateFilters(() => setStatus(value))}
                ariaLabel="Filter by status"
                options={[
                  { value: "", label: "All statuses" },
                  { value: "active", label: "Active" },
                  { value: "revoked", label: "Revoked" },
                  { value: "replaced", label: "Replaced" },
                  { value: "expired", label: "Expired" },
                ]}
              />
            </>
          }
          actions={<ViewToggle value={view} onChange={setView} />}
        />

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <p className="text-sm text-slate-600">
              {selectedIds.length === 0
                ? "Select cards to build a print sheet."
                : `${selectedIds.length} card${selectedIds.length === 1 ? "" : "s"} selected`}
            </p>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Select
                value={printSide}
                onChange={(event) =>
                  setPrintSide(
                    event.target.value as "front" | "back" | "both",
                  )
                }
                aria-label="Print side"
              >
                <option value="front">Front only</option>
                <option value="back">Back only</option>
                <option value="both">Front and back</option>
              </Select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void onPrint()}
                loading={printing}
                disabled={selectedIds.length === 0}
              >
                <Printer className="h-4 w-4" />
                Print sheet
              </Button>
              {selectedIds.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedIds([])}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        )}

        {cards.isLoading ? (
          view === "grid" ? (
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <div className="aspect-[85.6/54] animate-pulse bg-slate-200" />
                  <div className="space-y-2 p-4">
                    <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH className="w-10" />
                  <TH>Card</TH>
                  <TH>Person</TH>
                  <TH>Organization</TH>
                  <TH>Status</TH>
                  <TH>Issued</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                <TableLoading colSpan={7} />
              </TBody>
            </Table>
          )
        ) : cards.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(cards.error)}
          </div>
        ) : rows.length > 0 ? (
          view === "grid" ? (
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((card) => (
                <CardGridCard
                  key={card.id}
                  card={card}
                  selected={selectedIds.includes(card.id)}
                  onToggleSelected={() => toggleSelected(card.id)}
                  onView={() => setPreviewCard(card)}
                  onReplace={() => void onReplace(card)}
                  onRevoke={() => void onRevoke(card)}
                />
              ))}
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH className="w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all cards on this page"
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </TH>
                  <TH>Card</TH>
                  <TH>Person</TH>
                  <TH>Organization</TH>
                  <TH>Status</TH>
                  <TH>Issued</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((card) => (
                  <TR key={card.id}>
                    <TD>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(card.id)}
                        onChange={() => toggleSelected(card.id)}
                        aria-label={`Select ${card.cardNumber}`}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </TD>
                    <TD>
                      <p className="font-medium text-slate-900">
                        {card.cardNumber}
                      </p>
                      <p className="text-xs text-slate-500">
                        {card.templateVersion.template.name} · v
                        {card.templateVersion.versionNumber}
                      </p>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar
                          name={personName(card.membership.person)}
                          className="h-8 w-8 text-[10px]"
                        />
                        <span className="font-medium text-slate-900">
                          {personName(card.membership.person)}
                        </span>
                      </div>
                    </TD>
                    <TD>{card.membership.organization.name}</TD>
                    <TD>
                      <StatusBadge status={card.status} />
                    </TD>
                    <TD>{formatDateTime(card.issuedAt)}</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPreviewCard(card)}
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onReplace(card)}
                          disabled={card.status === "revoked"}
                        >
                          <RefreshCw className="h-4 w-4" />
                          Replace
                        </Button>
                        {card.status === "active" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void onRevoke(card)}
                          >
                            <ShieldOff className="h-4 w-4" />
                            Revoke
                          </Button>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )
        ) : (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title="No cards issued yet"
            description="Issue a card from an active membership and a published template version."
            action={
              <Button onClick={() => setIssueOpen(true)}>
                <Plus className="h-4 w-4" />
                Issue card
              </Button>
            }
          />
        )}

        {cards.data && rows.length > 0 && (
          <Pagination
            page={page}
            limit={10}
            total={cards.data.meta.total}
            onPageChange={(next) => {
              setPage(next);
              setSelectedIds([]);
            }}
          />
        )}
      </Panel>

      <IssueCardModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onIssued={(card) => {
          setNotice(`Card ${card.cardNumber} issued.`);
          setError(null);
        }}
      />

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}

function CardGridCard({
  card,
  selected,
  onToggleSelected,
  onView,
  onReplace,
  onRevoke,
}: {
  card: IssuedCard;
  selected: boolean;
  onToggleSelected: () => void;
  onView: () => void;
  onReplace: () => void;
  onRevoke: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md",
        selected
          ? "border-indigo-400 ring-1 ring-indigo-400"
          : "border-slate-200",
      )}
    >
      <div className="relative bg-slate-100 p-3">
        <button
          type="button"
          onClick={onView}
          className="block w-full"
          aria-label={`Preview card ${card.cardNumber}`}
        >
          <CardThumbnail
            cardId={card.id}
            alt={`${card.cardNumber} preview`}
            className="aspect-[85.6/54] w-full bg-white shadow-sm ring-1 ring-slate-900/5 transition group-hover:shadow-md"
          />
        </button>

        <label className="absolute left-5 top-5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/90 shadow ring-1 ring-slate-200">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelected}
            aria-label={`Select ${card.cardNumber}`}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
        </label>

        <div className="absolute right-5 top-5">
          <StatusBadge status={card.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{card.cardNumber}</p>
          <p className="truncate text-xs text-slate-500">
            {card.templateVersion.template.name} · v
            {card.templateVersion.versionNumber}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <PersonAvatar
            name={personName(card.membership.person)}
            className="h-8 w-8 text-[10px]"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">
              {personName(card.membership.person)}
            </p>
            <p className="truncate text-xs text-slate-500">
              {card.membership.organization.name}
            </p>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">
            Issued {formatDate(card.issuedAt)}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" size="sm" onClick={onView}>
              <Eye className="h-4 w-4" />
              View
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onReplace}
              disabled={card.status === "revoked"}
            >
              <RefreshCw className="h-4 w-4" />
              Replace
            </Button>
            {card.status === "active" && (
              <Button variant="ghost" size="sm" onClick={onRevoke}>
                <ShieldOff className="h-4 w-4" />
                Revoke
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function IssueCardModal({
  open,
  onClose,
  onIssued,
}: {
  open: boolean;
  onClose: () => void;
  onIssued: (card: IssuedCard) => void;
}) {
  const issueCard = useIssueCard();
  const organizations = useOrganizations({
    page: 1,
    limit: 100,
    sortBy: "name",
    sortOrder: "asc",
  });
  const templates = useTemplates({ page: 1, limit: 100, status: "active" });

  const [membershipId, setMembershipId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [templateVersionId, setTemplateVersionId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const memberships = useMemberships({
    page: 1,
    limit: 100,
    status: "active",
    organizationId: organizationId ? Number(organizationId) : undefined,
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  const membership = memberships.data?.data.find(
    (item) => item.id === Number(membershipId),
  );

  const scopeOrganizationId =
    membership?.organizationId ?? (organizationId ? Number(organizationId) : null);

  const matchingTemplates = useMemo(
    () =>
      (templates.data?.data ?? []).filter((template) => {
        const organizationMatches =
          scopeOrganizationId === null ||
          template.organizationId === null ||
          template.organizationId === scopeOrganizationId;

        const typeMatches =
          template.membershipTypeId === null ||
          template.membershipTypeId === membership?.membershipTypeId;

        return organizationMatches && typeMatches;
      }),
    [templates.data, scopeOrganizationId, membership?.membershipTypeId],
  );

  const templateDetail = useTemplate(
    templateId ? Number(templateId) : undefined,
  );

  const publishedVersions: TemplateVersion[] = useMemo(
    () =>
      (templateDetail.data?.versions ?? []).filter(
        (version) => version.status === "published",
      ),
    [templateDetail.data],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    setMembershipId("");
    setTemplateId("");
    setTemplateVersionId("");
    setExpiresAt("");
    setOrganizationId("");
    setError(null);
  }, [open]);

  useEffect(() => {
    setMembershipId("");
  }, [organizationId]);

  useEffect(() => {
    if (matchingTemplates.length === 1 && !templateId) {
      setTemplateId(String(matchingTemplates[0].id));
    }
  }, [matchingTemplates, templateId]);

  useEffect(() => {
    if (
      publishedVersions.length > 0 &&
      !publishedVersions.some(
        (version) => version.id === Number(templateVersionId),
      )
    ) {
      setTemplateVersionId(String(publishedVersions[0].id));
    }
  }, [publishedVersions, templateVersionId]);

  const onSubmit = async () => {
    if (!membershipId) {
      setError("Select a membership to issue the card for.");
      return;
    }

    if (!templateVersionId) {
      setError("Select a published template version.");
      return;
    }

    setError(null);

    try {
      const card = await issueCard.mutateAsync({
        membershipId: Number(membershipId),
        templateVersionId: Number(templateVersionId),
        expiresAt: expiresAt || undefined,
      });

      onIssued(card);
      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to issue the card."));
    }
  };

  const templateOptions = matchingTemplates;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue a card"
      description="Cards capture a snapshot of the person, organization and membership at the moment they are issued."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={issueCard.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={issueCard.isPending}>
            Issue card
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization" hint="Narrows the membership list.">
            <Select
              value={organizationId}
              onChange={(event) => setOrganizationId(event.target.value)}
            >
              <option value="">All organizations</option>
              {organizations.data?.data.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Expires on" hint="Optional. Does not affect the membership.">
            <Input
              type="date"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
          </Field>
        </div>

        <Field label="Membership" required>
          <Select
            value={membershipId}
            onChange={(event) => {
              setMembershipId(event.target.value);
            }}
          >
            <option value="">
              {memberships.isLoading ? "Loading memberships…" : "Select a membership"}
            </option>
            {memberships.data?.data.map((item) => (
              <option key={item.id} value={item.id}>
                {personName(item.person)} · {item.organization.name} ·{" "}
                {item.membershipType.name}
              </option>
            ))}
          </Select>
        </Field>

        {membership && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <p>
              <span className="font-medium text-slate-900">
                {personName(membership.person)}
              </span>{" "}
              · {membership.organization.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {membership.membershipType.name}
              {membership.externalIdentifier
                ? ` · ${membership.externalIdentifier}`
                : ""}
              {membership.validUntil
                ? ` · valid until ${formatDate(membership.validUntil)}`
                : ""}
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Template"
            required
            hint={
              membership
                ? "Filtered to templates that match this membership."
                : "Select a membership first to narrow templates."
            }
          >
            <Select
              value={templateId}
              onChange={(event) => {
                setTemplateId(event.target.value);
                setTemplateVersionId("");
              }}
              disabled={!membership}
            >
              <option value="">Select a template</option>
              {templateOptions.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Published version" required>
            <Select
              value={templateVersionId}
              onChange={(event) => setTemplateVersionId(event.target.value)}
              disabled={!templateId || publishedVersions.length === 0}
            >
              <option value="">
                {templateDetail.isLoading
                  ? "Loading versions…"
                  : publishedVersions.length === 0
                    ? "No published versions"
                    : "Select a version"}
              </option>
              {publishedVersions.map((version) => (
                <option key={version.id} value={version.id}>
                  v{version.versionNumber} · published{" "}
                  {formatDate(version.publishedAt)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {membership && templateOptions.length === 0 && (
          <Alert tone="info">
            No active template matches this organization and membership type.
            Create a template for this scope, or make a general template active.
          </Alert>
        )}
      </div>
    </Modal>
  );
}

function CardPreviewModal({
  card,
  onClose,
}: {
  card: IssuedCard | null;
  onClose: () => void;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [backMissing, setBackMissing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cardId = card?.id;

  useEffect(() => {
    setSide("front");
    setFrontUrl(null);
    setBackUrl(null);
    setBackMissing(false);
    setError(null);
  }, [cardId]);

  useEffect(() => {
    if (!cardId) {
      return;
    }

    let active = true;
    let frontObjectUrl: string | null = null;
    let backObjectUrl: string | null = null;

    setLoading(true);

    const load = async () => {
      try {
        const front = await cardSvgRequest(cardId, "front");
        frontObjectUrl = URL.createObjectURL(front.data);

        if (active) {
          setFrontUrl(frontObjectUrl);
        }

        try {
          const back = await cardSvgRequest(cardId, "back");
          backObjectUrl = URL.createObjectURL(back.data);

          if (active) {
            setBackUrl(backObjectUrl);
          }
        } catch {
          if (active) {
            setBackMissing(true);
          }
        }
      } catch (loadError) {
        if (active) {
          setError(apiErrorMessage(loadError, "Unable to render this card."));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;

      if (frontObjectUrl) {
        URL.revokeObjectURL(frontObjectUrl);
      }

      if (backObjectUrl) {
        URL.revokeObjectURL(backObjectUrl);
      }
    };
  }, [cardId]);

  const onDownloadPdf = async (target: "front" | "back") => {
    if (!card) {
      return;
    }

    setError(null);
    setDownloading(true);

    try {
      await downloadResponse(
        cardPdfRequest(card.id, target),
        `${card.cardNumber}-${target}.pdf`,
      );
    } catch (downloadError) {
      setError(apiErrorMessage(downloadError, "Unable to download the PDF."));
    } finally {
      setDownloading(false);
    }
  };

  const url = side === "front" ? frontUrl : backUrl;

  return (
    <Modal
      open={Boolean(card)}
      onClose={onClose}
      title={card ? `Card ${card.cardNumber}` : "Card preview"}
      description={
        card
          ? `${personName(card.membership.person)} · ${card.membership.organization.name}`
          : undefined
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="secondary"
            onClick={() => void onDownloadPdf(side)}
            loading={downloading}
            disabled={!card || (side === "back" && !backUrl)}
          >
            <Download className="h-4 w-4" />
            PDF ({side})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(["front", "back"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setSide(value)}
                disabled={value === "back" && backMissing}
                className={
                  side === value
                    ? "rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-sm"
                    : "rounded-md px-3 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 disabled:text-slate-300"
                }
              >
                {value === "front" ? "Front" : backMissing ? "No back" : "Back"}
              </button>
            ))}
          </div>

          {card && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <StatusBadge status={card.status} />
              <span>Issued {formatDate(card.issuedAt)}</span>
            </div>
          )}
        </div>

        <div className="flex min-h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6">
          {loading ? (
            <Spinner className="text-indigo-600" />
          ) : url ? (
            <img
              src={url}
              alt={`Card ${side}`}
              className="w-full max-w-xl rounded-lg shadow-lg"
            />
          ) : (
            <p className="text-sm text-slate-500">
              {side === "back" && backMissing
                ? "This template has no back design."
                : "Preview unavailable."}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
