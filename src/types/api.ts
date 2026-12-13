export type Role = "owner" | "admin" | "operator";

export interface Tenant {
  id: number;
  name: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: number;
  tenantId: number;
  firstName: string;
  lastName: string | null;
  email: string;
  role: Role;
  status?: string;
  emailVerifiedAt?: string | null;
  createdAt?: string;
  tenant?: Tenant;
}

export interface Address {
  id?: number;
  addressLine1: string | null;
  locality: string | null;
  city: string | null;
  stateId?: number | null;
  countryId?: number | null;
  postalCode: string | null;
  country?: { id: number; name: string } | null;
  state?: { id: number; name: string } | null;
}

export interface AddressInput {
  addressLine1?: string;
  locality?: string;
  city?: string;
  stateId?: number;
  countryId?: number;
  postalCode?: string;
}

export interface OrganizationType {
  id: number;
  code: string;
  name: string;
}

export interface Country {
  id: number;
  name: string;
  iso2: string | null;
}

export interface State {
  id: number;
  name: string;
  code: string | null;
  countryId: number;
}

export interface Organization {
  id: number;
  name: string;
  code: string | null;
  email: string | null;
  phone: string | null;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string | null;
  organizationType: { id: number; name: string };
  attachment: { id: number } | null;
  address: Address | null;
  contactPersons?: ContactPerson[];
  _count?: {
    contactPersons?: number;
    memberships: number;
    customFieldDefinitions?: number;
    cardTemplates?: number;
  };
}

export interface ContactPerson {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  isPrimary: boolean;
  createdAt?: string;
  address?: Address | null;
}

export interface Person {
  id: number;
  firstName: string;
  middleName: string | null;
  lastName: string | null;
  displayName: string | null;
  dateOfBirth: string | null;
  email: string | null;
  phone: string | null;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string | null;
  photoAttachment: { id: number; mimeType: string | null } | null;
  address: Address | null;
  memberships?: Membership[];
}

export interface MembershipType {
  id: number;
  code: string;
  name: string;
  description: string | null;
  createdAt: string;
  _count?: { memberships: number };
}

export interface Membership {
  id: number;
  organizationId: number;
  personId: number;
  membershipTypeId: number;
  externalIdentifier: string | null;
  status: "active" | "inactive";
  validFrom: string | null;
  validUntil: string | null;
  customData: Record<string, unknown>;
  createdAt: string;
  person: Pick<
    Person,
    "id" | "firstName" | "middleName" | "lastName" | "displayName" | "email"
  > & { photoAttachment?: { id: number } | null };
  organization: { id: number; name: string; code: string | null };
  membershipType: { id: number; code: string; name: string };
  _count?: { issuedCards: number };
}

export type DataType = "text" | "number" | "date" | "boolean" | "select";

export interface CustomFieldDefinition {
  id: number;
  organizationId: number;
  membershipTypeId: number;
  fieldKey: string;
  label: string;
  dataType: DataType;
  isRequired: boolean;
  isSearchable: boolean;
  options: string[] | null;
  sortOrder: number;
  isActive: boolean;
}

export interface TemplateVersionSummary {
  id: number;
  versionNumber: number;
  widthMm: number;
  heightMm: number;
  layoutSchemaVersion: number;
  status: "draft" | "published";
  publishedAt: string | null;
  createdAt: string;
}

export interface TemplateVersion extends TemplateVersionSummary {
  frontLayout: unknown;
  backLayout: unknown | null;
}

export interface CardTemplate {
  id: number;
  name: string;
  description: string | null;
  status: "active" | "inactive";
  organizationId: number | null;
  membershipTypeId: number | null;
  createdAt: string;
  updatedAt: string | null;
  organization: { id: number; name: string } | null;
  membershipType: { id: number; name: string; code: string } | null;
  _count?: { versions: number };
  versions?: TemplateVersionSummary[];
}

export interface CardSnapshot {
  version: number;
  cardNumber: string;
  issuedAt: string;
  person: {
    id: number;
    firstName: string;
    middleName: string | null;
    lastName: string | null;
    displayName: string | null;
    fullName: string;
    dateOfBirth: string | null;
    email: string | null;
    phone: string | null;
    photoUrl: string | null;
    address: Address | null;
  };
  organization: {
    id: number;
    name: string;
    code: string | null;
    email: string | null;
    phone: string | null;
    logoUrl: string | null;
    address: Address | null;
  };
  membership: {
    id: number;
    externalIdentifier: string | null;
    status: string;
    validFrom: string | null;
    validUntil: string | null;
    customData: Record<string, unknown>;
  };
  membershipType: { code: string; name: string };
  template: { name: string; versionNumber: number };
}

export interface IssuedCard {
  id: number;
  cardNumber: string;
  status: "active" | "revoked" | "replaced" | "expired";
  issuedAt: string;
  expiresAt: string | null;
  snapshotVersion: number;
  replacesCardId: number | null;
  createdAt: string;
  snapshotData?: CardSnapshot;
  templateVersion: {
    id: number;
    versionNumber: number;
    template: { id: number; name: string };
  };
  membership: {
    id: number;
    person: {
      id: number;
      firstName: string;
      middleName: string | null;
      lastName: string | null;
      displayName: string | null;
    };
    organization: { id: number; name: string; code: string | null };
  };
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}
