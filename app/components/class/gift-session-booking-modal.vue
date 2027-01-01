<script setup lang="ts">
import type { PropType } from "vue";
import type { Session } from "~/types/session";
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import * as z from "zod";
import { useNotification } from "~/composables/use-notification";
import { useAuthStore } from "~/stores/auth";
import { useCartStore } from "~/stores/cart";
import { getRecipientDetails } from "~/utils/cart";
import { formatDateWithDay, formatPrice, formatTime } from "~/utils/format";
import { calculatePrice } from "~/utils/helper";
import { getMembershipBenefits } from "~/utils/membership";
import { formatSessionLocation } from "~/utils/session";
import { isValidOptionalPhone, OPTIONAL_PHONE_ERROR_MESSAGE } from "~/utils/validation";

type Recipient = {
  fullName: string;
  phone: string;
  email: string;
};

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
const formRef = ref<InstanceType<typeof UForm> | null>(null);
const currentStep = ref(0);
const userDetail = computed(() => authStore.user);
const state = reactive({
  recipient: {
    fullName: "",
    phone: "",
    email: "",
  } as Recipient,
});

const steps = [{ label: "Recipient Detail" }, { label: "Overview" }];

const recipientSchema = z.object({
  recipient: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    phone: z.coerce
      .string()
      .trim()
      .refine(isValidOptionalPhone, OPTIONAL_PHONE_ERROR_MESSAGE),
    email: z.string().trim().email("Please enter a valid email address"),
  }),
});

// Gift bookings only honour membership discounts — pass benefits are
// personal to the pass holder and do not transfer to gift recipients.
// The server sends the session date as YYYY-MM-DD (Nepal date), use it as it is.
const sessionDateStr = String(props.session.sessionDate).slice(0, 10);
const activeDiscount = computed(() => {
  const type = props.session.type as
    | "class"
    | "event"
    | "workshop"
    | "spa"
    | "cafe"
    | "salon";
  const memberBenefits = getMembershipBenefits(userDetail.value, sessionDateStr);
  return memberBenefits.guest[type] ?? 0;
});
const pricing = computed(() =>
  calculatePrice({
    price: props.session.price,
    guests: 1,
    discount: activeDiscount.value,
  }),
);

const overviewDetails = computed(() => [
  ...getRecipientDetails(state.recipient),
  { icon: "i-lucide-calendar", text: formatDateWithDay(sessionDateStr) },
  {
    icon: "i-lucide-clock",
    text: `${formatTime(props.session.startTime)} – ${formatTime(props.session.endTime)}`,
  },
  {
    icon: "i-lucide-map-pin",
    text: formatSessionLocation(props.session.venue, props.session.venueType),
  },
].filter(detail => detail.text));

const bookingItem = computed(() => ({
  referenceId: props.session.id,
  title: props.session.name,
  type: props.session.type,
  unitPrice: pricing.value.unitPrice,
  unitPriceAfterDiscount: pricing.value.unitPriceAfterDiscount,
  bookingDate: props.session.sessionDate,
  bookingTime: props.session.startTime,
  location: formatSessionLocation(props.session.venue, props.session.venueType),
  venueType: props.session.venueType ?? null,
  image: props.session.bannerUrl,
  subtotal: pricing.value.subtotal,
  discountAmount: pricing.value.discountAmount,
  finalPrice: pricing.value.finalPrice,
  itemType: "session",
  isGift: true,
  recipient: { ...state.recipient },
}));

async function validateRecipient(): Promise<boolean> {
  try {
    await formRef.value?.validate();
    return true;
  }
  catch {
    return false;
  }
}

function reset() {
  currentStep.value = 0;
  state.recipient.fullName = "";
  state.recipient.phone = "";
  state.recipient.email = "";
}

function close() {
  reset();
  emit("close");
}

function goToStep(step: number) {
  if (step <= currentStep.value) {
    currentStep.value = step;
    return;
  }

  void validateRecipient().then((isValid) => {
    if (isValid)
      currentStep.value = step;
  });
}

function nextStep() {
  void validateRecipient().then((isValid) => {
    if (isValid)
      currentStep.value = 1;
  });
}

function addToCart() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  cartStore.addToCart(bookingItem.value);
  success({ message: `Gift ${props.session.type || "session"} added to cart successfully!` });
  close();
}

function proceedToCheckout() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  cartStore.setCheckoutItemIds([cartStore.addToCart(bookingItem.value)]);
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
  >
    <div class="p-4 md:p-6">
      <base-form-stepper
        :steps="steps"
        :current-step="currentStep"
        orientation="horizontal"
        class="mb-4 sm:mb-8"
        @select="goToStep"
      />

      <UForm
        ref="formRef"
        :schema="currentStep === 0 ? recipientSchema : undefined"
        :state="state"
      >
        <Transition name="fade" mode="out-in">
          <div v-if="currentStep === 0" key="recipient">
            <div class="mb-8">
              <h2 class="text-3xl font-serif text-foreground mb-3">
                Who Is This Gift For?
              </h2>
              <p class="text-xs text-[#A08860]">
                Enter the details of the person receiving this gifted {{ session.type || "session" }}.
              </p>
            </div>

            <div class="border-t border-border/40 pt-6">
              <base-input
                v-model="state.recipient.fullName"
                name="recipient.fullName"
                label="FULL NAME *"
                type="text"
                class="bg-white dark:bg-transparent"
              />

              <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                <base-input
                  v-model="state.recipient.phone"
                  name="recipient.phone"
                  label="PHONE NUMBER"
                  placeholder="Optional"
                  type="text"
                  class="bg-white dark:bg-transparent"
                />
                <base-input
                  v-model="state.recipient.email"
                  name="recipient.email"
                  label="EMAIL ADDRESS *"
                  type="email"
                  class="bg-white dark:bg-transparent"
                />
              </div>
            </div>

            <div class="border-b border-border/40 pb-6 mt-6 mb-8" />

            <div class="flex justify-end">
              <base-button
                class="uppercase text-[11px] tracking-widest font-bold px-10 h-11 rounded-none bg-[#A08860] hover:bg-[#8c7550] text-white"
                @click="nextStep"
              >
                Next
              </base-button>
            </div>
          </div>

          <div v-else key="overview">
            <div class="mb-4 sm:mb-6">
              <h2 class="text-3xl font-serif text-foreground sm:mb-3">
                Review Your Gift
              </h2>
              <p class="hidden sm:block text-xs text-[#A08860]">
                Please check the details before you go on.
              </p>
            </div>

            <base-booking-summary
              :title="session.name"
              :price="formatPrice(pricing.subtotal)"
              :total="formatPrice(pricing.finalPrice)"
              :details="overviewDetails"
            >
              <div
                v-if="pricing.discountAmount > 0"
                class="flex justify-between text-sm text-muted-foreground"
              >
                <span>Discount ({{ activeDiscount }}%)</span>
                <span>- NPR {{ formatPrice(pricing.discountAmount) }}</span>
              </div>
            </base-booking-summary>

            <base-booking-actions
              @back="currentStep = 0"
              @add-to-cart="addToCart"
              @checkout="proceedToCheckout"
            />
          </div>
        </Transition>
      </UForm>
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
