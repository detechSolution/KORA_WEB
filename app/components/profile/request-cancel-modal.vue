<script setup lang="ts">
import type { Booking } from "~/data/profile";
import type { RequestCancellationPayload } from "~/types/member";
import { computed, ref, watch } from "vue";
import { formatPrice, formatTime } from "~/utils/format";

type Props = {
  open: boolean;
  booking: Booking;
  loading?: boolean;
};

const props = withDefaults(defineProps<Props>(), {
  loading: false,
});

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", payload: RequestCancellationPayload): void;
}>();

const selectedQuantity = ref(1);
const requestId = ref("");

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();

  // RFC 4122 v4 fallback for environments without crypto.randomUUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

const totalTickets = computed(() =>
  Math.max(1, props.booking.remainingQuantity || 1),
);

const isMultiTicket = computed(() => totalTickets.value > 1);

const modalTitle = computed(() =>
  isMultiTicket.value ? "Cancel Tickets" : "Cancel This Booking?",
);

const bookingContextLine = computed(() => {
  const parts = [
    props.booking.title,
    props.booking.date,
    props.booking.time ? formatTime(props.booking.time) : "",
    props.booking.bookingCode,
  ].filter(Boolean);

  return parts.join(" · ");
});

const remainingAfterCancel = computed(() =>
  Math.max(0, totalTickets.value - selectedQuantity.value),
);

const perTicketPaidAmount = computed(() => {
  if (props.booking.quantity > 0)
    return props.booking.totalAmount / props.booking.quantity;
  return props.booking.unitAmount || 0;
});

const selectedPaidAmount = computed(() =>
  Math.round(perTicketPaidAmount.value * selectedQuantity.value * 100) / 100,
);

const keepButtonLabel = computed(() =>
  isMultiTicket.value ? "KEEP MY TICKETS" : "KEEP MY BOOKING",
);

const confirmButtonLabel = computed(() => {
  if (!isMultiTicket.value)
    return "CANCEL BOOKING";
  if (selectedQuantity.value === totalTickets.value)
    return `CANCEL ALL ${totalTickets.value} TICKETS`;
  if (selectedQuantity.value === 1)
    return "CANCEL 1 TICKET";
  return `CANCEL ${selectedQuantity.value} TICKETS`;
});

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedQuantity.value = 1;
      requestId.value = generateRequestId();
    }
  },
);

function clampQuantity(value: number): number {
  if (!Number.isFinite(value))
    return 1;
  return Math.min(totalTickets.value, Math.max(1, Math.trunc(value)));
}

function decrementQuantity() {
  selectedQuantity.value = clampQuantity(selectedQuantity.value - 1);
}

function incrementQuantity() {
  selectedQuantity.value = clampQuantity(selectedQuantity.value + 1);
}

function handleQuantityInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const parsed = Number(target.value);
  if (Number.isFinite(parsed) && parsed >= 1) {
    selectedQuantity.value = clampQuantity(parsed);
  }
}

function handleQuantityBlur() {
  selectedQuantity.value = clampQuantity(selectedQuantity.value);
}

function handleConfirm() {
  if (props.loading)
    return;

  emit("confirm", {
    requestId: requestId.value || generateRequestId(),
    quantity: isMultiTicket.value ? selectedQuantity.value : 1,
  });
}
</script>

