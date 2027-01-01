<script setup lang="ts">
import type { DateValue } from "@internationalized/date";
import { getLocalTimeZone, today } from "@internationalized/date";
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import * as z from "zod";

import { useNotification } from "~/composables/use-notification";

import { useAuthStore } from "~/stores/auth";
import { useCartStore } from "~/stores/cart";
import { useSpaStore } from "~/stores/spa";

import { getCartItemPlace } from "~/utils/cart";
import { getApiErrorMessage } from "~/utils/error";
import { formatDate, formatPrice, formatTime } from "~/utils/format";
import { calculatePrice } from "~/utils/helper";
import {
  getEffectiveDiscount,
  getMembershipBenefits,
} from "~/utils/membership";

const props = defineProps<{
  isOpen: boolean;
  subTypeId?: number | string | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

const authStore = useAuthStore();
const spaStore = useSpaStore();
const { error: showError, success } = useNotification();
const cartStore = useCartStore();
const spa = computed(() => spaStore.spa);

const displaySubTypes = computed(() => {
  if (!spa.value?.subTypes)
    return [];
  if (props.subTypeId) {
    return spa.value.subTypes.filter(
      (st: any) => String(st.id) === String(props.subTypeId),
    );
  }
  return spa.value.subTypes;
});

const steps = [
  { label: "Room Preference" },
  { label: "Select Sub-Type" },
  { label: "Date & Time" },
  { label: "Overview" },
];

const router = useRouter();
const currentStep = ref(0);
const formRef = ref<InstanceType<typeof UForm> | null>(null);
const availableTimeSlots = ref<TimeSlot[]>([]);
const isTimeSlotLoading = ref(false);
const selectedSpaModel = defineModel<any>("selectedSpa");

type TimeSlot = {
  time: string;
  label: string;
  availableCapacity?: number;
  private?: number;
  shared?: number;
  availablePrivateRooms?: number;
  availableSharedRooms?: number;
};

const dayMap = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
function isDateUnavailable(date: DateValue) {
  if (date.compare(today("Asia/Kathmandu")) < 0) {
    return true;
  }

  const day = dayMap[date.toDate(getLocalTimeZone()).getDay()];
  return !(spa.value?.availableDays ?? []).includes(day);
}

const defaultOpenSubtype = computed(() => {
  if (!selectedSpaModel.value?.referenceId || !spa.value?.subTypes)
    return "0";
  const index = spa.value.subTypes.findIndex(
    (st: any) => st.id === selectedSpaModel.value.referenceId,
  );
  return index !== -1 ? String(index) : "0";
});

const userDetail = computed(() => authStore.user);

const state = reactive({
  selectedSpa: null as any,
  selectedDate: null as any,
  selectedTime: undefined as string | undefined,
  roomPreference: "" as "private" | "shared" | "",
});

type RoomOption = {
  key: "private" | "shared";
  title: string;
  description: string;
  icon: string;
  available: boolean;
  unavailableText: string;
};

const roomOptions = computed<RoomOption[]>(() => [
  {
    key: "private",
    title: "Private Room",
    description: "Enjoy a relaxing spa session in a private room dedicated just to you.",
    icon: "i-lucide-user",
    available: (spa.value?.privateRoomCount ?? 1) > 0,
    unavailableText: "Private rooms are currently unavailable",
  },
  {
    key: "shared",
    title: "Shared Spa",
    description: "Share a room and experience the spa service together with a partner.",
    icon: "i-lucide-users",
    available: (spa.value?.sharedRoomCount ?? 1) > 0,
    unavailableText: "Shared rooms are currently unavailable",
  },
]);

function selectRoom(option: RoomOption) {
  if (!option.available)
    return;
  state.roomPreference = option.key;
}

watch(roomOptions, (options) => {
  const selected = options.find(option => option.key === state.roomPreference);
  if (state.roomPreference && selected && !selected.available) {
    state.roomPreference = "";
  }
});

const discountType = computed(() => {
  // Resolve discount against the selected booking date so that if the
  // membership/pass expires before the chosen date, no discount applies.
  const bookingDateStr = state.selectedDate?.toString?.();
  const discount = getEffectiveDiscount("spa", userDetail.value, bookingDateStr);
  if (discount <= 0)
    return null;
  const memberBenefits = getMembershipBenefits(userDetail.value, bookingDateStr);
  return (memberBenefits.member.spa ?? 0) > 0
    ? "Membership Discount"
    : "Pass Discount";
});

const activeDiscount = computed(() => {
  // Re-evaluate each time the selected date changes.
  const bookingDateStr = state.selectedDate?.toString?.();
  return getEffectiveDiscount("spa", userDetail.value, bookingDateStr);
});

const showDiscount = computed(() => activeDiscount.value > 0);

const schema = computed(() => [
  // Step 0: Room Preference
  z.object({
    roomPreference: z.string().min(1, "Please select a room preference"),
  }),
  // Step 1: Select Sub-Type
  z.object({
    selectedSpa: z.object(
      { id: z.number() },
      {
        message: "Please select a spa",
      },
    ),
  }),
  // Step 2: Date & Time
  z.object({
    selectedDate: z.any().refine(v => !!v, "Please select a date"),
    selectedTime: z
      .string({ message: "Please select a time" })
      .min(1, "Please select a time"),
  }),
  // Step 3: Overview
  z.object({}),
]);

async function validateCurrentStep(): Promise<boolean> {
  if (currentStep.value >= schema.value.length)
    return true;
  try {
    await formRef.value?.validate();
    return true;
  }
  catch {
    return false;
  }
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
    if (isValid && currentStep.value < steps.length - 1) {
      currentStep.value += 1;
    }
  });
}

