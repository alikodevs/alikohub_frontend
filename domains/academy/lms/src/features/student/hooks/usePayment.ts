import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  paymentService,
  extractTransactionsList,
  type PaymentConfigResponse,
  type PaymentInitializeRequest,
  type PaymentTransaction,
  type TransactionQueryParams,
} from "@/services/paymentService";
import { toast } from "sonner";

const getErrMsg = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

export const usePaymentConfig = (params?: {
  provider?: string;
  currency?: string;
  country?: string;
}) => {
  return useQuery<PaymentConfigResponse>({
    queryKey: ["payment-config", params],
    queryFn: () => paymentService.getPaymentConfig(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useInitializePayment = () => {
  return useMutation({
    mutationFn: (data: PaymentInitializeRequest) =>
      paymentService.initializePayment(data),
    onSuccess: (data: { checkoutUrl?: string }) => {
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        toast.success("Payment initialized successfully!");
      }
    },
    onError: (error: unknown) => {
      toast.error(getErrMsg(error, "Failed to initialize payment"));
    },
  });
};

export const useAllTransactions = (params?: TransactionQueryParams) => {
  return useQuery<PaymentTransaction[]>({
    queryKey: ["all-transactions", params],
    queryFn: () => paymentService.getAllTransactions(params),
    select: (data) => extractTransactionsList<PaymentTransaction>(data),
  });
};

export const useMyTransactions = (
  params?: Omit<TransactionQueryParams, "userId">,
) => {
  return useQuery<PaymentTransaction[]>({
    queryKey: ["my-transactions", params],
    queryFn: () => paymentService.getMyTransactions(params),
    select: (data) => extractTransactionsList<PaymentTransaction>(data),
  });
};

export const useTransactionDetail = (id?: number | string | null) => {
  return useQuery<PaymentTransaction>({
    queryKey: ["transaction", id],
    queryFn: () => paymentService.getTransactionById(id!),
    enabled: Boolean(id),
  });
};

export const useDeleteTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => paymentService.deleteTransaction(id),
    onSuccess: () => {
      toast.success("Transaction deleted");
      queryClient.invalidateQueries({ queryKey: ["all-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["my-transactions"] });
    },
    onError: (error: unknown) => {
      toast.error(getErrMsg(error, "Failed to delete transaction"));
    },
  });
};

export const useUpdateTransactionStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: number | string;
      status: "PENDING" | "COMPLETED" | "FAILED";
    }) => paymentService.updateTransactionStatus(id, status),
    onSuccess: () => {
      toast.success("Transaction status updated successfully");
      queryClient.invalidateQueries({ queryKey: ["all-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["my-transactions"] });
    },
    onError: (error: unknown) => {
      toast.error(getErrMsg(error, "Failed to update transaction status"));
    },
  });
};
