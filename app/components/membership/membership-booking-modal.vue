<script setup lang="ts">
import type { PropType } from "vue";
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useNotification } from "~/composables/use-notification";
import { useCartStore } from "~/stores/cart";
import { getNepalDateString } from "~/utils/common";
import { formatDate } from "~/utils/format";

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  membership: {
    type: Object as PropType<any>,
    required: true,
  },
  period: {
    type: String,
    required: true,
  },
  price: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(["close"]);

const router = useRouter();
const cartStore = useCartStore();
const { success } = useNotification();

// Mandatory legal consent: the waiver must be accepted before a membership
// can be added to cart or purchased.
const waiverAccepted = ref(false);
const waiverError = ref(false);

function requireWaiver(): boolean {
  if (waiverAccepted.value) {
    waiverError.value = false;
    return true;
  }
  waiverError.value = true;
  return false;
}

// Membership validity starts on purchase (today) and runs for the option's
// duration, so monthly/yearly/custom all resolve to a concrete date range.
function resolveDurationDays(option: any): number | null {
  if (typeof option?.durationDays === "number" && option.durationDays > 0) {
    return option.durationDays;
  }
  const frequency = String(option?.frequency ?? "").toUpperCase();
  if (frequency === "CUSTOM" && typeof option?.customDays === "number" && option.customDays > 0) {
    return option.customDays;
  }
  if (frequency === "MONTHLY")
    return 30;
  if (frequency === "QUARTERLY")
    return 90;
  if (frequency === "YEARLY")
    return 365;
  return null;
}

const validityStart = computed(() => getNepalDateString());

const validityEnd = computed(() => {
  const days = resolveDurationDays(props.membership.selectedOption);
  if (!days)
    return null;
  const end = new Date(`${getNepalDateString()}T00:00:00`);
  // The start date counts as the first membership day, so the final valid
  // date is duration - 1 days after the start.
  end.setDate(end.getDate() + days - 1);
  return formatDate(end, "YYYY-MM-DD");
});

// The price comes as "NPR 1,000", the overview adds "NPR" itself.
const amount = computed(() => props.price.replace(/^NPR\s*/i, ""));

const membershipItem = computed(() => ({
  referenceId: props.membership.selectedOption.id,
  membershipPlanId: props.membership.selectedOption.membershipPlanId,
  title: props.membership.name,
  frequency: props.membership.selectedOption.frequency,
  price: props.membership.selectedOption.price,
  finalPrice: props.membership.selectedOption.price,
  itemType: "membership",
  type: "membership",
  memberBenefit: props.membership.selectedOption.memberBenefit,
  bookingDate: validityStart.value,
  ...(validityEnd.value ? { validTo: validityEnd.value } : {}),
  waiverAcceptedAt: new Date().toISOString(),
}));

// Runs when the window is fully closed, so nothing changes while it closes.
function reset() {
  waiverAccepted.value = false;
  waiverError.value = false;
}

function close() {
  emit("close");
}

function addToCart() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  if (!requireWaiver())
    return;
  cartStore.addToCart(membershipItem.value);
  success({ message: "Item added to cart successfully!" });
  close();
}

function proceedToCheckout() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  if (!requireWaiver())
    return;
  cartStore.setCheckoutItemIds([cartStore.addToCart(membershipItem.value)]);
  close();
  router.push("/checkout");
}
</script>

<template>
  <base-modal
    title=""
    :open="isOpen"
    :modal-width="700"
    modal-max-height="90vh"
    :dismissible="true"
    class="dark:bg-nirvana-mist"
    @close="close"
    @closed="reset"
  >
    <div class="p-4 md:p-6">
      <div class="mb-8 mt-4">
        <h2 class="text-3xl font-serif text-foreground mb-2">
          Purchase Membership
        </h2>
        <p class="text-xs text-[#A08860]">
          Begin your metamorphosis
        </p>
      </div>

      <base-booking-summary
        :title="`${membership.name} - ${period}`"
        :price="amount"
        :total="amount"
      />

      <MembershipWaiverConsent
        v-model="waiverAccepted"
        :show-error="waiverError"
        class="mt-5"
      />

      <base-booking-actions
        :sticky="false"
        :show-back="false"
        @add-to-cart="addToCart"
        @checkout="proceedToCheckout"
      />
    </div>
  </base-modal>
</template>
