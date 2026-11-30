import type {
  AssistantPending,
  AssistantResponse,
  Category,
  CategoryOption,
  Centre,
  Product,
  RepairRequest,
  RepairStatus,
  StatusOption,
  WarrantyStatus,
} from "./types";

const API_ROOT = "/api";

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError("Could not reach the Nagara API. Check that the backend is running on port 3001.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.status === 204) return undefined as T;
  if (!response.ok) {
    const message = typeof body === "object" && body !== null
      && "error" in body
      && typeof body.error === "object"
      && body.error !== null
      && "message" in body.error
      && typeof body.error.message === "string"
      ? body.error.message
      : `The Nagara API returned an error (${response.status}).`;
    throw new ApiError(message);
  }
  return body as T;
}

export async function fetchCatalog(): Promise<{ categories: CategoryOption[]; statuses: StatusOption[] }> {
  return request<{ categories: CategoryOption[]; statuses: StatusOption[] }>("/catalog");
}

export interface ProductInput {
  name: string;
  brand: string;
  category: Category;
  purchaseDate: string;
  warrantyMonths: number;
  serialNumber: string;
  price: number | null;
}

export interface RepairInput {
  productId: string | null;
  problem: string;
  advice?: string[];
}

export function fetchProducts() {
  return request<Product[]>("/products");
}

export function fetchProduct(id: string) {
  return request<Product>(`/products/${encodeURIComponent(id)}`);
}

export function createProduct(product: ProductInput) {
  return request<Product>("/products", {
    method: "POST",
    body: JSON.stringify(product),
  });
}

export function updateProduct(id: string, product: ProductInput) {
  return request<Product>(`/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(product),
  });
}

export function deleteProduct(id: string) {
  return request<void>(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function fetchRepairs(productId?: string) {
  const query = productId ? `?productId=${encodeURIComponent(productId)}` : "";
  return request<RepairRequest[]>(`/repairs${query}`);
}

export function createRepair(repair: RepairInput) {
  return request<RepairRequest>("/repairs", {
    method: "POST",
    body: JSON.stringify(repair),
  });
}

export function updateRepairStatus(id: string, status: RepairStatus) {
  return request<RepairRequest>(`/repairs/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function fetchCentres(filters: {
  city: string;
  brand?: string;
  category?: Category;
}): Promise<{ centres: Centre[]; disclaimer: string }> {
  const query = new URLSearchParams({ city: filters.city });
  if (filters.brand) query.set("brand", filters.brand);
  if (filters.category) query.set("category", filters.category);
  return request(`/centres?${query.toString()}`);
}

export async function fetchAdvice(problem: string, product: Product, warrantyStatus: WarrantyStatus) {
  return request<{ steps: string[] }>("/advice", {
    method: "POST",
    body: JSON.stringify({
      problem,
      product: {
        brand: product.brand,
        model: product.name,
        category: product.category,
        warrantyStatus,
      },
    }),
  });
}

export async function sendAssistantMessage(
  message: string,
  pending: AssistantPending | null,
): Promise<AssistantResponse> {
  return request<AssistantResponse>("/assistant", {
    method: "POST",
    body: JSON.stringify({
      message,
      household: { name: "your household", city: "Bengaluru" },
      pending,
    }),
  });
}

export type { Category, RepairStatus };