function previousStep() {
  if (currentStep.value > 0) {
    currentStep.value--;
  }
  else {
    close();
  }
}

function handleBookingClick(spaData: any) {
  state.selectedSpa = spaData;
  selectedSpaModel.value = spaData;
}

function slotRoomCount(slot: TimeSlot, room: "private" | "shared"): number | null {
  const value = room === "private"
    ? (slot.availablePrivateRooms ?? slot.private)
    : (slot.availableSharedRooms ?? slot.shared);
  if (value === undefined || value === null) {
    const capacity = slot.availableCapacity;
    if (capacity === undefined || capacity === null)
      return null;
    return capacity;
  }
  return value;
}

function isSlotAvailable(slot: TimeSlot): boolean {
  if (!state.roomPreference)
    return true;
  const count = slotRoomCount(slot, state.roomPreference);
  if (count === null)
    return true;
  return count > 0;
}

function slotTooltip(slot: TimeSlot): string {
  if (isSlotAvailable(slot))
    return "";
  return `No ${state.roomPreference} rooms available for ${slot.label}`;
}

function selectTimeSlot(slot: TimeSlot) {
  if (!isSlotAvailable(slot)) {
    showError({ message: slotTooltip(slot) || "This time slot is not available for the selected room." });
    return;
  }
  state.selectedTime = slot.time;
}

watch(() => state.roomPreference, (preference) => {
  if (!state.selectedTime || !preference)
    return;
  const slot = availableTimeSlots.value.find(s => s.time === state.selectedTime);
  if (slot && !isSlotAvailable(slot)) {
    state.selectedTime = undefined;
    showError({ message: `No ${preference} rooms available for the selected time.` });
  }
});

function close() {
  state.selectedSpa = null;
  state.selectedDate = null;
  state.selectedTime = undefined;
  state.roomPreference = "";
  selectedSpaModel.value = null;
  currentStep.value = 0;
  emit("close");
}

const guestCount = computed(() => (state.roomPreference === "shared" ? 2 : 1));

const pricing = computed(() => {
  return calculatePrice({
    price: state.selectedSpa?.price,
    guests: guestCount.value,
    discount: activeDiscount.value,
  });
});

// What the customer checks before adding the treatment to the cart.
const overviewDetails = computed(() => {
  const date = formatDate(state.selectedDate, "YYYY-MM-DD");
  const weekday = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long" })
    : "";
  return [
    { icon: "i-lucide-calendar", text: `${weekday}, ${formatDate(date)}` },
    {
      icon: "i-lucide-clock",
      text: `${formatTime(state.selectedTime ?? "")} (${state.selectedSpa?.duration} ${state.selectedSpa?.timeUnit})`,
    },
    {
      icon: "i-lucide-map-pin",
      text: getCartItemPlace({ type: "spa", roomPreference: state.roomPreference }),
    },
  ];
});

const spaItem = computed(() => ({
  parentId: state.selectedSpa?.referenceId,
  title: state.selectedSpa?.name,
  price: state.selectedSpa?.price,
  duration: state.selectedSpa?.duration,
  timeUnit: state.selectedSpa?.timeUnit,
  bookingDate: formatDate(state.selectedDate, "YYYY-MM-DD"),
  bookingTime: state.selectedTime,
  roomPreference: state.roomPreference,
  guests: guestCount.value,
  visitors: [],
  referenceId: state.selectedSpa?.id,
  itemType: "spa",
  type: "spa",
  image: state.selectedSpa?.image,
  unitPrice: pricing.value.unitPrice,
  unitPriceAfterDiscount: pricing.value.unitPriceAfterDiscount,
  subtotal: pricing.value.subtotal,
  discountAmount: pricing.value.discountAmount,
  finalPrice: pricing.value.finalPrice,
}));

