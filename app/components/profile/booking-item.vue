<script setup lang="ts">
import type { Booking } from "~/data/profile";
import type { RequestCancellationPayload } from "~/types/member";
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useNotification } from "~/composables/use-notification";
import { useMemberStore } from "~/stores/member";
import { getApiErrorMessage } from "~/utils/error";
import { formatTime } from "~/utils/format";
import { getSessionPath } from "~/utils/session";

const props = defineProps<{
  booking: Booking;
  activeTab: string;
}>();

const emit = defineEmits(["fetchBookings", "fetchDashboardData"]);

const router = useRouter();
const { success, error: showError } = useNotification();
const memberStore = useMemberStore();

const isCancelRequestModalOpen = ref(false);
const loadingCancelRequest = ref(false);

const isCancelledTab = computed(
  () => props.activeTab.toUpperCase() === "CANCELED",
);

const canShowBookingActions = computed(() =>
  ["today", "upcoming"].includes(props.activeTab.toLowerCase()),
);

const normalizedType = computed(() =>
  String(props.booking.itemType).toLowerCase(),
);

const cutoffHours = computed<number | null>(() => {
  const type = normalizedType.value;
  if (type === "spa")
    return 24;
  // The API groups class, event, and workshop bookings under "session".
  if (["session", "class", "event", "workshop"].includes(type))
    return 5;
  return null;
});

const bookingStartTimestamp = computed<number>(() => {
  if (props.booking.scheduledAt) {
    const parsed = Date.parse(props.booking.scheduledAt);
    if (Number.isFinite(parsed))
      return parsed;
  }

  const { bookingDate, time } = props.booking;
  if (!bookingDate || !time)
    return Number.NaN;

  // Booking dates and times are stored in Nepal time (UTC+05:45).
  return Date.parse(`${bookingDate.slice(0, 10)}T${time}+05:45`);
});

const msUntilStart = computed(() => bookingStartTimestamp.value - Date.now());

const isCancellableType = computed(
  () => cutoffHours.value !== null && props.booking.remainingQuantity > 0,
);

const canRequestCancellation = computed(() => {
  if (!isCancellableType.value || cutoffHours.value === null)
    return false;
  if (!Number.isFinite(bookingStartTimestamp.value))
    return false;

  return msUntilStart.value >= cutoffHours.value * 60 * 60 * 1000;
});

const isWithinCancellationCutoff = computed(() => {
  if (!canShowBookingActions.value || !isCancellableType.value)
    return false;
  if (!Number.isFinite(bookingStartTimestamp.value) || cutoffHours.value === null)
    return false;

  return msUntilStart.value < cutoffHours.value * 60 * 60 * 1000;
});

const isTodayBooking = computed(() => {
  if (props.activeTab.toUpperCase() === "TODAY")
    return true;
  if (!props.booking.bookingDate)
    return false;

  const todayInNepal = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return props.booking.bookingDate.slice(0, 10) === todayInNepal;
});

const badgeClass = computed(() => {
  const type = normalizedType.value;
  if (["session", "class", "event", "workshop"].includes(type))
    return "bg-[#3D1E62] text-[#D8B4FE]";
  if (type === "spa")
    return "bg-[#1B3B36] text-[#6EE7B7]";
  if (type === "passes" || type === "pass")
    return "bg-[#1E3A8A] text-[#93C5FD]";
  return "bg-stone-800 text-stone-300";
});

const displayTicketCount = computed(() => {
  if (isCancelledTab.value) {
    return props.booking.quantityCancelled > 0
      ? props.booking.quantityCancelled
      : props.booking.quantity;
  }
  return props.booking.remainingQuantity;
});

const showTicketBadge = computed(() => {
  if (props.booking.type === "Pass")
    return false;
  if (isCancelledTab.value)
    return displayTicketCount.value > 1 || props.booking.remainingQuantity > 0;
  return displayTicketCount.value > 1 || props.booking.quantityCancelled > 0;
});

const showCancelledBadge = computed(
  () => !isCancelledTab.value && props.booking.quantityCancelled > 0,
);

const ticketBadgeText = computed(() =>
  `${displayTicketCount.value} ${displayTicketCount.value === 1 ? "ticket" : "tickets"}`,
);

const metadataLine = computed(() => {
  if (props.booking.type === "Pass") {
    return [props.booking.description, props.booking.bookingCode]
      .filter(Boolean)
      .join(" · ");
  }

  const parts: string[] = [];
  if (isTodayBooking.value && isWithinCancellationCutoff.value) {
    parts.push("Today");
  }
  else if (props.booking.date) {
    parts.push(props.booking.date);
  }

  if (props.booking.time)
    parts.push(formatTime(props.booking.time));

  if (props.booking.bookingCode && !(isWithinCancellationCutoff.value && msUntilStart.value > 0))
    parts.push(props.booking.bookingCode);

  if (isCancelledTab.value && props.booking.remainingQuantity > 0) {
    const remaining = props.booking.remainingQuantity;
    parts.push(`${remaining} ${remaining === 1 ? "ticket" : "tickets"} still booked`);
  }
  else if (isWithinCancellationCutoff.value && msUntilStart.value > 0 && cutoffHours.value) {
    parts.push(`starts in less than ${cutoffHours.value} hours`);
  }

  return parts.join(" · ");
});

