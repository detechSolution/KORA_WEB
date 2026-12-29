<script setup lang="ts">
import type { PropType } from "vue";
import type { Session } from "~/types/session";
import { computed, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useNotification } from "~/composables/use-notification";
import { useAuthStore } from "~/stores/auth";
import { useCartStore } from "~/stores/cart";
import { calculatePrice } from "~/utils/helper";
import { getEffectiveDiscount, getMembershipBenefits } from "~/utils/membership";
import { formatSessionLocation } from "~/utils/session";

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  session: {
    type: Object as PropType<Session>,
    required: true,
  },
});

const emit = defineEmits<{
  close: [];
}>();

const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();
const { success } = useNotification();

const quantity = ref(1);

const userDetail = computed(() => authStore.user);
const state = reactive({
  currentUser: {
    fullName: userDetail.value.name || "You",
    phone: userDetail.value.phoneNumber || "",
    email: userDetail.value.email || "",
  },
});

watch(
  () => props.isOpen,
  (open) => {
    if (!open)
      return;
    state.currentUser.fullName = userDetail.value.name || "You";
    state.currentUser.phone = userDetail.value.phoneNumber || "";
    state.currentUser.email = userDetail.value.email || "";
  },
);

// The server sends the session date as YYYY-MM-DD (Nepal date). Use it as it is:
// converting it would give the day before on devices west of UTC.
const sessionDateStr = String(props.session.sessionDate).slice(0, 10);

// Pass the actual session date so discounts are only applied when the
// membership/pass is valid ON THE SERVICE DATE, not just today.
const activeDiscount = computed(() => {
  const type = props.session.type as "class" | "event" | "workshop" | "spa" | "cafe" | "salon";
  return getEffectiveDiscount(type, userDetail.value, sessionDateStr);
});

const discountType = computed(() => {
  if (activeDiscount.value <= 0)
    return null;
  // Determine source: membership or pass
  const memberBenefits = getMembershipBenefits(userDetail.value, sessionDateStr);
  const membershipDiscount = memberBenefits.member[props.session.type as keyof typeof memberBenefits.member] ?? 0;
  return membershipDiscount > 0 ? "Membership Discount" : "Pass Discount";
});

const showDiscount = computed(() => activeDiscount.value > 0);

const singlePricing = computed(() => {
  return calculatePrice({
    price: props.session.price,
    quantity: 1,
    discount: activeDiscount.value,
  });
});

const pricing = computed(() => {
  return calculatePrice({
    price: props.session.price,
    quantity: quantity.value,
    discount: activeDiscount.value,
  });
});

const isEventOrWorkshop = computed(() => {
  return props.session.type === "event" || props.session.type === "workshop";
});

const maxQuantity = computed(() => {
  return props.session.remainingSpots;
});

function incrementQuantity() {
  if (quantity.value < maxQuantity.value) {
    quantity.value++;
  }
}

function decrementQuantity() {
  if (quantity.value > 1) {
    quantity.value--;
  }
}

const bookingItem = computed(() => ({
  referenceId: props.session.id,
  title: props.session.name,
  type: props.session.type,
  unitPrice: singlePricing.value.unitPrice,
  unitPriceAfterDiscount: singlePricing.value.unitPriceAfterDiscount,
  bookingDate: props.session.sessionDate,
  bookingTime: props.session.startTime,
  location: formatSessionLocation(props.session.venue, props.session.venueType),
  venueType: props.session.venueType ?? null,
  image: props.session.bannerUrl,
  visitors: [],
  currentUser: { ...state.currentUser },
  subtotal: singlePricing.value.subtotal,
  discountAmount: singlePricing.value.discountAmount,
  finalPrice: singlePricing.value.finalPrice,
  itemType: "session",
}));

function addToCart() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  for (let i = 0; i < quantity.value; i++) {
    cartStore.addToCart(bookingItem.value);
  }
  success({ message: "Item added to cart successfully!" });
  close();
}

function proceedToCheckout() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  const ids: string[] = [];
  for (let i = 0; i < quantity.value; i++) {
    ids.push(cartStore.addToCart(bookingItem.value));
  }
  cartStore.setCheckoutItemIds(ids);
  router.push("/checkout");
  close();
}

// Runs when the window is fully closed, so nothing changes while it closes.
function reset() {
  quantity.value = 1;
}

function close() {
  emit("close");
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
      <div class="flex flex-col">
        <div class="mb-8">
          <h2 class="text-3xl font-serif text-foreground mb-3">
            Review Your Booking
          </h2>
          <p class="text-xs text-[#A08860]">
            Please check your {{ session.type || "session" }} booking details before confirming
          </p>
        </div>

        <h3 class="text-[10px] font-bold tracking-widest uppercase text-[#A08860] mb-4">
          BOOKING OVERVIEW
        </h3>

        <div class="border-t border-border/40 pt-6">
          <h4 class="font-serif text-lg font-medium text-foreground mb-6">
            Overview
          </h4>

          <div class="flex flex-col gap-4 mb-6">
            <div class="flex justify-between items-center text-sm text-foreground">
              <span>
                {{ session.name }}
              </span>

              <div v-if="isEventOrWorkshop" class="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  class="w-7 h-7 flex items-center justify-center border border-border text-foreground hover:bg-border/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  :disabled="quantity <= 1"
                  @click="decrementQuantity"
                >
                  <UIcon name="i-lucide-minus" class="w-3.5 h-3.5" />
                </button>
                <span class="text-sm font-semibold text-foreground min-w-[1.5rem] text-center">{{ quantity }}</span>
                <button
                  type="button"
                  class="w-7 h-7 flex items-center justify-center border border-border text-foreground hover:bg-border/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  :disabled="quantity >= maxQuantity"
                  @click="incrementQuantity"
                >
                  <UIcon name="i-lucide-plus" class="w-3.5 h-3.5" />
                </button>
              </div>

              <span> NPR {{ formatPrice(pricing.subtotal) }} </span>
            </div>
            <div
              v-if="showDiscount"
              class="flex justify-between text-sm font-normal text-secondary-500 dark:text-secondary-400"
            >
              <h2>{{ discountType }} ({{ activeDiscount }}%)</h2>
              <p>- NPR {{ formatPrice(pricing.discountAmount) }}</p>
            </div>
          </div>

          <div class="flex justify-between items-center border-t border-border/40 pt-4 text-foreground text-xl md:text-2xl">
            <span class="font-serif font-bold"> Total </span>
            <span class="font-serif font-bold">
              NPR <span class="font-number text-md font-normal">{{ formatPrice(pricing.finalPrice) }}</span>
            </span>
          </div>

          <div class="border-b border-border/40 pb-6 mb-8" />
        </div>

        <div class="flex flex-col sm:flex-row justify-end gap-2 mt-auto">
          <div class="flex flex-col sm:flex-row gap-2">
            <base-button
              class="bg-black dark:bg-black hover:bg-black/70"
              @click="addToCart"
            >
              ADD TO CART
            </base-button>

            <base-button @click="proceedToCheckout">
              PROCEED TO CHECKOUT
            </base-button>
          </div>
        </div>
      </div>
    </div>
  </base-modal>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