function addToCart() {
  cartStore.addToCart(spaItem.value);
  success({ message: "Item added to cart successfully!" });
}

function proceedToCheckout() {
  cartStore.setCheckoutItemIds([cartStore.addToCart(spaItem.value)]);
  success({ message: "Item added to cart successfully!" });
  router.push("/checkout");
  close();
}

async function fetchAvailableTimes() {
  if (!state.selectedDate || !state.selectedSpa)
    return;
  try {
    isTimeSlotLoading.value = true;
    const params = {
      bookingDate: state.selectedDate?.toString?.() ?? state.selectedDate,
      duration: state.selectedSpa?.duration,
      timeUnit: state.selectedSpa?.timeUnit,
    };
    const response = await spaStore.getAvailableTimes(params);
    availableTimeSlots.value = Array.isArray(response) ? response : [];
  }
  catch (error) {
    showError({
      message: getApiErrorMessage(error, "Failed to load available times"),
    });
  }
  finally {
    isTimeSlotLoading.value = false;
  }
}

onMounted(async () => {
  if (selectedSpaModel.value) {
    state.selectedSpa = selectedSpaModel.value;
  }
});

// Every step starts at its top, also when the step before was scrolled down.
const windowTop = ref<HTMLElement | null>(null);
watch(currentStep, async () => {
  await nextTick();
  windowTop.value?.scrollIntoView({ block: "start" });
});

// After a day is pressed, slide down to its times: they are below the calendar.
const timeSection = ref<HTMLElement | null>(null);
async function showTimes() {
  await nextTick();
  timeSection.value?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
}