const cancelButtonLabel = computed(() =>
  props.booking.remainingQuantity > 1 ? "CANCEL TICKETS" : "CANCEL",
);

const cancellationNoticeText = computed(() => {
  if (!isWithinCancellationCutoff.value)
    return "";
  if (msUntilStart.value <= 0)
    return "Online cancellation is closed once the session has started. Please contact reception.";
  return "Online cancellation closes 5 hours before the start (24 hours for spa). Please contact reception.";
});

function handleViewDetail(booking: Booking) {
  const type = String(booking.itemType).toLowerCase();
  if (type === "spa") {
    router.push({ path: "/spa" });
  }
  else if (["session", "class", "event", "workshop"].includes(type)) {
    if (!booking.productId)
      return;

    router.push({ path: getSessionPath(booking.title, booking.productId) });
  }
  else if (type === "passes" || type === "pass") {
    router.push({ path: "/membership" });
  }
}

async function handleCancelRequest(payload: RequestCancellationPayload) {
  if (!props.booking || !canRequestCancellation.value)
    return;

  try {
    loadingCancelRequest.value = true;

    const bookingId = props.booking.bookingId ?? props.booking.id;
    const itemId = props.booking.id;
    await memberStore.requestBookingCancellation(bookingId, itemId, payload);

    success({ message: "Cancellation requested successfully" });

    emit("fetchBookings");
    emit("fetchDashboardData");
  }
  catch (err: unknown) {
    showError({
      message: getApiErrorMessage(
        err,
        "Failed to request booking cancellation",
      ),
    });
  }
  finally {
    loadingCancelRequest.value = false;
    isCancelRequestModalOpen.value = false;
  }
}
</script>

<template>
  <div
    class="flex flex-col sm:flex-row justify-between py-6 border-b border-border gap-4 sm:gap-6 group transition-colors"
  >
    <!-- Left side: Title, badges, metadata, notice -->
    <div class="flex flex-col justify-center min-w-0">
      <!-- Title and Badges -->
      <div class="flex flex-wrap items-center gap-2.5 mb-2">
        <h4 class="font-serif text-xl text-foreground font-normal">
          {{ booking.title }}
        </h4>
        <span
          class="px-2.5 py-0.5 text-[11px] font-semibold rounded-sm capitalize"
          :class="badgeClass"
        >
          {{ booking.itemType }}
        </span>
        <span
          v-if="showTicketBadge"
          class="px-2.5 py-0.5 text-[11px] font-medium rounded-sm bg-stone-200/70 dark:bg-white/10 text-foreground/80"
        >
          {{ ticketBadgeText }}
        </span>
        <span
          v-if="showCancelledBadge"
          class="px-2.5 py-0.5 text-[11px] font-medium rounded-sm border border-border text-stone-500 dark:text-stone-400"
        >
          {{ booking.quantityCancelled }} cancelled
        </span>
      </div>

      <!-- Date / Time / Booking Code / Remaining info -->
      <div
        v-if="metadataLine"
        class="text-xs text-stone-500 dark:text-stone-400 font-light"
      >
        {{ metadataLine }}
      </div>

      <!-- Cutoff Window Notice -->
      <p
        v-if="cancellationNoticeText"
        class="mt-1.5 text-xs text-stone-500 dark:text-stone-400 font-light"
      >
        {{ cancellationNoticeText }}
      </p>
    </div>

    <!-- Right side: Price & Actions -->
    <div
      class="flex flex-row sm:flex-col lg:flex-row items-center sm:items-end lg:items-center justify-between sm:justify-center gap-4 shrink-0"
    >
      <div class="font-number text-lg sm:text-xl text-[#B59A6D] whitespace-nowrap">
        {{ booking.price }}
      </div>

      <div
        v-if="canShowBookingActions"
        class="flex items-center gap-2.5"
      >
        <base-button
          v-if="isCancellableType"
          variant="outline"
          :disabled="!canRequestCancellation"
          class="h-8 sm:h-9 px-4 text-xs font-medium bg-transparent text-red-700 dark:text-red-500 border-red-700 dark:border-red-700 ring-none dark:hover:text-red-400 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent whitespace-nowrap"
          @click="isCancelRequestModalOpen = true"
        >
          {{ cancelButtonLabel }}
        </base-button>

        <base-button
          v-if="booking.type !== 'Pass'"
          variant="outline"
          class="h-8 sm:h-9 px-4 text-xs font-medium whitespace-nowrap"
          @click="handleViewDetail(booking)"
        >
          VIEW
          <UIcon name="i-lucide-arrow-up-right" class="w-3.5 h-3.5" />
        </base-button>
      </div>
    </div>
  </div>

  <profile-request-cancel-modal
    :open="isCancelRequestModalOpen"
    :booking="booking"
    :loading="loadingCancelRequest"
    @close="isCancelRequestModalOpen = false"
    @confirm="handleCancelRequest"
  />
</template>

<style scoped></style>
