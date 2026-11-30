export type Category =
  | "phone"
  | "laptop"
  | "television"
  | "refrigerator"
  | "washing_machine"
  | "air_conditioner";

export type WarrantyStatus = "active" | "expiring" | "expired";

export type RepairStatus =
  | "requested"
  | "acknowledged"
  | "in_service"
  | "ready"
  | "completed";

export interface CategoryOption {
  id: Category;
  label: string;
}

export interface StatusOption {
  id: RepairStatus;
  label: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  purchaseDate: string;
  warrantyMonths: number;
  warrantyExpiry: string;
  serialNumber: string;
  price: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface RepairEvent {
  status: RepairStatus;
  at: string;
}

export interface RepairRequest {
  id: string;
  productId: string | null;
  productLabel: string;
  problem: string;
  status: RepairStatus;
  createdAt: string;
  history: RepairEvent[];
  advice?: string[];
}

export interface AssistantPending {
  type: string;
  draft: Record<string, unknown>;
}

export interface AssistantEffect {
  op: string;
  data: Record<string, unknown>;
}

export interface AssistantResponse {
  reply: string;
  speech: string;
  suggestions: string[];
  pending: AssistantPending | null;
  effects: AssistantEffect[];
}

export interface Centre {
  id: string;
  name: string;
  city: string;
  area: string;
  distanceKm: number;
  phone: string;
  hours: string;
  disclaimer: string;
}
