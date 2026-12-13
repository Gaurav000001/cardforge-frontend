import type {
  CardElement,
  CardLayoutV1,
  RenderData,
} from "@gaurav-ganguly/cardforge-card-renderer";

export const DEFAULT_CARD_WIDTH_MM = 85.6;
export const DEFAULT_CARD_HEIGHT_MM = 54;

/** Bindings offered in the designer. They match the issued-card snapshot. */
export const CARD_BINDINGS = [
  "person.fullName",
  "person.firstName",
  "person.middleName",
  "person.lastName",
  "person.displayName",
  "person.dateOfBirth",
  "person.email",
  "person.phone",
  "person.photoUrl",
  "person.address.addressLine1",
  "person.address.city",
  "person.address.state",
  "person.address.postalCode",
  "person.address.country",
  "organization.name",
  "organization.code",
  "organization.email",
  "organization.phone",
  "organization.logoUrl",
  "organization.address.addressLine1",
  "organization.address.city",
  "organization.address.state",
  "organization.address.postalCode",
  "organization.address.country",
  "membership.externalIdentifier",
  "membership.validFrom",
  "membership.validUntil",
  "membershipType.code",
  "membershipType.name",
  "cardNumber",
  "issuedAt",
  "template.name",
  "template.versionNumber",
] as const;

