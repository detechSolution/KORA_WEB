<script setup lang="ts">
import QRCode from "qrcode";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { getHttp } from "~/composables/use-api";
import { API_ENDPOINTS } from "~/config/constants";
import { usePaymentStore } from "~/stores/payment";
import { getApiErrorMessage } from "~/utils/error";

type WsConnectionStatus = "idle" | "connecting" | "connected" | "verified" | "error" | "disconnected";

type FonepayWsTransactionStatus = {
  success?: boolean;
  message?: string;
  QRVerified?: boolean;
  paymentSuccess?: boolean;
  remarks1?: string;
  remarks2?: string;
  [key: string]: unknown;
};

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const LONG_WAIT_THRESHOLD_MS = 30_000;
const MAX_WS_RECONNECTS = 2;
const STATUS_RETRY_DELAYS_MS = [0, 1500, 3000];

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");
const logoSrc = computed(() =>
  isDark.value
    ? "/images/logo/fonepay_dark.png"
    : "/images/logo/fonepay_white.png",
);

const http = getHttp();
const router = useRouter();
const paymentStore = usePaymentStore();

const qrCodeUrl = ref<string>("");
const wsStatus = ref<WsConnectionStatus>("idle");
const isVerifying = ref(false);
const isCancelling = ref(false);
const verifyError = ref<string | null>(null);
const showManualVerify = ref(false);
const isLongWait = ref(false);
const showCancelConfirm = ref(false);

const checkoutData = computed(() => paymentStore.checkout);
const paymentInfo = computed(() => checkoutData.value?.payment);

let ws: WebSocket | null = null;
let longWaitTimer: ReturnType<typeof setTimeout> | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let activeSession = 0;
let reconnectAttempts = 0;
let hasSettled = false;

const statusIndicatorText = computed(() => {
  if (isVerifying.value) {
    return "Confirming your payment…";
  }
  switch (wsStatus.value) {
    case "verified":
      return "QR scanned — waiting for payment confirmation…";
    case "connected":
      return "Waiting for payment confirmation…";
    case "connecting":
      return "Connecting to Fonepay…";
    case "error":
    case "disconnected":
      return "Live updates unavailable. You can verify manually below.";
    default:
      return "Preparing payment session…";
  }
});

function clearTimers() {
  if (longWaitTimer !== undefined) {
    clearTimeout(longWaitTimer);
    longWaitTimer = undefined;
  }
  if (reconnectTimer !== undefined) {
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }
}

function closeWebSocket() {
  if (!ws) {
    return;
  }
  ws.onopen = null;
  ws.onmessage = null;
  ws.onerror = null;
  ws.onclose = null;
  if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
    ws.close();
  }
  ws = null;
}

function cleanupSession() {
  activeSession++;
  clearTimers();
  closeWebSocket();
}

function resetState() {
  qrCodeUrl.value = "";
  wsStatus.value = "idle";
  isVerifying.value = false;
  isCancelling.value = false;
  verifyError.value = null;
  showManualVerify.value = false;
  isLongWait.value = false;
  showCancelConfirm.value = false;
  reconnectAttempts = 0;
  hasSettled = false;
}

function parseWsMessage(rawData: unknown): {
  qrVerified: boolean;
  paymentSuccess?: boolean;
  remarks?: string;
} | null {
  if (typeof rawData !== "string") {
    return null;
  }

  let outer: Record<string, unknown>;
  try {
    outer = JSON.parse(rawData) as Record<string, unknown>;
  }
  catch {
    return null;
  }

  let txStatus: FonepayWsTransactionStatus | null = null;
  const rawTx = outer.transactionStatus;
  if (typeof rawTx === "string") {
    try {
      txStatus = JSON.parse(rawTx) as FonepayWsTransactionStatus;
    }
    catch {
      txStatus = null;
    }
  }
  else if (rawTx && typeof rawTx === "object") {
    txStatus = rawTx as FonepayWsTransactionStatus;
  }

  const paymentSuccess = typeof txStatus?.paymentSuccess === "boolean"
    ? txStatus.paymentSuccess
    : typeof outer.paymentSuccess === "boolean"
      ? outer.paymentSuccess
      : undefined;

  const qrVerified = txStatus?.QRVerified === true
    || txStatus?.[" QRVerified"] === true
    || String(txStatus?.message || "").trim().toUpperCase() === "VERIFIED";

  const remarks = [txStatus?.message, txStatus?.remarks1, txStatus?.remarks2]
    .find(val => typeof val === "string" && val.trim().length > 0)
    ?.trim();

  return { qrVerified, paymentSuccess, remarks };
}

