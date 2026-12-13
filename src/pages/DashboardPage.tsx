import {
  ArrowRight,
  Building2,
  IdCard,
  Layers,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/auth/auth-context";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Spinner } from "@/components/ui/spinner";
import {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
} from "@/components/ui/table";
import { formatDateTime, personName } from "@/lib/format";
import {
  useCards,
  useMemberships,
  useOrganizations,
  usePeople,
  useTemplates,
} from "@/lib/queries";

export function DashboardPage() {
  const { session } = useAuth();

  const organizations = useOrganizations({ page: 1, limit: 1 });
  const people = usePeople({ page: 1, limit: 1 });
  const memberships = useMemberships({ page: 1, limit: 1 });
  const templates = useTemplates({ page: 1, limit: 1 });
  const cards = useCards({ page: 1, limit: 5 });

  const stats = [
    {
      label: "Organizations",
      value: organizations.data?.meta.total,
      icon: Building2,
      to: "/organizations",
    },
    {
      label: "People",
      value: people.data?.meta.total,
      icon: Users,
      to: "/people",
    },
    {
      label: "Memberships",
      value: memberships.data?.meta.total,
      icon: IdCard,
      to: "/memberships",
    },
    {
      label: "Card templates",
      value: templates.data?.meta.total,
      icon: Layers,
      to: "/templates",
    },
  ];

  const isNewWorkspace =
    organizations.isSuccess && organizations.data.meta.total === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${session?.user.firstName ?? "there"}`}
        description="A quick look at your workspace and recently issued cards."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Link
              key={stat.label}
              to={stat.to}
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-indigo-500" />
              </div>
              <p className="mt-4 text-2xl font-semibold text-slate-900">
                {stat.value === undefined ? (
                  <span className="inline-block h-7 w-10 animate-pulse rounded bg-slate-100" />
                ) : (
                  stat.value
                )}
              </p>
              <p className="text-sm text-slate-500">{stat.label}</p>
            </Link>
          );
        })}
      </div>

      {isNewWorkspace && (
        <Panel>
          <PanelHeader
            title="Get started"
            description="Follow these steps to issue your first card."
          />
          <ol className="grid gap-3 px-5 py-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              { to: "/organizations", label: "Add an organization" },
              { to: "/people", label: "Add people" },
              { to: "/memberships", label: "Create memberships" },
              { to: "/templates", label: "Design a card template" },
              { to: "/cards", label: "Issue cards" },
            ].map((step, index) => (
              <li key={step.to}>
                <Link
                  to={step.to}
                  className="flex h-full items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm transition hover:border-indigo-300 hover:bg-indigo-50/50"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                    {index + 1}
                  </span>
                  <span className="font-medium text-slate-700">
                    {step.label}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <Panel>
        <PanelHeader
          title="Recently issued cards"
          description="The latest cards issued across all organizations."
          actions={
            <Link
              to="/cards"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        {cards.isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner className="text-indigo-600" />
          </div>
        ) : cards.data && cards.data.data.length > 0 ? (
          <Table>
            <THead>
              <TR>
                <TH>Card number</TH>
                <TH>Person</TH>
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
                  <TD>{personName(card.membership.person)}</TD>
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
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              No cards issued yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Once memberships and templates are ready, issue your first card.
            </p>
            <Link
              to="/cards"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              Go to issued cards
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </Panel>
    </div>
  );
}