function avatarDataUrl(
  label: string,
  background: string,
  foreground = "#ffffff",
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 320 400"><rect width="320" height="400" fill="${background}"/><circle cx="160" cy="150" r="62" fill="${foreground}" opacity="0.9"/><path d="M40 400c0-72 54-124 120-124s120 52 120 124z" fill="${foreground}" opacity="0.9"/><text x="160" y="372" font-family="Arial, sans-serif" font-size="30" font-weight="bold" fill="${background}" text-anchor="middle">${label}</text></svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Realistic data so the designer preview looks like a finished card. */
export const sampleCardData: RenderData = {
  cardNumber: "RVS-2026-000123",
  issuedAt: new Date().toISOString(),
  person: {
    firstName: "Asha",
    middleName: null,
    lastName: "Kumar",
    displayName: "Asha Kumar",
    fullName: "Asha Kumar",
    dateOfBirth: "2001-04-18",
    email: "asha.kumar@example.com",
    phone: "+91 98765 43210",
    photoUrl: avatarDataUrl("AK", "#4f46e5"),
    address: {
      addressLine1: "12 Lake View Road",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
      country: "India",
    },
  },
  organization: {
    name: "Riverside School",
    code: "RVS",
    email: "office@riverside.example",
    phone: "+91 80 4123 9000",
    logoUrl: avatarDataUrl("RS", "#0f172a"),
    address: {
      addressLine1: "1 Riverside Campus",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560002",
      country: "India",
    },
  },
  membership: {
    externalIdentifier: "EMP-1042",
    status: "active",
    validFrom: "2026-01-01",
    validUntil: "2027-12-31",
    customData: {
      department: "Science",
      shirt_size: "M",
    },
  },
  membershipType: { code: "STAFF", name: "Staff" },
  template: { name: "Staff card", versionNumber: 1 },
};

export function newElementId(type: string): string {
  return `${type}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

/** Creates an element with sane defaults for the designer's "Add" buttons. */
export function createElement(
  type: CardElement["type"],
  widthMm = DEFAULT_CARD_WIDTH_MM,
  heightMm = DEFAULT_CARD_HEIGHT_MM,
): CardElement {
  const id = newElementId(type);

  switch (type) {
    case "text":
      return {
        id,
        type,
        xMm: 5,
        yMm: heightMm / 2 - 4,
        widthMm: widthMm - 10,
        heightMm: 8,
        text: "New text",
        fontSizePt: 10,
        color: "#111827",
      };
    case "image":
      return {
        id,
        type,
        xMm: 5,
        yMm: 5,
        widthMm: 20,
        heightMm: 24,
        source: "binding",
        value: "person.photoUrl",
        fit: "cover",
      };
    case "qr":
      return {
        id,
        type,
        xMm: widthMm - 23,
        yMm: heightMm - 23,
        widthMm: 18,
        heightMm: 18,
        value: "cardNumber",
      };
    case "rect":
      return {
        id,
        type,
        xMm: 5,
        yMm: 5,
        widthMm: 30,
        heightMm: 15,
        fill: "#e0e7ff",
        borderRadiusMm: 2,
      };
    case "ellipse":
      return {
        id,
        type,
        xMm: 5,
        yMm: 5,
        widthMm: 15,
        heightMm: 15,
        fill: "#c7d2fe",
      };
    case "line":
      return {
        id,
        type,
        xMm: 5,
        yMm: heightMm / 2,
        widthMm: widthMm - 10,
        heightMm: 1,
        stroke: "#94a3b8",
        strokeWidthMm: 0.3,
      };
  }
}

export function defaultFrontLayout(
  widthMm = DEFAULT_CARD_WIDTH_MM,
  heightMm = DEFAULT_CARD_HEIGHT_MM,
): CardLayoutV1 {
  return {
    schemaVersion: 1,
    widthMm,
    heightMm,
    background: "#ffffff",
    elements: [
      {
        id: newElementId("rect"),
        type: "rect",
        xMm: 0,
        yMm: 0,
        widthMm,
        heightMm: 16,
        fill: "#4f46e5",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 4.5,
        widthMm: widthMm - 34,
        heightMm: 7,
        text: "{{organization.name}}",
        fontSizePt: 10,
        fontWeight: "bold",
        color: "#ffffff",
      },
      {
        id: newElementId("image"),
        type: "image",
        xMm: 5,
        yMm: 21,
        widthMm: 18,
        heightMm: 22,
        source: "binding",
        value: "person.photoUrl",
        fit: "cover",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 27,
        yMm: 20,
        widthMm: widthMm - 32,
        heightMm: 8,
        text: "{{person.fullName}}",
        fontSizePt: 14,
        fontWeight: "bold",
        color: "#0f172a",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 27,
        yMm: 28,
        widthMm: 36,
        heightMm: 5,
        text: "{{membershipType.name}}",
        fontSizePt: 8,
        color: "#4f46e5",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 27,
        yMm: 34,
        widthMm: 36,
        heightMm: 5,
        text: "ID: {{membership.externalIdentifier}}",
        fontSizePt: 7,
        color: "#475569",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 27,
        yMm: 39,
        widthMm: 36,
        heightMm: 5,
        text: "Valid until {{membership.validUntil}}",
        fontSizePt: 7,
        color: "#475569",
      },
      {
        id: newElementId("qr"),
        type: "qr",
        xMm: widthMm - 23,
        yMm: 28.5,
        widthMm: 18,
        heightMm: 18,
        value: "cardNumber",
      },
      {
        id: newElementId("line"),
        type: "line",
        xMm: 5,
        yMm: 47,
        widthMm: widthMm - 10,
        heightMm: 1,
        stroke: "#cbd5e1",
        strokeWidthMm: 0.2,
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 48.5,
        widthMm: 42,
        heightMm: 4,
        text: "{{organization.phone}}",
        fontSizePt: 6,
        color: "#64748b",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: widthMm - 47,
        yMm: 48.5,
        widthMm: 42,
        heightMm: 4,
        text: "{{cardNumber}}",
        fontSizePt: 6,
        color: "#64748b",
        align: "right",
      },
    ],
  };
}

/** A simple, print-friendly back side used when a designer adds one. */
export function defaultBackLayout(
  widthMm = DEFAULT_CARD_WIDTH_MM,
  heightMm = DEFAULT_CARD_HEIGHT_MM,
): CardLayoutV1 {
  return {
    schemaVersion: 1,
    widthMm,
    heightMm,
    background: "#ffffff",
    elements: [
      {
        id: newElementId("rect"),
        type: "rect",
        xMm: 0,
        yMm: 0,
        widthMm,
        heightMm: 12,
        fill: "#0f172a",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 3.5,
        widthMm: widthMm - 10,
        heightMm: 6,
        text: "{{organization.name}}",
        fontSizePt: 9,
        fontWeight: "bold",
        color: "#ffffff",
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 17,
        widthMm: widthMm - 10,
        heightMm: 12,
        text: "This card is the property of {{organization.name}}.\nIf found, please return it to the issuing office.",
        fontSizePt: 7,
        color: "#334155",
        lineHeight: 1.4,
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 32,
        widthMm: widthMm - 10,
        heightMm: 6,
        text: "{{organization.email}} - {{organization.phone}}",
        fontSizePt: 7,
        color: "#475569",
      },
      {
        id: newElementId("line"),
        type: "line",
        xMm: 5,
        yMm: 41,
        widthMm: widthMm - 10,
        heightMm: 1,
        stroke: "#cbd5e1",
        strokeWidthMm: 0.2,
      },
      {
        id: newElementId("text"),
        type: "text",
        xMm: 5,
        yMm: 43,
        widthMm: widthMm - 10,
        heightMm: 5,
        text: "Card {{cardNumber}}",
        fontSizePt: 6,
        color: "#64748b",
      },
    ],
  };
}