function isStatusResponsePaid(res: unknown): boolean {
  const unwrapped = res && typeof res === "object" && "data" in res
    ? (res as { data: unknown }).data
    : res;
  if (!unwrapped || typeof unwrapped !== "object") {
    return false;
  }

  const payload = unwrapped as Record<string, unknown>;
  const paymentObj = payload.payment && typeof payload.payment === "object"
    ? payload.payment as Record<string, unknown>
    : undefined;
  const status = String(
    payload.status
    ?? payload.paymentStatus
    ?? paymentObj?.status
    ?? paymentObj?.paymentStatus
    ?? "",
  ).trim().toLowerCase();

  return paymentObj?.success === true
    || paymentObj?.paymentSuccess === true
    || payload.verified === true
    || payload.paymentSuccess === true
    || ["paid", "success", "succeeded", "approved", "completed"].includes(status);
}

async function checkPaymentStatusOnce(): Promise<boolean> {
  if (!checkoutData.value?.checkoutCode) {
    throw new Error("Missing payment details. Please close and try again.");
  }

  const statusEndpoint = paymentInfo.value?.statusCheckPath || API_ENDPOINTS.PAYMENT.FONEPAY_STATUS;
  const res = await http.post(statusEndpoint, {
    checkoutCode: checkoutData.value.checkoutCode,
  });

  return isStatusResponsePaid(res);
}

function handlePaymentSuccess() {
  if (hasSettled) {
    return;
  }
  hasSettled = true;
  cleanupSession();
  emit("close");
  router.push({
    path: "/checkout/success",
    query: { checkout_code: checkoutData.value?.checkoutCode || "" },
  });
}

