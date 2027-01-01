<script setup lang="ts">
import type { PaymentProvider } from "~/types/payment";
import { computed, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useNotification } from "~/composables/use-notification";
import { usePayment } from "~/composables/use-payment";
import { useAuthStore } from "~/stores/auth";
import { useCartStore } from "~/stores/cart";
import { useCheckoutStore } from "~/stores/checkout";
import { usePaymentStore } from "~/stores/payment";
import { getCartItemBadge, getCartItemPlace } from "~/utils/cart";
import { getApiErrorMessage } from "~/utils/error";

definePageMeta({
  layout: "default",
});

useSeoMeta({
  title: "Kora | Checkout",
});

const authStore = useAuthStore();
const cartStore = useCartStore();
const checkoutStore = useCheckoutStore();
const paymentStore = usePaymentStore();
const router = useRouter();
const { loading, payNow } = usePayment();
const { error: showError } = useNotification();

const cartItems = computed(() => cartStore.cartItems);

// Coming from a booking window: tick only what was just booked.
// Opened from the cart (or no information): tick everything.
function getDefaultSelection(): string[] {
  const all = cartItems.value.map(item => item.cartId);
  const justBooked = cartStore.checkoutItemIds.filter(id => all.includes(id));
  return justBooked.length > 0 ? justBooked : all;
}

const selectedItemIds = ref<string[]>(getDefaultSelection());

// A removed item must not stay selected.
watch(cartItems, (items) => {
  selectedItemIds.value = selectedItemIds.value.filter(id =>
    items.some(item => item.cartId === id),
  );
});

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");
const logoSrc = computed(() =>
  isDark.value
    ? "/images/logo/fonepay_dark.png"
    : "/images/logo/fonepay_white.png",
);

const freeze = computed(() => authStore.user.membershipFreeze);
const hasBookingDuringFreeze = computed(() => {
  if (!authStore.isAuthenticated || !freeze.value?.startsOn || !freeze.value.endsOn)
    return false;
  const startsOn = freeze.value.startsOn.slice(0, 10);
  const endsOn = freeze.value.endsOn.slice(0, 10);
  return cartItems.value
    .filter(item => selectedItemIds.value.includes(item.cartId))
    .some((item) => {
      if (item.isGift || !item.bookingDate)
        return false;
      const date = String(item.bookingDate).slice(0, 10);
      return date >= startsOn && date <= endsOn;
    });
});

const isAllSelected = computed({
  get() {
    return (
      cartItems.value.length > 0
      && selectedItemIds.value.length === cartItems.value.length
    );
  },
  set(val: boolean) {
    if (val) {
      selectedItemIds.value = cartItems.value.map(item => item.cartId);
    }
    else {
      selectedItemIds.value = [];
    }
  },
});

const subtotal = computed(() => {
  return cartItems.value
    .filter(item => selectedItemIds.value.includes(item.cartId))
    .reduce((total, item) => total + (Number(item.finalPrice) || 0), 0);
});

const step = ref(1);
// const inputPromoCode = ref("");
// Fonepay is preselected, as before.
const paymentMethod = ref<PaymentProvider | null>("fonepay");
const isRemoveItemModalOpen = ref(false);
const selectedItemId = ref<string | "">("");
const isFonepayModalOpen = ref(false);
const isCybersourceModalOpen = ref(false);
const cybersourceCheckout = computed(() => paymentStore.checkout);
const isUnfreezeModalOpen = ref(false);
const acceptedFreezeRelease = ref(false);

const discountValue = computed(() => {
  if (!cartStore.discountAmount) {
    return 0;
  }

  if (cartStore.discountType === "percent") {
    return (subtotal.value * cartStore.discountAmount) / 100;
  }

  return cartStore.discountAmount;
});

const totalPrice = computed(() => {
  return Math.max(0, subtotal.value - discountValue.value);
});

watch(
  totalPrice,
  (newPrice) => {
    if (newPrice === 0) {
      paymentMethod.value = "fonepay";
    }
  },
  { immediate: true },
);

// Count the total number of items in the cart, including visitors for each item
const totalItems = computed(() =>
  cartItems.value
    .filter(item => selectedItemIds.value.includes(item.cartId))
    .reduce((total, item) => {
      const visitorsCount
        = item.visitors?.length > 0 ? item.visitors.length : 1;

      return total + visitorsCount;
    }, 0),
);

