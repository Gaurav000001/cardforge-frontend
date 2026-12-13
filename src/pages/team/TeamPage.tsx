import { MailPlus, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/auth/auth-context";
import { Badge, RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Alert, EmptyState, PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableLoading,
} from "@/components/ui/table";
import { apiErrorMessage } from "@/lib/api";
import { formatDate, formatDateTime, personName } from "@/lib/format";
import { PersonAvatar } from "@/lib/images";
import {
  useCreateInvite,
  useInvites,
  useResendInvite,
  useRevokeInvite,
  useUpdateUserRole,
  useUpdateUserStatus,
  useUsers,
} from "@/lib/queries";
import type { User } from "@/types/api";

export function TeamPage() {
  const { session } = useAuth();
  const currentUser = session?.user;
  const users = useUsers();
  const invites = useInvites();
  const updateRole = useUpdateUserRole();
  const updateStatus = useUpdateUserStatus();
  const resendInvite = useResendInvite();
  const revokeInvite = useRevokeInvite();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const confirm = useConfirm();

  const onRoleChange = async (user: User, role: "admin" | "operator") => {
    setError(null);
    setNotice(null);

    try {
      await updateRole.mutateAsync({ id: user.id, role });
      setNotice(`${personName(user)} is now ${role}.`);
    } catch (roleError) {
      setError(apiErrorMessage(roleError, "Unable to change the role."));
    }
  };

  const onStatusToggle = async (user: User) => {
    const next = user.status === "active" ? "inactive" : "active";

    if (next === "inactive") {
      const confirmed = await confirm({
        title: "Deactivate team member?",
        description: `Deactivate ${personName(user)}? They will be signed out immediately and cannot sign in until reactivated.`,
        confirmLabel: "Deactivate",
        tone: "danger",
      });

      if (!confirmed) {
        return;
      }
    }

    setError(null);
    setNotice(null);

    try {
      await updateStatus.mutateAsync({ id: user.id, status: next });
      setNotice(
        `${personName(user)} was ${next === "active" ? "reactivated" : "deactivated"}.`,
      );
    } catch (statusError) {
      setError(apiErrorMessage(statusError, "Unable to update the account."));
    }
  };

  const onResend = async (id: number) => {
    setError(null);
    setNotice(null);

    try {
      await resendInvite.mutateAsync(id);
      setNotice("A new invitation email was sent.");
    } catch (resendError) {
      setError(apiErrorMessage(resendError, "Unable to resend the invitation."));
    }
  };

  const onRevoke = async (id: number) => {
    const confirmed = await confirm({
      title: "Revoke invitation?",
      description: "Revoke this invitation? The link will stop working.",
      confirmLabel: "Revoke",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setError(null);
    setNotice(null);

    try {
      await revokeInvite.mutateAsync(id);
      setNotice("Invitation revoked.");
    } catch (revokeError) {
      setError(apiErrorMessage(revokeError, "Unable to revoke the invitation."));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description="Manage who can sign in to this workspace and what they can do."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <MailPlus className="h-4 w-4" />
            Invite teammate
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <Panel>
        <PanelHeader
          title="Members"
          description="Owners have full access. Admins manage the workspace. Operators work with cards and memberships."
        />

        {users.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Member</TH>
                <TH>Role</TH>
                <TH>Status</TH>
                <TH>Joined</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={5} />
            </TBody>
          </Table>
        ) : users.isError ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            {apiErrorMessage(users.error)}
          </div>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Member</TH>
                <TH>Role</TH>
                <TH>Status</TH>
                <TH>Joined</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {(users.data ?? []).map((user) => {
                const isSelf = user.id === currentUser?.id;
                const isOwner = user.role === "owner";

                return (
                  <TR key={user.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <PersonAvatar
                          name={personName(user)}
                          className="h-9 w-9"
                        />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium text-slate-900">
                            {personName(user)}
                            {isSelf && <Badge tone="info">You</Badge>}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      {isOwner || isSelf ? (
                        <RoleBadge role={user.role} />
                      ) : (
                        <Select
                          value={user.role}
                          onChange={(event) =>
                            void onRoleChange(
                              user,
                              event.target.value as "admin" | "operator",
                            )
                          }
                          disabled={updateRole.isPending}
                          aria-label={`Role for ${personName(user)}`}
                          className="sm:w-32"
                        >
                          <option value="admin">Admin</option>
                          <option value="operator">Operator</option>
                        </Select>
                      )}
                    </TD>
                    <TD>
                      <StatusBadge status={user.status ?? "active"} />
                    </TD>
                    <TD>{formatDate(user.createdAt)}</TD>
                    <TD>
                      <div className="flex justify-end">
                        {!isOwner && !isSelf && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void onStatusToggle(user)}
                            loading={updateStatus.isPending}
                          >
                            {user.status === "active"
                              ? "Deactivate"
                              : "Reactivate"}
                          </Button>
                        )}
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Pending invitations"
          description="Invitations expire after 72 hours. Resending replaces the previous link."
        />

        {invites.isLoading ? (
          <Table>
            <THead>
              <TR>
                <TH>Invitee</TH>
                <TH>Role</TH>
                <TH>Expires</TH>
                <TH>Sent</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              <TableLoading colSpan={5} />
            </TBody>
          </Table>
        ) : invites.data && invites.data.length > 0 ? (
          <Table>
            <THead>
              <TR>
                <TH>Invitee</TH>
                <TH>Role</TH>
                <TH>Expires</TH>
                <TH>Sent</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {invites.data.map((invite) => (
                <TR key={invite.id}>
                  <TD>
                    <p className="font-medium text-slate-900">
                      {[invite.firstName, invite.lastName]
                        .filter(Boolean)
                        .join(" ") || invite.email}
                    </p>
                    <p className="text-xs text-slate-500">{invite.email}</p>
                  </TD>
                  <TD>
                    <RoleBadge role={invite.role} />
                  </TD>
                  <TD>{formatDateTime(invite.expiresAt)}</TD>
                  <TD>{formatDate(invite.createdAt)}</TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void onResend(invite.id)}
                        loading={resendInvite.isPending}
                      >
                        Resend
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void onRevoke(invite.id)}
                        loading={revokeInvite.isPending}
                      >
                        Revoke
                      </Button>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="No pending invitations"
            description="Invite a teammate to give them access to this workspace."
            action={
              <Button onClick={() => setInviteOpen(true)}>
                <MailPlus className="h-4 w-4" />
                Invite teammate
              </Button>
            }
          />
        )}
      </Panel>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSent={() => {
          setNotice("Invitation email sent.");
          setError(null);
        }}
      />

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
        <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p>
          Invitations are single-use and verified by email. A teammate sets
          their own password when they accept the link.
        </p>
      </div>
    </div>
  );
}

function InviteModal({
  open,
  onClose,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const createInvite = useCreateInvite();
  const [form, setForm] = useState({
    email: "",
    firstName: "",
    lastName: "",
    role: "operator" as "admin" | "operator",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({ email: "", firstName: "", lastName: "", role: "operator" });
    setError(null);
  }, [open]);

  const onSubmit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    setError(null);

    try {
      await createInvite.mutateAsync({
        email: form.email.trim(),
        firstName: form.firstName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
        role: form.role,
      });

      onSent();
      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to send the invitation."));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invite a teammate"
      description="They will receive an email with a one-time link to set their password."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={createInvite.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} loading={createInvite.isPending}>
            Send invitation
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <Field label="Email address" required>
          <Input
            type="email"
            value={form.email}
            onChange={(event) =>
              setForm((current) => ({ ...current, email: event.target.value }))
            }
            placeholder="teammate@company.com"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <Input
              value={form.firstName}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  firstName: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Last name">
            <Input
              value={form.lastName}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  lastName: event.target.value,
                }))
              }
            />
          </Field>
        </div>

        <Field label="Role">
          <Select
            value={form.role}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                role: event.target.value as "admin" | "operator",
              }))
            }
          >
            <option value="operator">
              Operator — works with people, memberships and cards
            </option>
            <option value="admin">
              Admin — also manages the team, templates and settings
            </option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}