async function verifyPaymentFromWebSocket(sessionId: number) {
  if (hasSettled || isVerifying.value || sessionId !== activeSession) {
    return;
  }

  isVerifying.value = true;
  verifyError.value = null;

  try {
    for (const delayMs of STATUS_RETRY_DELAYS_MS) {
      if (sessionId !== activeSession || hasSettled) {
        return;
      }
      if (delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
      if (sessionId !== activeSession || hasSettled) {
        return;
      }

      try {
        const paid = await checkPaymentStatusOnce();
        if (sessionId !== activeSession || hasSettled) {
          return;
        }
        if (paid) {
          handlePaymentSuccess();
          return;
        }
      }
      catch {
        // Retry briefly in case backend callback is still settling
      }
    }

    if (sessionId === activeSession && !hasSettled) {
      showManualVerify.value = true;
      verifyError.value = "Payment confirmation is still processing. Please click below to check again.";
    }
  }
  finally {
    if (sessionId === activeSession) {
      isVerifying.value = false;
    }
  }
}

function scheduleReconnect(url: string, sessionId: number) {
  if (sessionId !== activeSession || hasSettled || !props.isOpen) {
    return;
  }
  if (reconnectAttempts >= MAX_WS_RECONNECTS) {
    wsStatus.value = "disconnected";
    showManualVerify.value = true;
    return;
  }

  reconnectAttempts++;
  wsStatus.value = "connecting";
  const delay = 1500 * reconnectAttempts;
  reconnectTimer = setTimeout(() => {
    if (sessionId === activeSession && !hasSettled && props.isOpen) {
      connectWebSocket(url, sessionId);
    }
  }, delay);
}

function connectWebSocket(url: string, sessionId: number) {
  if (sessionId !== activeSession || hasSettled) {
    return;
  }

  closeWebSocket();
  if (reconnectTimer !== undefined) {
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }
  wsStatus.value = "connecting";

  try {
    ws = new WebSocket(url);
  }
  catch {
    wsStatus.value = "error";
    showManualVerify.value = true;
    return;
  }

  ws.onopen = () => {
    if (sessionId !== activeSession) {
      return;
    }
    reconnectAttempts = 0;
    if (wsStatus.value !== "verified") {
      wsStatus.value = "connected";
    }
  };

  ws.onmessage = (event) => {
    if (sessionId !== activeSession || hasSettled) {
      return;
    }

    const parsed = parseWsMessage(event.data);
    if (!parsed) {
      return;
    }

    if (parsed.paymentSuccess === true) {
      showCancelConfirm.value = false;
      clearTimers();
      closeWebSocket();
      void verifyPaymentFromWebSocket(sessionId);
      return;
    }

    if (parsed.paymentSuccess === false) {
      showCancelConfirm.value = false;
      clearTimers();
      closeWebSocket();
      wsStatus.value = "disconnected";
      showManualVerify.value = true;
      verifyError.value = parsed.remarks || "Payment was declined or cancelled. Please try again.";
      return;
    }

    if (parsed.qrVerified) {
      wsStatus.value = "verified";
    }
  };

  ws.onerror = () => {
    // Let onclose handle reconnect attempts before surfacing a disconnected state
  };

  ws.onclose = () => {
    if (sessionId !== activeSession || hasSettled) {
      return;
    }
    scheduleReconnect(url, sessionId);
  };
}

async function initializeModal() {
  cleanupSession();
  resetState();

  const sessionId = activeSession;
  const qrCode = paymentInfo.value?.qrCode;
  const wsUrl = paymentInfo.value?.merchantWebSocketUrl;

  if (qrCode) {
    try {
      const dataUrl = await QRCode.toDataURL(qrCode, {
        width: 280,
        margin: 1,
        color: { dark: "#1a1a1a", light: "#ffffff" },
      });
      if (sessionId === activeSession) {
        qrCodeUrl.value = dataUrl;
      }
    }
    catch {
      if (sessionId === activeSession) {
        verifyError.value = "Could not render the QR code. Please close and try again.";
      }
    }
  }

  longWaitTimer = setTimeout(() => {
    if (sessionId === activeSession && !hasSettled) {
      isLongWait.value = true;
      showManualVerify.value = true;
    }
  }, LONG_WAIT_THRESHOLD_MS);

  if (wsUrl) {
    connectWebSocket(wsUrl, sessionId);
  }
  else {
    wsStatus.value = "error";
    showManualVerify.value = true;
  }
}

async function handleVisibilityChange() {
  if (
    document.visibilityState !== "visible"
    || !props.isOpen
    || hasSettled
    || isVerifying.value
  ) {
    return;
  }

  const sessionId = activeSession;
  const wsUrl = paymentInfo.value?.merchantWebSocketUrl;

  // Mobile browsers often suspend WebSockets while switching to a banking app;
  // do a quick status check and reconnect if the socket dropped.
  if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
    try {
      const paid = await checkPaymentStatusOnce();
      if (sessionId === activeSession && paid) {
        handlePaymentSuccess();
        return;
      }
    }
    catch {
      // Ignore silent check errors and fall back to reconnecting WebSocket
    }

    if (sessionId === activeSession && !hasSettled && wsUrl) {
      reconnectAttempts = 0;
      connectWebSocket(wsUrl, sessionId);
    }
  }
}

watch(
  () => [props.isOpen, paymentInfo.value?.qrCode, paymentInfo.value?.merchantWebSocketUrl] as const,
  ([open]) => {
    if (open) {
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
      void initializeModal();
    }
    else {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      // The connection ends at once, resetState runs when the window is fully closed.
      cleanupSession();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  }
  cleanupSession();
});

async function verifyPayment() {
  if (isVerifying.value || hasSettled) {
    return;
  }

  const sessionId = activeSession;
  isVerifying.value = true;
  verifyError.value = null;

  try {
    const paid = await checkPaymentStatusOnce();
    if (sessionId !== activeSession || hasSettled) {
      return;
    }
    if (paid) {
      handlePaymentSuccess();
    }
    else {
      verifyError.value = "Payment not confirmed yet. Please wait a moment and try again.";
    }
  }
  catch (err: unknown) {
    if (sessionId !== activeSession || hasSettled) {
      return;
    }
    verifyError.value = getApiErrorMessage(
      err,
      "Could not verify payment. Please try again.",
    );
  }
  finally {
    if (sessionId === activeSession) {
      isVerifying.value = false;
    }
  }
}

function requestClose() {
  if (hasSettled || isVerifying.value) {
    return;
  }
  showCancelConfirm.value = true;
}

function cancelCloseRequest() {
  showCancelConfirm.value = false;
}

async function confirmClose() {
  if (isCancelling.value)
    return;
  const checkoutCode = checkoutData.value?.checkoutCode;
  if (checkoutCode) {
    isCancelling.value = true;
    try {
      await http.post(API_ENDPOINTS.PAYMENT.CANCEL, { checkoutCode });
    }
    catch (error) {
      console.error("Failed to cancel Fonepay checkout:", error);
      verifyError.value = getApiErrorMessage(error, "Could not cancel the payment session. Please try again.");
      isCancelling.value = false;
      return;
    }
  }
  cleanupSession();
  emit("close");
}
</script>

