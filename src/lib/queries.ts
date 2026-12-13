import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosRequestConfig } from "axios";

import { api } from "./api";
import type {
  CardTemplate,
  Country,
  CustomFieldDefinition,
  IssuedCard,
  Membership,
  MembershipType,
  Organization,
  OrganizationType,
  Page,
  Person,
  State,
  TemplateVersion,
  Tenant,
  User,
} from "@/types/api";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

async function getData<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await api.get<{ data: T }>(url, config);

  return response.data.data;
}

async function getPage<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<Page<T>> {
  const response = await api.get<Page<T>>(url, config);

  return response.data;
}

async function postData<T>(
  url: string,
  body?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await api.post<{ data: T }>(url, body, config);

  return response.data.data;
}

async function patchData<T>(url: string, body?: unknown): Promise<T> {
  const response = await api.patch<{ data: T }>(url, body);

  return response.data.data;
}

export async function downloadResponse(
  request: Promise<{ data: Blob }>,
  filename: string,
): Promise<void> {
  const response = await request;
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  [key: string]: unknown;
}

/* -------------------------------------------------------------------------- */
/* Auth                                                                        */
/* -------------------------------------------------------------------------- */

export interface SignupInput {
  tenantName: string;
  firstName: string;
  lastName?: string;
  email: string;
  password: string;
}

export interface InvitePreview {
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  tenantName: string;
  expiresAt: string;
}

export async function requestSignup(input: SignupInput) {
  return postData<{ email: string }>("/auth/signup", input);
}

export async function verifySignupCode(email: string, code: string) {
  return postData<{ accessToken: string }>("/auth/signup/verify", {
    email,
    code,
  });
}

export async function resendSignupCode(email: string) {
  return postData<{ email: string }>("/auth/signup/resend", { email });
}

export async function fetchInvitePreview(token: string) {
  return getData<InvitePreview>(
    `/auth/invites/${encodeURIComponent(token)}`,
  );
}

export async function acceptInvite(input: {
  token: string;
  firstName: string;
  lastName?: string;
  password: string;
}) {
  return postData<{ accessToken: string }>("/auth/invites/accept", input);
}

/* -------------------------------------------------------------------------- */
/* Tenant / reference                                                          */
/* -------------------------------------------------------------------------- */

export function useTenant() {
  return useQuery({
    queryKey: ["tenant"],
    queryFn: () => getData<Tenant>("/tenant"),
  });
}

export function useUpdateTenant() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { name: string }) =>
      patchData<Tenant>("/tenant", input),
    onSuccess: () => client.invalidateQueries({ queryKey: ["tenant"] }),
  });
}

export function useOrganizationTypes() {
  return useQuery({
    queryKey: ["reference", "organization-types"],
    queryFn: () =>
      getData<OrganizationType[]>("/reference/organization-types"),
    staleTime: Infinity,
  });
}

export function useCountries() {
  return useQuery({
    queryKey: ["reference", "countries"],
    queryFn: () => getData<Country[]>("/reference/countries"),
    staleTime: Infinity,
  });
}

export function useStates(countryId?: number) {
  return useQuery({
    queryKey: ["reference", "states", countryId ?? 0],
    queryFn: () =>
      getData<State[]>("/reference/states", {
        params: countryId ? { countryId } : undefined,
      }),
    enabled: Boolean(countryId),
    staleTime: Infinity,
  });
}

/* -------------------------------------------------------------------------- */
/* Team                                                                        */
/* -------------------------------------------------------------------------- */

export interface TeamInvite {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function useUsers() {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => getData<User[]>("/users"),
  });
}

export function useInvites() {
  return useQuery({
    queryKey: ["users", "invites"],
    queryFn: () => getData<TeamInvite[]>("/users/invites"),
  });
}

export function useCreateInvite() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      email: string;
      firstName?: string;
      lastName?: string;
      role: "admin" | "operator";
    }) => postData<TeamInvite>("/users/invites", input),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["users", "invites"] }),
  });
}

export function useResendInvite() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      postData<{ resent: boolean }>(`/users/invites/${id}/resend`),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["users", "invites"] }),
  });
}

