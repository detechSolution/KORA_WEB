import { defineStore } from "pinia";
import { ref } from "vue";
import { getHttp } from "~/composables/use-api";
import { API_ENDPOINTS } from "~/config/constants";

export type PaymentVerifyItem = {
  id: number;
  type: string;
  code?: string | null;
  referenceId?: number;
  title: string;
  description?: string | null;
  unitAmount?: number;
  totalAmount: number;
  currency?: string;
  bookingDate?: string | null;
  bookingTime?: string | null;
  scheduledAt?: string | null;
  isGift?: boolean;
  giftRecipient?: unknown;
};

export type PaymentVerifyResponse = {
  verified?: boolean;
  id?: number;
  checkoutCode?: string;
  status?: string;
  paymentProvider?: string;
  holdExpiresAt?: string | null;
  promoCode?: string | null;
  summary?: {
    subtotal?: number;
    membershipDiscountPercent?: number;
    membershipDiscountAmount?: number;
    promoDiscountAmount?: number;
    discountAmount?: number;
    total?: number;
    currency?: string;
  };
  items?: PaymentVerifyItem[];
};

export const useCheckoutStore = defineStore("checkout", () => {
  const http = getHttp();
  const paymentDetails = ref<PaymentVerifyResponse | null>(null);
  const paymentStatus = ref<string>("");
  const totalAmount = ref<number>(0);
  const verifiedCheckoutCode = ref<string>("");
  const loading = ref<boolean>(true);

  async function verifyPayment(checkoutCode: string) {
    loading.value = true;
    paymentDetails.value = null;
    paymentStatus.value = "";
    totalAmount.value = 0;
    verifiedCheckoutCode.value = "";

    try {
      const response = await http.get<PaymentVerifyResponse>(
        `${API_ENDPOINTS.PAYMENT.VERIFY}?checkout_code=${encodeURIComponent(checkoutCode)}`,
      );
      paymentDetails.value = response ?? null;
      const normalizedStatus = String(response?.status || "").trim().toLowerCase();
      const isPaid = normalizedStatus
        ? ["paid", "completed", "confirmed", "succeeded"].includes(normalizedStatus)
        : Boolean(response?.verified);

      if (response && isPaid) {
        paymentStatus.value = "paid";
        verifiedCheckoutCode.value = checkoutCode;
        totalAmount.value = Number(response.summary?.total ?? 0);
      }
      else {
        paymentStatus.value = "failed";
      }
    }
    catch (error) {
      console.error("Failed to verify payment:", error);
      paymentStatus.value = "failed";
    }
    finally {
      setTimeout(() => {
        loading.value = false;
      }, 800);
    }
  }

  function recordVerifiedPayment(
    checkoutCode: string,
    details: unknown,
    fallback: { amount?: number; holdExpiresAt?: string } = {},
  ) {
    const result = details && typeof details === "object" && "data" in details
      ? (details as { data: unknown }).data
      : details;
    const record = result && typeof result === "object"
      ? result as Record<string, unknown>
      : {};
    const summary = record.summary && typeof record.summary === "object"
      ? record.summary as Record<string, unknown>
      : {};

    verifiedCheckoutCode.value = checkoutCode;
    paymentDetails.value = {
      ...(record as PaymentVerifyResponse),
      holdExpiresAt: (record.holdExpiresAt as string | undefined) ?? fallback.holdExpiresAt,
    };
    paymentStatus.value = "paid";
    totalAmount.value = Number(summary.total ?? record.amount ?? fallback.amount ?? 0);
    loading.value = false;
  }

  function clearCheckout() {
    paymentDetails.value = null;
    paymentStatus.value = "";
    totalAmount.value = 0;
    verifiedCheckoutCode.value = "";
    loading.value = true;
  }

  return {
    paymentDetails,
    paymentStatus,
    totalAmount,
    verifiedCheckoutCode,
    recordVerifiedPayment,
    loading,
    verifyPayment,
    clearCheckout,
  };
});