<template>
  <base-modal
    title=""
    :open="isOpen"
    :modal-width="500"
    :dismissible="false"
    :show-close="!showCancelConfirm && !isVerifying"
    @close="requestClose"
    @closed="resetState"
  >
    <div class="fp-modal">
      <div
        v-if="showCancelConfirm"
        class="fp-confirm-view"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="fp-confirm-title"
      >
        <div class="fp-confirm-icon">
          <UIcon name="i-lucide-alert-triangle" class="w-6 h-6 text-[#a08860]" />
        </div>
        <h3 id="fp-confirm-title" class="fp-confirm-title">
          Cancel Fonepay Payment?
        </h3>
        <p class="fp-confirm-desc">
          <template v-if="wsStatus === 'verified'">
            Your QR code was already scanned. If you completed the payment in your banking app, stay on this screen while we confirm it.
          </template>
          <template v-else>
            If you have already paid in your Fonepay or mobile banking app, stay on this screen so we can confirm your payment.
          </template>
        </p>
        <div
          v-if="verifyError"
          class="fp-error"
          role="alert"
        >
          <UIcon name="i-lucide-alert-circle" class="w-4 h-4 shrink-0" />
          <span>{{ verifyError }}</span>
        </div>
        <div class="fp-confirm-actions">
          <base-button
            class="fp-verify-btn"
            :disabled="isCancelling"
            @click="cancelCloseRequest"
          >
            Continue Waiting
          </base-button>
          <base-button
            variant="outline"
            class="w-full justify-center"
            :disabled="isCancelling"
            @click="confirmClose"
          >
            {{ isCancelling ? "Cancelling…" : "Yes, Cancel Payment" }}
          </base-button>
        </div>
      </div>

      <template v-else>
        <div class="fp-header">
          <div class="fp-logo-box">
            <img
              :src="logoSrc"
              alt="Fonepay"
              class="fp-logo"
            >
          </div>
          <div>
            <h2 class="fp-title">
              Scan &amp; Pay
            </h2>
            <p class="fp-subtitle">
              Secure payment via Fonepay
            </p>
          </div>
        </div>

        <p class="text-sm text-muted-foreground mb-4 text-center px-4">
          Open your mobile banking or Fonepay app and scan the QR code below
          to complete your payment.
        </p>

        <div v-if="checkoutData" class="fp-amount-row">
          <!-- <span class="fp-amount-label">Amount</span> -->
          <span class="fp-amount-value">NPR {{ formatPrice(Number(checkoutData.amount)) }}</span>
        </div>

        <!-- <div class="fp-steps">
        <div v-for="(step, i) in steps" :key="i" class="fp-step">
          <div class="fp-step-icon">
            <UIcon :name="step.icon" class="w-3.5 h-3.5" />
          </div>
          <span class="fp-step-label">{{ step.label }}</span>
          <div v-if="i < steps.length - 1" class="fp-step-line" />
        </div>
      </div> -->

        <div class="fp-body">
          <div class="fp-qr-frame">
            <span class="fp-corner fp-tl" />
            <span class="fp-corner fp-tr" />
            <span class="fp-corner fp-bl" />
            <span class="fp-corner fp-br" />

            <img
              v-if="qrCodeUrl"
              :src="qrCodeUrl"
              alt="Fonepay QR Code"
              class="fp-qr-img"
            >
            <div v-else class="fp-qr-loading">
              <UIcon name="i-lucide-loader-2" class="w-7 h-7 animate-spin" />
              <span>Generating QR…</span>
            </div>
          </div>

          <!-- <p class="fp-hint">
          <UIcon name="i-lucide-info" class="w-3.5 h-3.5 shrink-0 mt-px" />
          Open Fonepay or your mobile banking app, tap <strong>Scan QR</strong>, and complete the payment.
        </p>

        <div class="fp-divider">
          <span>then</span>
        </div>

        <p class="fp-instruction">
          Once you've paid in the app, click the button below to confirm your payment.
        </p> -->

          <div class="fp-status" aria-live="polite">
            <UIcon
              v-if="isVerifying"
              name="i-lucide-loader-2"
              class="w-3.5 h-3.5 animate-spin text-[#a08860] shrink-0"
            />
            <span v-else class="fp-status-dot-wrap">
              <span
                v-if="wsStatus === 'connected' || wsStatus === 'verified'"
                class="fp-status-ping"
                :class="wsStatus === 'verified' ? 'bg-[#a08860]' : 'bg-emerald-400'"
              />
              <span
                class="fp-status-dot"
                :class="{
                  'bg-emerald-500': wsStatus === 'connected',
                  'bg-[#a08860]': wsStatus === 'verified',
                  'bg-amber-500': wsStatus === 'connecting' || wsStatus === 'idle',
                  'bg-red-500': wsStatus === 'error' || wsStatus === 'disconnected',
                }"
              />
            </span>
            <span class="fp-status-text">{{ statusIndicatorText }}</span>
          </div>

          <div v-if="verifyError" class="fp-error">
            <UIcon name="i-lucide-alert-circle" class="w-4 h-4 shrink-0" />
            <span>{{ verifyError }}</span>
          </div>

          <div
            v-if="showManualVerify || verifyError"
            class="fp-fallback"
          >
            <p v-if="isLongWait && !verifyError" class="fp-long-wait-hint">
              Taking longer than expected? If you've already paid, click below to check your status.
            </p>

            <base-button
              id="fonepay-verify-btn"
              class="fp-verify-btn"
              :disabled="isVerifying"
              @click="verifyPayment"
            >
              <span class="fp-btn-inner">
                <UIcon
                  :name="isVerifying ? 'i-lucide-loader-2' : 'i-lucide-check-circle'"
                  class="w-4 h-4"
                  :class="{ 'animate-spin': isVerifying }"
                />
                {{ isVerifying ? "Verifying Payment…" : "I've Completed Payment" }}
              </span>
            </base-button>
          </div>

          <button class="fp-cancel" @click="requestClose">
            Cancel &amp; choose another payment method
          </button>

        <!-- <div class="fp-security">
          <UIcon name="i-lucide-shield-check" class="w-3.5 h-3.5" />
          <span>256-bit SSL encrypted &amp; secured by Fonepay</span>
        </div> -->
        </div>
      </template>
    </div>
  </base-modal>