export function useRevokeInvite() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/users/invites/${id}`).then(() => undefined),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["users", "invites"] }),
  });
}

export function useUpdateUserRole() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: number; role: "admin" | "operator" }) =>
      patchData<User>(`/users/${input.id}/role`, { role: input.role }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useUpdateUserStatus() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: number; status: "active" | "inactive" }) =>
      patchData<User>(`/users/${input.id}/status`, { status: input.status }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["users"] }),
  });
}

/* -------------------------------------------------------------------------- */
/* Organizations                                                               */
/* -------------------------------------------------------------------------- */

export interface OrganizationDetail extends Organization {
  contactPersons: NonNullable<Organization["contactPersons"]>;
  _count: {
    memberships: number;
    customFieldDefinitions: number;
    cardTemplates: number;
  };
}

export function useOrganizations(params: ListParams) {
  return useQuery({
    queryKey: ["organizations", "list", params],
    queryFn: () =>
      getPage<Organization>("/organizations", { params }),
    placeholderData: (previous) => previous,
  });
}

export function useOrganization(id: number | undefined) {
  return useQuery({
    queryKey: ["organizations", "detail", id],
    queryFn: () => getData<OrganizationDetail>(`/organizations/${id}`),
    enabled: Boolean(id),
  });
}

function invalidateOrganizations(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["organizations"] });
}

export function useCreateOrganization() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (form: FormData) =>
      postData<Organization>("/organizations", form),
    onSuccess: () => invalidateOrganizations(client),
  });
}

export function useUpdateOrganization() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: number; form: FormData }) =>
      patchData<Organization>(`/organizations/${input.id}`, input.form),
    onSuccess: () => invalidateOrganizations(client),
  });
}

export function useDeleteOrganization() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/organizations/${id}`).then(() => undefined),
    onSuccess: () => invalidateOrganizations(client),
  });
}

export interface ContactInput {
  fullName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  isPrimary?: boolean;
}

export function useCreateContact() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { organizationId: number; body: ContactInput }) =>
      postData(`/organizations/${input.organizationId}/contacts`, input.body),
    onSuccess: () => invalidateOrganizations(client),
  });
}

export function useUpdateContact() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      organizationId: number;
      contactId: number;
      body: Partial<ContactInput>;
    }) =>
      patchData(
        `/organizations/${input.organizationId}/contacts/${input.contactId}`,
        input.body,
      ),
    onSuccess: () => invalidateOrganizations(client),
  });
}

export function useDeleteContact() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { organizationId: number; contactId: number }) =>
      api
        .delete(
          `/organizations/${input.organizationId}/contacts/${input.contactId}`,
        )
        .then(() => undefined),
    onSuccess: () => invalidateOrganizations(client),
  });
}

/* -------------------------------------------------------------------------- */
/* People                                                                      */
/* -------------------------------------------------------------------------- */

export function usePeople(params: ListParams) {
  return useQuery({
    queryKey: ["people", params],
    queryFn: () => getPage<Person>("/people", { params }),
    placeholderData: (previous) => previous,
  });
}

export function usePerson(id: number | undefined) {
  return useQuery({
    queryKey: ["people", "detail", id],
    queryFn: () => getData<Person>(`/people/${id}`),
    enabled: Boolean(id),
  });
}

function invalidatePeople(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["people"] });
}

export function useCreatePerson() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (form: FormData) => postData<Person>("/people", form),
    onSuccess: () => invalidatePeople(client),
  });
}

export function useUpdatePerson() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: number; form: FormData }) =>
      patchData<Person>(`/people/${input.id}`, input.form),
    onSuccess: () => invalidatePeople(client),
  });
}

export function useDeletePerson() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/people/${id}`).then(() => undefined),
    onSuccess: () => invalidatePeople(client),
  });
}

/* -------------------------------------------------------------------------- */
/* Membership types                                                            */
/* -------------------------------------------------------------------------- */

export function useMembershipTypes(search?: string) {
  return useQuery({
    queryKey: ["membership-types", search ?? ""],
    queryFn: () =>
      getData<MembershipType[]>("/membership-types", {
        params: search ? { search } : undefined,
      }),
  });
}

function invalidateMembershipTypes(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["membership-types"] });
}

export function useCreateMembershipType() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      code: string;
      name: string;
      description?: string;
    }) => postData<MembershipType>("/membership-types", input),
    onSuccess: () => invalidateMembershipTypes(client),
  });
}

export function useUpdateMembershipType() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      id: number;
      body: { code?: string; name?: string; description?: string | null };
    }) => patchData<MembershipType>(`/membership-types/${input.id}`, input.body),
    onSuccess: () => invalidateMembershipTypes(client),
  });
}

export function useDeleteMembershipType() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/membership-types/${id}`).then(() => undefined),
    onSuccess: () => invalidateMembershipTypes(client),
  });
}