<template>
  <base-modal
    :open="open"
    :title="modalTitle"
    description=""
    :modal-width="500"
    dismissible
    @close="emit('close')"
  >
    <div class="flex flex-col gap-5">
      <!-- Booking Context -->
      <div class="space-y-1 text-sm text-stone-500 dark:text-stone-400">
        <p v-if="bookingContextLine">
          {{ bookingContextLine }}
        </p>
        <p v-if="isMultiTicket">
          You have {{ totalTickets }} tickets in this booking.
        </p>
      </div>

      <!-- Quantity Selector (Multi-ticket only) -->
      <div v-if="isMultiTicket" class="space-y-2.5">
        <label
          for="cancel-ticket-quantity"
          class="block text-sm font-medium text-foreground"
        >
          How many tickets do you want to cancel?
        </label>

        <div class="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Decrease ticket count"
            :disabled="selectedQuantity <= 1 || loading"
            class="w-10 h-10 flex items-center justify-center border border-border rounded-xs bg-white dark:bg-secondary-800 text-foreground hover:border-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            @click="decrementQuantity"
          >
            <UIcon name="i-lucide-minus" class="w-4 h-4" />
          </button>

          <input
            id="cancel-ticket-quantity"
            :value="selectedQuantity"
            type="number"
            :min="1"
            :max="totalTickets"
            :disabled="loading"
            class="w-16 h-10 text-center font-number text-sm border border-border rounded-xs bg-white dark:bg-secondary-800 text-foreground focus:outline-none focus:border-primary-700 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            @input="handleQuantityInput"
            @blur="handleQuantityBlur"
          >

          <button
            type="button"
            aria-label="Increase ticket count"
            :disabled="selectedQuantity >= totalTickets || loading"
            class="w-10 h-10 flex items-center justify-center border border-border rounded-xs bg-white dark:bg-secondary-800 text-foreground hover:border-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            @click="incrementQuantity"
          >
            <UIcon name="i-lucide-plus" class="w-4 h-4" />
          </button>

          <span class="text-sm text-stone-500 dark:text-stone-400 ml-1">
            of {{ totalTickets }}
          </span>
        </div>

        <p class="text-xs text-stone-500 dark:text-stone-400 font-light">
          <template v-if="remainingAfterCancel > 0">
            The other {{ remainingAfterCancel }}
            {{ remainingAfterCancel === 1 ? "ticket stays" : "tickets stay" }}
            booked. To cancel the whole booking, choose {{ totalTickets }}.
          </template>
          <template v-else>
            All {{ totalTickets }} tickets in this booking will be cancelled.
          </template>
        </p>
      </div>

      <!-- Single-ticket Confirmation Copy -->
      <p v-else class="text-sm text-stone-500 dark:text-stone-400 font-light">
        Your reservation will be permanently cancelled. Are you sure you want to
        cancel this booking?
      </p>

      <!-- Price & Cancellation Policy Summary. A free booking has no refund. -->
      <div
        v-if="selectedPaidAmount > 0"
        class="bg-[#EAE6DE]/70 dark:bg-white/5 border border-border/60 rounded-xs p-4 space-y-1.5"
      >
        <div class="flex items-center justify-between gap-4 text-sm">
          <span class="text-foreground">
            Paid for {{ isMultiTicket ? selectedQuantity : 1 }}
            {{ (isMultiTicket ? selectedQuantity : 1) === 1 ? "ticket" : "tickets" }}
          </span>
          <span class="font-number font-medium text-foreground">
            {{ booking.currency }} {{ formatPrice(selectedPaidAmount) }}
          </span>
        </div>
        <p class="text-xs text-stone-500 dark:text-stone-400 font-light">
          Refunds are reviewed by KORA as per our
          <NuxtLink
            to="/policy"
            class="underline text-foreground/80 hover:text-primary-700 transition-colors"
            @click="emit('close')"
          >
            cancellation policy
          </NuxtLink>.
        </p>
      </div>

      <!-- Actions -->
      <div class="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-1">
        <base-button
          variant="outline"
          class="w-full sm:w-auto px-5"
          :disabled="loading"
          @click="emit('close')"
        >
          {{ keepButtonLabel }}
        </base-button>

        <base-button
          variant="solid"
          :loading="loading"
          :disabled="loading"
          class="w-full sm:w-auto px-5"
          @click="handleConfirm"
        >
          {{ confirmButtonLabel }}
        </base-button>
      </div>
    </div>
  </base-modal>
</template>