watch(
  () => state.selectedDate,
  async (date) => {
    state.selectedTime = undefined;
    await fetchAvailableTimes();
    if (date)
      await showTimes();
  },
);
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
    <div ref="windowTop" class="p-4 flex flex-col gap-6">
      <!-- Form and Stepper -->
      <div class="flex flex-col">
        <base-form-stepper
          :steps="steps"
          :current-step="currentStep"
          orientation="horizontal"
          class="mb-6 sm:mb-8"
          @select="goToStep"
        />

        <UForm
          ref="formRef"
          :schema="schema[currentStep]"
          :state="state"
        >
          <Transition name="fade" mode="out-in">
            <!-- Step 0: Room Preference -->
            <div
              v-if="currentStep === 0"
              key="step0"
              class="flex flex-col"
            >
              <div class="mb-8">
                <h2 class="text-3xl font-serif text-foreground mb-3">
                  Room Preference
                </h2>
                <p class="text-xs text-[#A08860]">
                  Choose your preferred spa environment
                </p>
              </div>

              <div class="w-full h-px bg-border/40 mb-8" />

              <UFormField name="roomPreference">
                <div
                  class="grid grid-cols-1 md:grid-cols-2 gap-6"
                  role="radiogroup"
                  aria-label="Room preference"
                >
                  <UTooltip
                    v-for="option in roomOptions"
                    :key="option.key"
                    :delay-duration="0"
                    :text="option.unavailableText"
                    :disabled="option.available"
                    class="block"
                  >
                    <div
                      role="radio"
                      :aria-checked="state.roomPreference === option.key"
                      :aria-disabled="!option.available"
                      class="group relative border rounded-xs p-6 flex flex-col items-center gap-4 transition-all duration-300"
                      :class="
                        !option.available
                          ? 'border-border bg-card opacity-50 cursor-not-allowed'
                          : state.roomPreference === option.key
                            ? 'border-primary-500 bg-primary-500/10 cursor-pointer'
                            : 'border-border bg-card hover:border-primary-400 cursor-pointer'
                      "
                      @click="selectRoom(option)"
                    >
                      <span
                        v-if="!option.available"
                        class="absolute top-3 right-3 px-2 py-0.5 text-[9px] font-bold tracking-widest uppercase rounded-xs border border-border text-secondary-500"
                      >
                        Unavailable
                      </span>
                      <div class="flex items-center justify-between">
                        <div
                          class="flex items-center justify-center w-10 h-10 rounded-full"
                          :class="
                            state.roomPreference === option.key && option.available
                              ? 'bg-primary-500 text-white'
                              : 'bg-[#c9a55a]/10 text-primary-700'
                          "
                        >
                          <UIcon :name="option.icon" class="w-5 h-5" />
                        </div>
                      </div>
                      <div class="text-center">
                        <h3
                          class="font-serif text-lg font-medium text-foreground mb-1"
                        >
                          {{ option.title }}
                        </h3>
                        <p class="text-sm text-secondary-500">
                          {{ option.description }}
                        </p>
                      </div>
                    </div>
                  </UTooltip>
                </div>
              </UFormField>
            </div>

            <!-- Step 1: Select Spa Type -->
            <div
              v-else-if="currentStep === 1"
              key="step1"
              class="flex flex-col"
            >
              <div class="mb-8">
                <h2 class="text-3xl font-serif text-foreground mb-3">
                  Select a Spa Type
                </h2>
                <p class="text-xs text-[#A08860]">
                  Choose your ideal massage treatment
                </p>
              </div>

              <UFormField name="selectedSpa">
                <UAccordion
                  :items="displaySubTypes"
                  :default-value="defaultOpenSubtype"
                  class="mb-2"
                  :ui="{
                    item: 'px-[14px] pb-[14px] bg-card',
                    trigger: 'items-start',
                    trailingIcon: 'mt-1 self-start',
                  }"
                >
                  <template #default="{ item, open }">
                    <div class="flex flex-col">
                      <span>{{ item.name }}</span>
                      <p
                        class="text-sm text-secondary-500 mt-4"
                        :class="[!open && 'line-clamp-2']"
                      >
                        {{ item.description }}
                      </p>
                    </div>
                  </template>

                  <template #content="{ item }">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                      <div
                        v-for="duration in item.prices"
                        :key="duration.id"
                        class="group relative border border-white/10 rounded-xs p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer"
                        :class="
                          state.selectedSpa?.id === duration.id
                            ? 'bg-primary-500 text-white dark:bg-primary'
                            : 'bg-[#c9a55a]/10 dark:bg-[#2A2722]'
                        "
                        @click="
                          handleBookingClick({
                            ...duration,
                            name: item.name,
                            referenceId: item.id,
                            image: spa?.bannerUrl || null,
                          })
                        "
                      >
                        <div
                          class="flex items-center gap-2 text-xs uppercase"
                          :class="
                            state.selectedSpa?.id === duration.id
                              ? 'text-white'
                              : 'text-primary-700'
                          "
                        >
                          <UIcon name="i-lucide-clock" class="h-3.5 w-3.5" />
                          <span class="text-sm">
                            {{ duration.duration }} {{ duration.timeUnit }}
                          </span>
                        </div>
                        <p
                          class="text-2xl font-sans text-foreground mt-3"
                          :class="state.selectedSpa?.id === duration.id && 'text-white'"
                        >
                          <span>NPR </span>{{ duration.price }}
                        </p>
                      </div>
                    </div>
                  </template>
                </UAccordion>
              </UFormField>
            </div>

            <!-- Step 2: Date & Time -->
            <div
              v-else-if="currentStep === 2"
              key="step2"
              class="flex flex-col gap-8"
            >
              <div>
                <h2 class="text-3xl font-serif text-foreground mb-3">
                  Choose Your Date & Time
                </h2>
                <p class="text-xs text-[#A08860]">
                  Pick a time that works best for your relaxation
                </p>
              </div>

              <UFormField
                name="selectedDate"
                class="flex flex-col gap-4 border-b border-border pb-6"
              >
                <p class="text-primary-700 font-medium text-sm capitalize">
                  Select Date
                </p>
                <UCalendar
                  v-model="state.selectedDate"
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

              <div ref="timeSection">
                <!-- Loading skeleton -->
                <div v-if="isTimeSlotLoading" class="flex flex-col gap-4 mb-6">
                  <p
                    class="text-primary-700 font-medium mb-2 text-sm capitalize"
                  >
                    Select Time
                  </p>
                  <div class="grid grid-cols-3 gap-4">
                    <div
                      v-for="n in 6"
                      :key="n"
                      class="h-[56px] border border-border bg-stone-100 dark:bg-[#2A2722] animate-pulse"
                    />
                  </div>
                </div>

                <UFormField
                  v-else-if="availableTimeSlots.length > 0"
                  name="selectedTime"
                  class="flex flex-col gap-4 mb-6"
                >
                  <p
                    class="text-primary-700 font-medium mb-2 text-sm capitalize"
                  >
                    Select Time
                  </p>
                  <div class="grid grid-cols-3 gap-4">
                    <UTooltip
                      v-for="time in availableTimeSlots"
                      :key="time.time"
                      :delay-duration="0"
                      :text="slotTooltip(time)"
                      :disabled="isSlotAvailable(time)"
                      class="block"
                    >
                      <div
                        role="button"
                        :aria-disabled="!isSlotAvailable(time)"
                        class="border py-4 text-center transition-colors"
                        :class="
                          !isSlotAvailable(time)
                            ? 'border-border opacity-40 cursor-not-allowed text-secondary-500'
                            : state.selectedTime === time.time
                              ? 'border-primary-500 bg-primary-700 text-white cursor-pointer'
                              : 'border-stone-200 dark:border-border dark:text-white hover:border-primary-500 cursor-pointer'
                        "
                        @click="selectTimeSlot(time)"
                      >
                        {{ time?.label }}
                      </div>
                    </UTooltip>
                  </div>
                </UFormField>

                <div v-else class="py-6">
                  <p>No available times for the selected date.</p>
                </div>
              </div>
            </div>

            <!-- Step 3: Overview -->
            <div
              v-else
              key="step3"
              class="flex flex-col"
            >
              <div class="mb-6">
                <h2 class="text-3xl font-serif text-foreground mb-3">
                  Review Your Booking
                </h2>
                <p class="text-xs text-[#A08860]">
                  Please check the details before you go on.
                </p>
              </div>
              <div class="border-t border-border/40 pt-6">
                <div class="flex flex-col gap-4 mb-6">
                  <div>
                    <div class="flex justify-between items-start gap-4 text-foreground">
                      <h4 class="font-serif text-lg font-medium leading-snug">
                        {{ state.selectedSpa?.name }}
                      </h4>
                      <span class="shrink-0 whitespace-nowrap text-sm leading-7">
                        NPR {{ formatPrice(pricing.subtotal) }}
                      </span>
                    </div>
                    <p
                      v-if="guestCount > 1"
                      class="text-xs text-muted-foreground"
                    >
                      NPR {{ formatPrice(state.selectedSpa?.price) }} &times; {{ guestCount }} people
                    </p>
                  </div>

                  <ul class="flex flex-col gap-2.5 text-sm text-foreground">
                    <li
                      v-for="detail in overviewDetails"
                      :key="detail.icon"
                      class="flex items-center gap-2.5"
                    >
                      <UIcon :name="detail.icon" class="w-4 h-4 shrink-0 text-primary" />
                      <span>{{ detail.text }}</span>
                    </li>
                  </ul>

                  <div
                    v-if="showDiscount"
                    class="flex justify-between text-sm font-normal text-secondary-500 dark:text-secondary-400"
                  >
                    <h2>{{ discountType }} ({{ activeDiscount }}%)</h2>
                    <p>- NPR {{ formatPrice(pricing.discountAmount) }}</p>
                  </div>
                </div>

                <div
                  class="flex justify-between items-center border-t border-border/40 pt-4 text-foreground text-2xl"
                >
                  <span class="font-serif font-bold">Total</span>
                  <span class="font-number font-bold">
                    NPR {{ formatPrice(pricing.finalPrice) }}
                  </span>
                </div>
              </div>
            </div>
          </Transition>
        </UForm>

        <div
          class="gap-2 sm:gap-4 mt-8"
          :class="[
            currentStep === 0 ? 'justify-end' : 'justify-between',
            currentStep < steps.length - 1
              ? 'flex flex-row sticky bottom-0 z-10 py-4 border-t border-border/40 bg-nirvana-mist dark:bg-secondary-900'
              : 'grid grid-cols-2 sm:flex sm:flex-row',
          ]"
        >
          <base-button variant="outline" @click="previousStep">
            Back
          </base-button>

          <base-button
            v-if="currentStep < steps.length - 1"
            class="uppercase text-[11px] tracking-widest font-bold px-8 h-11 rounded-none text-white"
            :class="
              currentStep === 0
                ? 'ml-auto bg-[#A08860] hover:bg-[#8c7550]'
                : 'bg-[#A08860] hover:bg-[#8c7550]'
            "
            @click="nextStep"
          >
            NEXT
          </base-button>

          <div v-else class="contents sm:flex sm:flex-row sm:gap-4">
            <base-button
              class="px-3 sm:px-8 whitespace-nowrap bg-black dark:bg-black hover:bg-black/70"
              @click="addToCart"
            >
              ADD TO CART
            </base-button>
            <base-button
              class="col-span-2 uppercase text-[11px] tracking-widest font-bold px-8 h-11 rounded-none bg-[#A08860] hover:bg-[#8c7550] text-white"
              @click="proceedToCheckout"
            >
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
