<script setup lang="ts">
import type { DateValue } from "@internationalized/date";
import type { PropType } from "vue";
import type { Passes } from "~/types/membership";
import { today } from "@internationalized/date";
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import * as z from "zod";
import { useNotification } from "~/composables/use-notification";
import { useCartStore } from "~/stores/cart";
import { formatDate } from "~/utils/format";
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
  pass: {
    type: Object as PropType<Passes>,
    required: true,
  },
});

const emit = defineEmits<{
  close: [];
}>();

const router = useRouter();
const cartStore = useCartStore();
const { success } = useNotification();
const formRef = ref<InstanceType<typeof UForm> | null>(null);
const currentStep = ref(0);
const waiverAccepted = ref(false);
const waiverError = ref(false);
const state = reactive({
  recipient: {
    fullName: "",
    phone: "",
    email: "",
  } as Recipient,
  date: null as any,
});

const steps = [
  { label: "Recipient Detail" },
  { label: "Date" },
  { label: "Overview" },
];

const schemas = [
  // Step 0 — Recipient
  z.object({
    recipient: z.object({
      fullName: z.string().trim().min(1, "Full name is required"),
      phone: z.coerce
        .string()
        .trim()
        .refine(isValidOptionalPhone, OPTIONAL_PHONE_ERROR_MESSAGE),
      email: z.string().trim().email("Please enter a valid email address"),
    }),
  }),
  // Step 1 — Date
  z.object({
    date: z.any().refine(v => !!v, "Please select a date"),
  }),
];

const price = computed(() => Number(props.pass?.price ?? 0));
const formattedPrice = computed(() =>
  new Intl.NumberFormat("en-IN").format(price.value),
);

const overviewDetails = computed(() => [
  ...getRecipientDetails(state.recipient),
  {
    icon: "i-lucide-calendar",
    text: `Starts on ${formatDateWithDay(formatDate(state.date, "YYYY-MM-DD"))}`,
  },
]);

const passItem = computed(() => ({
  referenceId: props.pass.id,
  title: props.pass.name,
  price: price.value,
  finalPrice: price.value,
  itemType: "pass",
  type: "pass",
  isGift: true,
  recipient: { ...state.recipient },
  bookingDate: formatDate(state.date, "YYYY-MM-DD"),
  waiverAcceptedAt: new Date().toISOString(),
}));

function requireWaiver(): boolean {
  if (waiverAccepted.value) {
    waiverError.value = false;
    return true;
  }
  waiverError.value = true;
  return false;
}

function isDateUnavailable(date: DateValue) {
  return date.compare(today("Asia/Kathmandu")) < 0;
}

async function validateCurrentStep(): Promise<boolean> {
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
  state.date = null;
  waiverAccepted.value = false;
  waiverError.value = false;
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

  void validateCurrentStep().then((isValid) => {
    if (isValid)
      currentStep.value = step;
  });
}

function nextStep() {
  void validateCurrentStep().then((isValid) => {
    if (isValid && currentStep.value < steps.length - 1)
      currentStep.value += 1;
  });
}

function previousStep() {
  if (currentStep.value > 0)
    currentStep.value -= 1;
}

function addToCart() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  if (!requireWaiver())
    return;
  cartStore.addToCart(passItem.value);
  success({ message: "Gift pass added to cart successfully!" });
  close();
}

function proceedToCheckout() {
  // Ignore a second click while the window closes.
  if (!props.isOpen)
    return;
  if (!requireWaiver())
    return;
  cartStore.setCheckoutItemIds([cartStore.addToCart(passItem.value)]);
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
        :schema="schemas[currentStep]"
        :state="state"
      >
        <Transition name="fade" mode="out-in">
          <!-- Step 1: Recipient Details -->
          <div v-if="currentStep === 0" key="recipient">
            <div class="mb-8">
              <h2 class="text-3xl font-serif text-foreground mb-3">
                Who Is This Gift For?
              </h2>
              <p class="text-xs text-[#A08860]">
                Enter the details of the person receiving this gifted pass.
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

          <!-- Step 2: Date -->
          <div
            v-else-if="currentStep === 1"
            key="date"
            class="flex flex-col gap-8"
          >
            <div>
              <h2 class="text-3xl font-serif text-foreground mb-3">
                Choose Start Date
              </h2>
              <p class="text-xs text-[#A08860]">
                Access to this pass begins on the date you select.
              </p>
            </div>

            <UFormField name="date" class="flex flex-col gap-4 pb-6">
              <p class="text-primary-700 font-medium text-sm capitalize">
                Select Date
              </p>
              <UCalendar
                v-model="state.date"
                :fixed-weeks="false"
                :is-date-unavailable="isDateUnavailable"
                :ui="{
                  headCell: 'text-xs font-normal',
                  gridBody: 'grid gap-2',
                  cellTrigger:
                    'w-full rounded-none flex flex-col h-8 w-8 p-1 sm:h-10 sm:w-10 sm:p-2 border border-border data-[outside-view]:invisible',
                }"
              />
            </UFormField>

            <div
              class="flex flex-row justify-between gap-4 mt-auto sticky bottom-0 z-10 py-4 border-t border-border/40 bg-nirvana-mist dark:bg-secondary-900"
            >
              <base-button variant="outline" @click="previousStep">
                Back
              </base-button>
              <base-button
                class="uppercase text-[11px] tracking-widest font-bold px-10 h-11 rounded-none bg-[#A08860] hover:bg-[#8c7550] text-white"
                @click="nextStep"
              >
                Next
              </base-button>
            </div>
          </div>

          <!-- Step 3: Overview -->
          <div v-else key="overview">
            <div class="mb-6">
              <h2 class="text-3xl font-serif text-foreground mb-3">
                Gift A Pass
              </h2>
              <p class="text-xs text-[#A08860]">
                Give the gift of wellness
              </p>
            </div>

            <base-booking-summary
              :title="pass.name"
              :price="formattedPrice"
              :total="formattedPrice"
              :details="overviewDetails"
            >
              <div
                v-if="pass.discount"
                class="flex justify-between text-sm text-muted-foreground"
              >
                <span>Discount</span>
                <span>{{ pass.discount }}% off on Spa / Cafe / Salon</span>
              </div>
            </base-booking-summary>

            <MembershipWaiverConsent
              v-model="waiverAccepted"
              :show-error="waiverError"
              class="mt-5"
            />

            <base-booking-actions
              :sticky="false"
              @back="previousStep"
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