/* -------------------------------------------------------------------------- */
/* Custom fields                                                               */
/* -------------------------------------------------------------------------- */

export function useCustomFields(
  organizationId: number | undefined,
  membershipTypeId?: number,
  includeInactive = false,
) {
  return useQuery({
    queryKey: [
      "custom-fields",
      organizationId,
      membershipTypeId ?? 0,
      includeInactive,
    ],
    queryFn: () =>
      getData<CustomFieldDefinition[]>(
        `/organizations/${organizationId}/fields`,
        {
          params: {
            membershipTypeId,
            includeInactive: String(includeInactive),
          },
        },
      ),
    enabled: Boolean(organizationId && membershipTypeId),
  });
}

export interface CustomFieldInput {
  membershipTypeId: number;
  fieldKey: string;
  label: string;
  dataType: "text" | "number" | "date" | "boolean" | "select";
  isRequired?: boolean;
  isSearchable?: boolean;
  options?: string[];
  sortOrder?: number;
}

function invalidateCustomFields(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["custom-fields"] });
}

export function useCreateCustomField(organizationId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: CustomFieldInput) =>
      postData<CustomFieldDefinition>(
        `/organizations/${organizationId}/fields`,
        input,
      ),
    onSuccess: () => invalidateCustomFields(client),
  });
}

export function useUpdateCustomField(organizationId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      id: number;
      body: Partial<Omit<CustomFieldInput, "membershipTypeId" | "fieldKey">> & {
        isActive?: boolean;
      };
    }) =>
      patchData<CustomFieldDefinition>(
        `/organizations/${organizationId}/fields/${input.id}`,
        input.body,
      ),
    onSuccess: () => invalidateCustomFields(client),
  });
}

export function useDeleteCustomField(organizationId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api
        .delete(`/organizations/${organizationId}/fields/${id}`)
        .then(() => undefined),
    onSuccess: () => invalidateCustomFields(client),
  });
}

/* -------------------------------------------------------------------------- */
/* Memberships                                                                 */
/* -------------------------------------------------------------------------- */

export function useMemberships(params: ListParams) {
  return useQuery({
    queryKey: ["memberships", params],
    queryFn: () => getPage<Membership>("/memberships", { params }),
    placeholderData: (previous) => previous,
  });
}

export function useMembership(id: number | undefined) {
  return useQuery({
    queryKey: ["memberships", "detail", id],
    queryFn: () => getData<Membership>(`/memberships/${id}`),
    enabled: Boolean(id),
  });
}

export interface MembershipInput {
  organizationId: number;
  personId: number;
  membershipTypeId: number;
  externalIdentifier?: string;
  status?: "active" | "inactive";
  validFrom?: string;
  validUntil?: string;
  customData?: Record<string, unknown>;
}

function invalidateMemberships(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["memberships"] });
  void client.invalidateQueries({ queryKey: ["people"] });
  void client.invalidateQueries({ queryKey: ["organizations"] });
}

export function useCreateMembership() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: MembershipInput) =>
      postData<Membership>("/memberships", input),
    onSuccess: () => invalidateMemberships(client),
  });
}

export function useUpdateMembership() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      id: number;
      body: Partial<Omit<MembershipInput, "organizationId" | "personId">>;
    }) => patchData<Membership>(`/memberships/${input.id}`, input.body),
    onSuccess: () => invalidateMemberships(client),
  });
}