</template>

<style scoped>
.fp-modal {
  overflow: hidden;
  border-radius: 12px;
  font-family: var(--font-sans, "Inter", sans-serif);
}

.fp-header {
  /* background: linear-gradient(135deg, #161007 0%, #2a1d09 60%, #161007 100%); */
  padding: 1.2rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  text-align: center;
}

:root.dark .fp-header {
  /* background: linear-gradient(135deg, #0c0c0c 0%, #1a1209 60%, #0c0c0c 100%); */
}

.fp-logo-box {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 9px;
  padding: 0.4rem 0.75rem;
  display: flex;
  align-items: center;
  backdrop-filter: blur(4px);
}

.fp-logo {
  height: 30px;
  object-fit: contain;
}

.fp-title {
  font-size: 1.05rem;
  font-weight: 700;
  /* color: #fff; */
  margin: 0 0 0.1rem;
  letter-spacing: -0.01em;
}

.fp-subtitle {
  font-size: 0.68rem;
  /* color: rgba(255, 255, 255, 0.5); */
  margin: 0;
}

.fp-amount-row {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.7rem 1.5rem;
  /* border-bottom: 1px solid var(--color-border); */
  /* background: rgba(160, 136, 96, 0.04); */
}

.fp-amount-label {
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  font-weight: 600;
  color: var(--color-muted-foreground);
}

.fp-amount-value {
  font-size: 1.15rem;
  font-weight: 700;
  color: #a08860;
  font-variant-numeric: tabular-nums;
}

.fp-steps {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 0.85rem 1.5rem;
  border-bottom: 1px solid var(--color-border);
}

.fp-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.28rem;
  flex: 1;
  position: relative;
}

.fp-step-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(160, 136, 96, 0.1);
  border: 1.5px solid rgba(160, 136, 96, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a08860;
  position: relative;
  z-index: 1;
}

.fp-step-label {
  font-size: 0.58rem;
  color: var(--color-muted-foreground);
  text-align: center;
  font-weight: 500;
}

.fp-step-line {
  position: absolute;
  top: 16px;
  left: 50%;
  width: 100%;
  height: 1px;
  background: linear-gradient(90deg, rgba(160, 136, 96, 0.3) 0%, rgba(160, 136, 96, 0.08) 100%);
}

