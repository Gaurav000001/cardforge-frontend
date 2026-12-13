import { Building2, Check, LogOut, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/auth/auth-context";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert, PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Spinner } from "@/components/ui/spinner";
import { apiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useTenant, useUpdateTenant } from "@/lib/queries";

export function SettingsPage() {
  const { session, signOut } = useAuth();
  const tenant = useTenant();
  const updateTenant = useUpdateTenant();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (tenant.data?.name) {
      setName(tenant.data.name);
    }
  }, [tenant.data?.name]);

  const onSubmit = async () => {
    if (!name.trim()) {
      setError("Enter a workspace name.");
      return;
    }

    setError(null);
    setNotice(null);

    try {
      await updateTenant.mutateAsync({ name: name.trim() });
      setNotice("Workspace settings saved.");
    } catch (submitError) {
      setError(apiErrorMessage(submitError, "Unable to save the workspace."));
    }
  };

  const user = session?.user;
  const changed = Boolean(tenant.data && name.trim() !== tenant.data.name);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Workspace details and your account information."
      />

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHeader
            title="Workspace"
            description="The name shown in the sidebar and on invitations."
          />

          {tenant.isLoading ? (
            <div className="flex items-center justify-center py-14">
              <Spinner className="text-indigo-600" />
            </div>
          ) : (
            <div className="space-y-4 px-5 py-5">
              <Field
                label="Workspace name"
                required
                hint="This is your vendor or company name."
              >
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <Building2 className="h-4 w-4 text-slate-400" />
                <span>
                  Workspace ID{" "}
                  <span className="font-mono text-slate-800">
                    #{tenant.data?.id ?? "—"}
                  </span>
                </span>
                {tenant.data?.createdAt && (
                  <span className="text-slate-400">
                    Created {formatDate(tenant.data.createdAt)}
                  </span>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={() => void onSubmit()}
                  loading={updateTenant.isPending}
                  disabled={!changed}
                >
                  <Check className="h-4 w-4" />
                  Save changes
                </Button>
              </div>
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Your account" />
          <div className="space-y-4 px-5 py-5 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Name
              </p>
              <p className="mt-0.5 font-medium text-slate-900">
                {user?.firstName} {user?.lastName}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Email
              </p>
              <p className="mt-0.5 flex items-center gap-2 text-slate-700">
                <Mail className="h-4 w-4 text-slate-400" />
                {user?.email}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Role
              </p>
              <div className="mt-1">
                <RoleBadge role={user?.role ?? "operator"} />
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Member since
              </p>
              <p className="mt-0.5 text-slate-700">
                {formatDate(user?.createdAt)}
              </p>
            </div>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => void signOut()}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Roles and permissions"
          description="How access works in this workspace."
        />
        <div className="grid gap-4 px-5 py-5 sm:grid-cols-3">
          {[
            {
              role: "Owner",
              description:
                "Full access, including team roles, templates, settings and every record.",
            },
            {
              role: "Admin",
              description:
                "Manages the team, templates, organizations and settings. Cannot change the owner.",
            },
            {
              role: "Operator",
              description:
                "Works with organizations, people, memberships and issued cards.",
            },
          ].map((item) => (
            <div
              key={item.role}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
            >
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-indigo-500" />
                {item.role}
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