export function useDeleteMembership() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/memberships/${id}`).then(() => undefined),
    onSuccess: () => invalidateMemberships(client),
  });
}

/* -------------------------------------------------------------------------- */
/* Templates                                                                   */
/* -------------------------------------------------------------------------- */

export function useTemplates(params: ListParams) {
  return useQuery({
    queryKey: ["templates", "list", params],
    queryFn: () => getPage<CardTemplate>("/templates", { params }),
    placeholderData: (previous) => previous,
  });
}

export interface TemplateDetail extends CardTemplate {
  versions: TemplateVersion[];
}

export function useTemplate(id: number | undefined) {
  return useQuery({
    queryKey: ["templates", "detail", id],
    queryFn: () => getData<TemplateDetail>(`/templates/${id}`),
    enabled: Boolean(id),
  });
}

export function useTemplateVersion(
  templateId: number | undefined,
  versionId: number | undefined,
) {
  return useQuery({
    queryKey: ["templates", "version", templateId, versionId],
    queryFn: () =>
      getData<TemplateVersion>(
        `/templates/${templateId}/versions/${versionId}`,
      ),
    enabled: Boolean(templateId && versionId),
  });
}

export async function fetchTemplateVersion(
  templateId: number,
  versionId: number,
) {
  return getData<TemplateVersion>(
    `/templates/${templateId}/versions/${versionId}`,
  );
}

export function templatePreviewRequest(
  templateId: number,
  input: { side: "front" | "back"; versionId?: number },
) {
  return api.get<Blob>(`/templates/${templateId}/preview.svg`, {
    params: input,
    responseType: "blob",
  });
}

function invalidateTemplates(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["templates"] });
}

export function useCreateTemplate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      name: string;
      description?: string;
      organizationId?: number;
      membershipTypeId?: number;
    }) => postData<CardTemplate>("/templates", input),
    onSuccess: () => invalidateTemplates(client),
  });
}

export function useUpdateTemplate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      id: number;
      body: {
        name?: string;
        description?: string | null;
        status?: "active" | "inactive";
      };
    }) => patchData<CardTemplate>(`/templates/${input.id}`, input.body),
    onSuccess: () => invalidateTemplates(client),
  });
}

export function useDeleteTemplate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/templates/${id}`).then(() => undefined),
    onSuccess: () => invalidateTemplates(client),
  });
}

export interface LayoutPayload {
  frontLayout: unknown;
  backLayout?: unknown;
}

export async function createTemplateVersion(
  templateId: number,
  input: LayoutPayload,
) {
  return postData<TemplateVersion>(`/templates/${templateId}/versions`, input);
}

export function useCreateTemplateVersion(templateId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: LayoutPayload) =>
      postData<TemplateVersion>(
        `/templates/${templateId}/versions`,
        input,
      ),
    onSuccess: () => invalidateTemplates(client),
  });
}

export function useUpdateTemplateVersion(templateId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { versionId: number; layout: LayoutPayload }) =>
      patchData<TemplateVersion>(
        `/templates/${templateId}/versions/${input.versionId}`,
        input.layout,
      ),
    onSuccess: () => invalidateTemplates(client),
  });
}

export function usePublishTemplateVersion(templateId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (versionId: number) =>
      postData<TemplateVersion>(
        `/templates/${templateId}/versions/${versionId}/publish`,
      ),
    onSuccess: () => invalidateTemplates(client),
  });
}

export function useDeleteTemplateVersion(templateId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (versionId: number) =>
      api
        .delete(`/templates/${templateId}/versions/${versionId}`)
        .then(() => undefined),
    onSuccess: () => invalidateTemplates(client),
  });
}

/* -------------------------------------------------------------------------- */
/* Cards                                                                       */
/* -------------------------------------------------------------------------- */

export function useCards(params: ListParams) {
  return useQuery({
    queryKey: ["cards", params],
    queryFn: () => getPage<IssuedCard>("/cards", { params }),
    placeholderData: (previous) => previous,
  });
}

export function useCard(id: number | undefined) {
  return useQuery({
    queryKey: ["cards", "detail", id],
    queryFn: () => getData<IssuedCard>(`/cards/${id}`),
    enabled: Boolean(id),
  });
}

function invalidateCards(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: ["cards"] });
  void client.invalidateQueries({ queryKey: ["memberships"] });
}

export function useIssueCard() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      membershipId: number;
      templateVersionId: number;
      expiresAt?: string;
    }) => postData<IssuedCard>("/cards", input),
    onSuccess: () => invalidateCards(client),
  });
}

export function useRevokeCard() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      postData<IssuedCard>(`/cards/${id}/revoke`),
    onSuccess: () => invalidateCards(client),
  });
}

export function useReplaceCard() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: number; templateVersionId?: number }) =>
      postData<IssuedCard>(`/cards/${input.id}/replace`, {
        templateVersionId: input.templateVersionId,
      }),
    onSuccess: () => invalidateCards(client),
  });
}

export function cardSvgRequest(id: number, side: "front" | "back") {
  return api.get<Blob>(`/cards/${id}/render.svg`, {
    params: { side },
    responseType: "blob",
  });
}

export function cardPdfRequest(id: number, side: "front" | "back") {
  return api
    .get<Blob>(`/cards/${id}/render.pdf`, {
      params: { side },
      responseType: "blob",
    })
    .then((response) => response);
}

export function printSheetRequest(input: {
  cardIds: number[];
  side: "front" | "back" | "both";
}) {
  return api.post<Blob>("/cards/print", input, { responseType: "blob" });
}