// async function handleApplyPromo() {
//   if (inputPromoCode.value.trim()) {
//     await cartStore.applyPromoCode(inputPromoCode.value.trim());
//   }
// }

// function handleRemovePromo() {
//   cartStore.removePromoCode();
//   inputPromoCode.value = "";
// }

function openRemoveModal(id: string) {
  selectedItemId.value = id;
  isRemoveItemModalOpen.value = true;
}

function handleRemoveItem() {
  if (selectedItemId.value !== "") {
    cartStore.removeItem(selectedItemId.value);
  }

  isRemoveItemModalOpen.value = false;
  selectedItemId.value = "";
}

function goBack() {
  step.value = 1;
}

async function handlePayNowClick() {
  if (selectedItemIds.value.length === 0) {
    showError({
      message: "Please select item(s)",
    });
    return;
  }

  if (step.value === 1 && totalPrice.value > 0) {
    step.value = 2;
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }
  else {
    if (hasBookingDuringFreeze.value && !acceptedFreezeRelease.value) {
      isUnfreezeModalOpen.value = true;
      return;
    }
    if (totalPrice.value > 0 && !paymentMethod.value) {
      showError({
        message: "Please select a payment method to proceed.",
      });
      return;
    }

    try {
      sessionStorage.setItem(
        "pendingPaymentItemIds",
        JSON.stringify(selectedItemIds.value),
      );
      sessionStorage.setItem(
        "pendingMembershipFreezeRelease",
        acceptedFreezeRelease.value ? "true" : "false",
      );
      const payload = {
        provider: paymentMethod.value === "card" ? "cybersource" : paymentMethod.value,
        items: cartItems.value
          .filter(item => selectedItemIds.value.includes(item.cartId))
          .map(item => ({
            itemType: item.itemType,

            referenceId: item.referenceId,

            ...(item.isGift && {
              isGift: true,
              giftRecipient: {
                fullName: item.recipient.fullName,
                phoneNumber: item.recipient.phone?.trim() || null,
                email: item.recipient.email,
              },
            }),

            ...(item.itemType === "pass" && {
              bookingDate: item.bookingDate,
            }),

            ...(item.itemType === "spa" && {
              bookingDate: item.bookingDate,
              bookingTime: item.bookingTime,
              roomType: item.roomPreference,
            }),

            ...(item.visitors?.length && {
              visitors: item.visitors.map((visitor: any) => ({
                fullName: visitor.fullName,
                phoneNumber: visitor.phone || "",
                email: visitor.email,
              })),
            }),
          })),

        // promoCode: cartStore.promoCode,
      };

      await payNow(payload).then((signal) => {
        if (signal === "qr_modal") {
          isFonepayModalOpen.value = true;
        }
        else if (signal === "cybersource_modal") {
          isCybersourceModalOpen.value = true;
        }
      });
      // A cancelled/failed payment must not carry an accepted release forward.
      // The success page consumes this only after the provider verifies payment.
    }
    catch (error) {
      sessionStorage.removeItem("pendingMembershipFreezeRelease");
      console.error("Payment failed:", error);
      const message = getApiErrorMessage(
        error,
        "Something went wrong. Please try again.",
      );
      showError({ message });
    }
  }
}

async function handleCybersourcePaid(checkoutCode: string, verification: unknown) {
  checkoutStore.recordVerifiedPayment(checkoutCode, verification, {
    amount: paymentStore.checkout?.amount,
    holdExpiresAt: paymentStore.checkout?.holdExpiresAt,
  });
  // Keep the card window open until the success page is there. Otherwise the
  // customer sees the checkout with the full cart again, right after paying.
  try {
    await router.push({
      path: "/checkout/success",
      query: { checkout_code: checkoutCode },
    });
  }
  finally {
    isCybersourceModalOpen.value = false;
  }
}

function handleCybersourceDeclined() {
  isCybersourceModalOpen.value = false;
  showError({ message: "Your card payment was declined. Please try another payment method." });
}