.fp-body {
  padding: 1.4rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.35rem;
}

.fp-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: var(--color-muted-foreground);
  text-align: center;
}

.fp-status-dot-wrap {
  position: relative;
  display: inline-flex;
  width: 10px;
  height: 10px;
  flex-shrink: 0;
}

.fp-status-ping {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  opacity: 0.75;
  animation: fp-ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
}

.fp-status-dot {
  position: relative;
  display: inline-flex;
  width: 10px;
  height: 10px;
  border-radius: 9999px;
}

@keyframes fp-ping {
  75%,
  100% {
    transform: scale(2);
    opacity: 0;
  }
}

.fp-fallback {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.fp-long-wait-hint {
  font-size: 0.72rem;
  color: var(--color-muted-foreground);
  text-align: center;
  line-height: 1.5;
  margin: 0;
}

.fp-qr-frame {
  position: relative;
  width: 250px;
  height: 250px;
  padding: 10px;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.fp-corner {
  position: absolute;
  width: 16px;
  height: 16px;
  border-color: #a08860;
  border-style: solid;
}

.fp-tl {
  top: -1px;
  left: -1px;
  border-width: 2.5px 0 0 2.5px;
  border-radius: 5px 0 0 0;
}
.fp-tr {
  top: -1px;
  right: -1px;
  border-width: 2.5px 2.5px 0 0;
  border-radius: 0 5px 0 0;
}
.fp-bl {
  bottom: -1px;
  left: -1px;
  border-width: 0 0 2.5px 2.5px;
  border-radius: 0 0 0 5px;
}
.fp-br {
  bottom: -1px;
  right: -1px;
  border-width: 0 2.5px 2.5px 0;
  border-radius: 0 0 5px 0;
}

.fp-qr-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 3px;
}

.fp-qr-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  color: #a08860;
  font-size: 0.7rem;
}

.fp-hint {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  font-size: 0.7rem;
  color: var(--color-muted-foreground);
  text-align: center;
  max-width: 280px;
  line-height: 1.55;
}

.fp-hint strong {
  color: var(--color-foreground);
}

.fp-divider {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-muted-foreground);
}

.fp-divider::before,
.fp-divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--color-border);
}

.fp-instruction {
  font-size: 0.76rem;
  color: var(--color-muted-foreground);
  text-align: center;
  line-height: 1.6;
  max-width: 300px;
}

.fp-error {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.22);
  border-radius: 8px;
  padding: 0.55rem 0.8rem;
  font-size: 0.74rem;
  color: #dc2626;
  width: 100%;
  text-align: left;
}

.fp-verify-btn {
  width: 100%;
  padding: 0.85rem 1.5rem;
  background: linear-gradient(135deg, #a08860 0%, #c9ab7f 50%, #a08860 100%);
  background-size: 200% auto;
  color: #fff;
  border: none;
  /* border-radius: 10px; */
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background-position 0.4s ease,
    transform 0.15s,
    box-shadow 0.2s,
    opacity 0.2s;
  box-shadow: 0 4px 16px rgba(160, 136, 96, 0.3);
}

.fp-verify-btn:hover:not(:disabled) {
  background-position: right center;
  transform: translateY(-1px);
  box-shadow: 0 6px 22px rgba(160, 136, 96, 0.42);
}

.fp-verify-btn:active:not(:disabled) {
  transform: translateY(0);
}

.fp-verify-btn:disabled {
  opacity: 0.72;
  cursor: not-allowed;
}

.fp-btn-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
}

.fp-cancel {
  font-size: 0.68rem;
  color: var(--color-muted-foreground);
  background: none;
  border: none;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
  transition: color 0.2s;
  padding: 0;
}

.fp-cancel:hover {
  color: var(--color-foreground);
}

.fp-security {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.65rem;
  color: var(--color-muted-foreground);
  opacity: 0.6;
}

.fp-confirm-view {
  padding: 2rem 1.5rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
}

.fp-confirm-icon {
  width: 52px;
  height: 52px;
  border-radius: 9999px;
  background: rgba(160, 136, 96, 0.12);
  border: 1px solid rgba(160, 136, 96, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.fp-confirm-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0;
  color: var(--color-foreground);
}

.fp-confirm-desc {
  font-size: 0.82rem;
  line-height: 1.6;
  color: var(--color-muted-foreground);
  max-width: 340px;
  margin: 0;
}

.fp-confirm-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
</style>
