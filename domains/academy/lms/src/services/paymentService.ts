import api from "../lib/api";
import {
  extractListItems,
  extractPaginatedResponse,
  type ListQueryParams,
  type PaginatedResponse,
} from "../lib/pagination";

export interface PaymentInitializeRequest {
  amount: number;
  currency: string;
  email: string;
  firstName?: string;
  lastName?: string;
  provider: "STRIPE" | "CHAPA";
  purpose?: string;
  metadata?: {
    courseId?: number;
    cohortId?: number;
  };
}

export interface PaymentConfigResponse {
  provider: "STRIPE" | "CHAPA" | string;
  currency: string;
  country?: string;
  [key: string]: unknown;
}

export interface TransactionQueryParams extends ListQueryParams {
  status?: string;
  provider?: string;
  currency?: string;
  purpose?: string;
  userId?: string;
}

export interface PaymentTransaction {
  id: number | string;
  amount: number | string;
  currency?: string;
  status: string;
  provider?: string;
  purpose?: string;
  reference?: string;
  createdAt?: string;
  updatedAt?: string;
  metadata?: {
    courseId?: number | string;
    cohortId?: number | string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** Normalize raw API transaction list payloads (direct array or wrapped object) into an array. */
export const extractTransactionsList = <T = PaymentTransaction>(
  raw: unknown,
): T[] => extractListItems<T>(raw, "transactions");

export const paymentService = {
  getPaymentConfig: async (params?: {
    provider?: string;
    currency?: string;
    country?: string;
  }): Promise<PaymentConfigResponse> => {
    const response = await api.get<PaymentConfigResponse>("/payments/config", {
      params,
    });
    return response.data;
  },

  initializePayment: async (data: PaymentInitializeRequest) => {
    const response = await api.post("/payments/initialize", data);
    return response.data;
  },

  listAllTransactions: async (
    params?: TransactionQueryParams,
  ): Promise<PaginatedResponse<PaymentTransaction>> => {
    const response = await api.get("/payments/transactions/all", { params });
    return extractPaginatedResponse<PaymentTransaction>(
      response.data,
      "transactions",
    );
  },

  getAllTransactions: async (params?: TransactionQueryParams) => {
    const response = await api.get("/payments/transactions/all", {
      params: { pageSize: 100, ...params },
    });
    return extractTransactionsList(response.data);
  },

  listMyTransactions: async (
    params?: Omit<TransactionQueryParams, "userId">,
  ): Promise<PaginatedResponse<PaymentTransaction>> => {
    const response = await api.get("/payments/transactions/my", { params });
    return extractPaginatedResponse<PaymentTransaction>(
      response.data,
      "transactions",
    );
  },

  getMyTransactions: async (
    params?: Omit<TransactionQueryParams, "userId">,
  ) => {
    const response = await api.get("/payments/transactions/my", {
      params: { pageSize: 100, ...params },
    });
    return extractTransactionsList(response.data);
  },

  getTransactionById: async (
    id: number | string,
  ): Promise<PaymentTransaction> => {
    const response = await api.get<PaymentTransaction>(
      `/payments/transactions/${id}`,
    );
    return response.data;
  },

  deleteTransaction: async (id: number | string) => {
    const response = await api.delete(`/payments/transactions/${id}`);
    return response.data;
  },

  updateTransactionStatus: async (
    id: number | string,
    status: "PENDING" | "COMPLETED" | "FAILED",
  ) => {
    const response = await api.patch(`/payments/transactions/${id}/status`, {
      status,
    });
    return response.data;
  },
};