function acceptFreezeRelease() {
  acceptedFreezeRelease.value = true;
  isUnfreezeModalOpen.value = false;
  void handlePayNowClick();
}

function cancelFreezeRelease() {
  acceptedFreezeRelease.value = false;
  isUnfreezeModalOpen.value = false;
}

onUnmounted(() => {
  cartStore.removePromoCode();
});
</script>

<template>
  <div
    class="bg-background dark:bg-secondary-900 min-h-screen text-foreground pb-20"
  >
    <div class="max-w-400 mx-auto">
      <!-- Header Section -->
      <ClassHeader
        title="Checkout"
        label="Complete your booking"
        class="pt-6"
      />

      <div
        v-if="cartItems.length > 0"
        class="grid grid-cols-1 lg:grid-cols-5 gap-x-12 gap-y-12 lg:gap-x-16 px-4 md:px-8 lg:px-12"
      >
        <!-- Left Column: Form / Payment -->
        <div class="col-span-5 lg:col-span-3 flex flex-col gap-8">
          <Transition name="fade" mode="out-in">
            <div
              v-if="step === 1"
              class="border border-border rounded-xs bg-card p-6 lg:p-8"
            >
              <div
                class="flex items-center justify-between border-b border-border/10 pb-6 mb-6"
              >
                <div class="flex items-center gap-3">
                  <UIcon
                    name="i-lucide-shopping-bag"
                    class="w-4 h-4 text-[#B59A6D]"
                  />
                  <span class="text-sm text-[#B59A6D] font-bold uppercase">
                    ORDER SUMMARY
                  </span>
                </div>
                <div class="flex items-center gap-2">
                  <UCheckbox id="selectAll" v-model="isAllSelected" />
                  <label
                    for="selectAll"
                    class="text-xs text-muted-foreground cursor-pointer select-none"
                  >
                    Select All
                  </label>
                </div>
              </div>

              <!-- Order Items -->
              <div class="flex flex-col gap-6">
                <div
                  v-for="item in cartItems"
                  :key="item.cartId"
                  class="flex gap-4 pb-6 border-b border-border"
                >
                  <div class="pt-1 shrink-0">
                    <UCheckbox
                      :model-value="selectedItemIds.includes(item.cartId)"
                      @update:model-value="
                        (checked) => {
                          if (checked) {
                            selectedItemIds.push(item.cartId);
                          }
                          else {
                            selectedItemIds = selectedItemIds.filter(
                              (id) => id !== item.cartId,
                            );
                          }
                        }
                      "
                    />
                  </div>
                  <!-- Item Details -->
                  <div class="flex-1 flex flex-col">
                    <span
                      v-if="item.bookingFor === 'visitor'"
                      class="text-[10px] uppercase text-primary-700"
                    >
                      {{ "Guest" }}
                    </span>
                    <div class="flex justify-between items-start gap-4 mb-2">
                      <div class="flex flex-wrap items-center gap-2">
                        <h4
                          class="text-2xl font-semibold font-serif text-foreground"
                        >
                          {{ item.title }}
                          <!-- <br> -->
                          <!-- <span v-if="item.itemType === 'session' || item.itemType === 'spa'">
                            (<span class="text-2xl font-semibold">{{
                              item.visitors?.length > 0
                                ? item.visitors.length
                                : 1
                            }}
                              x
                              {{
                                formatPrice(item.unitPriceAfterDiscount)
                              }}</span>)
                          </span> -->
                        </h4>
                        <span
                          v-if="getCartItemBadge(item)"
                          class="text-[10px] px-1.5 py-0.5 font-medium tracking-wide capitalize"
                          :class="getCartItemBadge(item)?.className"
                        >
                          {{ getCartItemBadge(item)?.label }}
                        </span>
                        <span
                          v-if="item.isGift"
                          class="inline-flex items-center gap-1 text-[10px] font-medium tracking-wide text-primary-700"
                        >
                          <UIcon name="i-lucide-gift" class="w-3.5 h-3.5" />
                          GIFT
                        </span>
                      </div>
                      <div class="shrink-0">
                        <span class="text-2xl font-number text-[#B59A6D]">{{
                          item.finalPrice > 0
                            ? `NPR ${formatPrice(item.finalPrice)}`
                            : "Free"
                        }}</span>
                      </div>
                    </div>

                    <p
                      v-if="item.isGift && item.recipient?.fullName"
                      class="mb-2 text-xs text-muted-foreground break-words"
                    >
                      Gift for <span class="font-semibold text-foreground">{{ item.recipient.fullName }}</span>
                      <template v-if="item.recipient.email">
                        · {{ item.recipient.email }}
                      </template>
                    </p>

                    <div class="mt-auto flex items-center justify-between gap-3">
                      <div class="flex flex-wrap gap-1.5">
                        <div
                          v-if="item.bookingDate"
                          class="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                          <UIcon name="i-lucide-calendar" class="w-3 h-3" />
                          <span>{{ formatDate(item.bookingDate) }}</span>
                          <span
                            v-if="item.itemType === 'membership' && item.validTo"
                          >– {{ formatDate(item.validTo) }}</span>
                        </div>
                        <div
                          v-if="item.bookingTime"
                          class="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                          <UIcon name="i-lucide-clock" class="w-3 h-3" />
                          <span>{{ formatTime(item.bookingTime) }}</span>
                        </div>
                        <div
                          v-if="getCartItemPlace(item)"
                          class="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                          <UIcon name="i-lucide-map-pin" class="w-3 h-3" />
                          <span>{{ getCartItemPlace(item) }}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        class="-my-2 -mr-2.5 flex size-9 shrink-0 items-center justify-center rounded-sm text-destructive transition-colors hover:cursor-pointer hover:bg-destructive/10"
                        aria-label="Remove item"
                        @click="openRemoveModal(item.cartId)"
                      >
                        <UIcon name="i-lucide-trash-2" class="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Step 2: Payment Method -->
            <div
              v-else
              key="step2"
              class="flex flex-col w-full"
            >
              <div
                class="dark:bg-[#212121] border border-border p-6 flex items-center gap-3"
              >
                <UIcon name="i-lucide-wallet" class="w-4 h-4 text-[#B59A6D]" />
                <span
                  class="text-[10px] text-[#B59A6D] font-bold tracking-widest uppercase"
                >
                  CHOOSE A PAYMENT METHOD
                </span>
              </div>

              <!-- Payment Options – selectable tiles -->
              <div
                class="dark:bg-[#212121] border border-t-0 border-border p-6 lg:p-8"
              >
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- Fonepay tile -->
                  <button
                    type="button"
                    class="group relative flex flex-col items-start gap-3 border p-5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                    :class="
                      paymentMethod === 'fonepay'
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/40 bg-card'
                    "
                    @click="paymentMethod = 'fonepay'"
                  >
                    <!-- Selection indicator -->
                    <span
                      class="absolute right-4 top-4 flex size-5 items-center justify-center rounded-full border-2 transition-colors"
                      :class="
                        paymentMethod === 'fonepay'
                          ? 'border-primary bg-primary'
                          : 'border-border/60 bg-transparent'
                      "
                    >
                      <UIcon
                        v-if="paymentMethod === 'fonepay'"
                        name="i-lucide-check"
                        class="size-3 text-primary-foreground"
                      />
                    </span>

                    <!-- Logo -->
                    <div class="h-8 flex items-center">
                      <img
                        :src="logoSrc"
                        alt="Fonepay"
                        class="h-7 w-auto object-contain"
                      >
                    </div>

                    <!-- Description -->
                    <div>
                      <p class="text-sm font-semibold text-foreground">
                        QR Payment
                      </p>
                      <p class="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                        Scan via any Nepali mobile banking or wallet app
                      </p>
                    </div>
                  </button>

                  <!-- Card tile -->
                  <button
                    type="button"
                    class="group relative flex flex-col items-start gap-3 border p-5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-primary"
                    :class="
                      paymentMethod === 'card'
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/40 bg-card'
                    "
                    @click="paymentMethod = 'card'"
                  >
                    <!-- Selection indicator -->
                    <span
                      class="absolute right-4 top-4 flex size-5 items-center justify-center rounded-full border-2 transition-colors"
                      :class="
                        paymentMethod === 'card'
                          ? 'border-primary bg-primary'
                          : 'border-border/60 bg-transparent'
                      "
                    >
                      <UIcon
                        v-if="paymentMethod === 'card'"
                        name="i-lucide-check"
                        class="size-3 text-primary-foreground"
                      />
                    </span>

                    <!-- Card icon + scheme badges -->
                    <div class="flex items-center gap-2.5">
                      <UIcon
                        name="i-lucide-credit-card"
                        class="size-7 text-foreground/80"
                      />
                      <span class="inline-flex items-center gap-1">
                        <span class="rounded-sm bg-[#1a1f71] px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white uppercase">VISA</span>
                        <span class="rounded-sm bg-[#eb001b] px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white uppercase">MC</span>
                        <span class="rounded-sm bg-[#2e77bc] px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white uppercase">AMEX</span>
                      </span>
                    </div>

                    <!-- Description -->
                    <div>
                      <p class="text-sm font-semibold text-foreground">
                        Credit / Debit Card
                      </p>
                      <p class="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                        International &amp; local cards via CyberSource
                      </p>
                    </div>
                  </button>
                </div>

                <!-- CyberSource security notice when card is selected -->
                <Transition name="fade">
                  <div
                    v-if="paymentMethod === 'card'"
                    class="mt-5 flex items-start gap-3 border border-primary/20 bg-primary/5 p-4"
                  >
                    <UIcon name="i-lucide-shield-check" class="mt-0.5 size-5 shrink-0 text-primary-700" />
                    <div>
                      <p class="text-sm font-medium text-foreground">
                        PCI-DSS Compliant · 256-bit Encrypted
                      </p>
                      <p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Your card details are entered directly in CyberSource's secure hosted form. KORA never receives or stores your card number or CVV.
                      </p>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>
          </Transition>
        </div>

        <!-- Right Column: Order Summary -->
        <div
          class="sticky bottom-0 lg:shadow-none bg-background dark:bg-secondary-900 lg:top-30 lg:self-start col-span-5 lg:col-span-2 h-fit flex flex-col gap-4"
        >
          <div class="flex flex-col gap-9 bg-card p-8 border border-border">
            <p class="text-sm font-semibold uppercase text-primary-700">
              PAYMENT OVERVIEW
            </p>
            <div key="step1" class="flex flex-col w-full">
              <!-- Promo Code -->
              <div class="border-y border-border flex flex-col gap-3 p-4">
                <div
                  class="text-sm text-secondary dark:text-white font-normal flex justify-between"
                >
                  <h2>Items Count ({{ totalItems }} item{{ totalItems > 1 ? 's' : '' }})</h2>
                  <p>NPR {{ formatPrice(subtotal) }}</p>
                </div>
                <!-- <div
                v-if="discountValue > 0"
                class="text-sm text-secondary-500 dark:text-secondary-400 font-normal flex justify-between border-b border-border pb-2"
              >
                <h2>
                  Promo Discount
                  <span v-if="cartStore.promoCode">
                    ({{ cartStore.promoCode }})
                  </span>
                </h2>

                <p v-if="cartStore.discountType === 'percent'">
                  - {{ cartStore.discountAmount }}%
                </p>

                <p v-else>
                  - NPR {{ formatPrice(discountValue) }}
                </p>
              </div> -->

                <div
                  class="text-2xl text-secondary dark:text-white font-normal flex justify-between pt-1 font-serif"
                >
                  <h2 class="font-bold">
                    Total
                  </h2>
                  <p class="font-bold text-primary font-number">
                    NPR {{ formatPrice(totalPrice) }}
                  </p>
                </div>
              </div>

              <!-- Commented for now as it can be needed later -->
              <!-- <div class="flex flex-col gap-2 w-full mt-9">
              <div class="flex items-end w-full gap-4">
                <div class="flex-1">
                  <base-input
                    v-model="inputPromoCode"
                    name="promoCode"
                    label="PROMO CODE"
                    placeholder="e.g KORA20"
                    type="text"
                    :disabled="
                      cartStore.isApplyingPromo || cartStore.promoCode !== null
                    "
                    @keyup.enter="handleApplyPromo"
                  />
                </div>
                <base-button
                  v-if="!cartStore.promoCode"
                  :disabled="!inputPromoCode || cartStore.isApplyingPromo"
                  @click="handleApplyPromo"
                >
                  <span v-if="cartStore.isApplyingPromo">APPLYING...</span>
                  <span v-else>APPLY</span>
                </base-button>
                <base-button
                  v-else
                  variant="outline"
                  class=""
                  @click="handleRemovePromo"
                >
                  REMOVE
                </base-button>
              </div>
              <p v-if="cartStore.isPromoValid" class="text-xs text-emerald-500">
                Promo code applied successfully!
              </p>
              <p v-else class="text-xs text-red-500">
                {{ cartStore.promoError }}
              </p>
            </div> -->
            </div>
            <p class="mt-2 text-xs text-secondary-400 hidden sm:block">
              Completing this payment confirms your agreement to our
              <NuxtLink
                to="/policy"
                target="_blank"
                rel="noopener"
                class="font-semibold text-primary-700 underline underline-offset-2 hover:text-primary"
                @click.stop
              >
                Terms & Policy
              </NuxtLink>
              and the
              <NuxtLink
                to="/waiver"
                target="_blank"
                rel="noopener"
                class="font-semibold text-primary-700 underline underline-offset-2 hover:text-primary"
                @click.stop
              >
                Medical &amp; Liability Waiver
              </NuxtLink>.
            </p>
          </div>

          <div
            class="flex"
            :class="step === 2 ? 'justify-between' : 'justify-end'"
          >
            <base-button
              v-if="step === 2"
              variant="outline"
              leading-icon="i-lucide-arrow-left"
              class="uppercase text-[11px] tracking-widest font-bold px-8 rounded-none border-border hover:border-primary-700"
              @click="goBack"
            >
              GO BACK
            </base-button>

            <base-button
              leading-icon="i-lucide-lock"
              class="uppercase self-end flex tracking-widest font-bold px-8 rounded-none"
              :class="{ 'w-full sm:w-auto': step !== 2 }"
              :loading="loading"
              @click="handlePayNowClick"
            >
              {{
                totalPrice === 0 && totalPrice !== undefined
                  ? "CONFIRM BOOKING"
                  : "PAY SECURELY"
              }}
            </base-button>
          </div>
        </div>

        <!-- <div class="block lg:hidden col-span-5 lg:col-span-3">
          <div
            class="flex"
            :class="step === 2 ? 'justify-between' : 'justify-end'"
          >
            <base-button
              v-if="step === 2"
              variant="outline"
              leading-icon="i-lucide-arrow-left"
              class="uppercase text-[11px] tracking-widest font-bold px-8 rounded-none border-border hover:border-primary-700"
              @click="goBack"
            >
              GO BACK
            </base-button>

            <base-button
              trailing-icon="i-lucide-arrow-right"
              class="uppercase self-end flex tracking-widest font-bold px-8 rounded-none"
              :class="{ 'w-full sm:w-auto': step !== 2 }"
              @click="handlePayNowClick"
            >
              PAY NOW
            </base-button>
          </div>
        </div> -->
      </div>
      <div v-else class="text-center py-20 flex flex-col items-center gap-6">
        <UIcon
          name="i-lucide-shopping-cart"
          class="w-12 h-12 text-muted-foreground"
        />
        <h2 class="text-lg text-muted-foreground">
          There are no items in this cart
        </h2>
      </div>
    </div>
    <cart-delete-modal
      :open="isRemoveItemModalOpen"
      @close="isRemoveItemModalOpen = false"
      @confirm="handleRemoveItem"
    />
    <checkout-fonepay-modal
      :is-open="isFonepayModalOpen"
      @close="isFonepayModalOpen = false"
    />
    <checkout-cybersource-modal
      :is-open="isCybersourceModalOpen"
      :checkout="cybersourceCheckout"
      @close="isCybersourceModalOpen = false"
      @paid="handleCybersourcePaid"
      @declined="handleCybersourceDeclined"
    />
    <MembershipUnfreezeModal
      :is-open="isUnfreezeModalOpen"
      :starts-on="freeze?.startsOn"
      :ends-on="freeze?.endsOn"
      :requires-payment="totalPrice > 0"
      @accept="acceptFreezeRelease"
      @cancel="cancelFreezeRelease"
    />
  </div>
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
