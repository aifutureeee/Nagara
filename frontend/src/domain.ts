import type { Category, Product, WarrantyStatus } from "./types";

export const FALLBACK_CATEGORIES: { id: Category; label: string }[] = [
  { id: "phone", label: "Mobile phone" },
  { id: "laptop", label: "Laptop" },
  { id: "television", label: "Television" },
  { id: "refrigerator", label: "Refrigerator" },
  { id: "washing_machine", label: "Washing machine" },
  { id: "air_conditioner", label: "Air conditioner" },
];

export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function addMonthsISO(iso: string, months: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const cursor = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function getWarrantyDetails(product: Product): {
  expiry: string;
  daysLeft: number;
  status: WarrantyStatus;
} {
  const expiry = product.warrantyExpiry || addMonthsISO(product.purchaseDate, product.warrantyMonths);
  const [startYear, startMonth, startDay] = todayISO().split("-").map(Number);
  const [endYear, endMonth, endDay] = expiry.split("-").map(Number);
  const daysLeft = Math.round(
    (Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay))
      / 86400000,
  );
  return {
    expiry,
    daysLeft,
    status: daysLeft < 0 ? "expired" : daysLeft <= 30 ? "expiring" : "active",
  };
}

export function formatDate(iso: string) {
  if (!iso) return "Not added";
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatTimestamp(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function formatMoney(amount: number | null) {
  if (amount === null) return "Not added";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function warrantyLabel(status: WarrantyStatus) {
  if (status === "expiring") return "Ending soon";
  if (status === "expired") return "Expired";
  return "In warranty";
}

export function warrantyTimeLabel(daysLeft: number) {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)} days ago`;
  if (daysLeft === 0) return "Expires today";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && FALLBACK_CATEGORIES.some((category) => category.id === value);
}
