<script setup lang="ts">
import type { MembershipPlans, Passes } from "~/types/membership";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import { useNotification } from "~/composables/use-notification";
import { useAuthStore } from "~/stores/auth";
import { useMembershipStore } from "~/stores/membership";
import { getApiErrorMessage } from "~/utils/error";
import { IMAGES } from "~/utils/images";

const props = withDefaults(defineProps<{ gifting?: boolean }>(), {
  gifting: false,
});
const emit = defineEmits<{
  giftMembership: [
    tier: MembershipPlans,
    option: MembershipPlans["options"][number],
  ];
  giftPass: [pass: Passes];
}>();

const route = useRoute();
const { public: { bookingEnabled } } = useRuntimeConfig();
const authStore = useAuthStore();
const router = useRouter();
const membershipStore = useMembershipStore();
const { error: showError } = useNotification();

const membershipPeriods = computed(() => [
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
  ...(props.gifting ? [] : ["CUSTOM"]),
  "PASSES",
]);
const loading = ref(true);
const isPassModalOpen = ref(false);
const selectedPass = ref<any>(null);
const activePeriod = ref(
  props.gifting
    ? "MONTHLY"
    : (route.query.tab as string)?.toUpperCase() || "MONTHLY",
);
const isMembershipModalOpen = ref(false);
const selectedMembershipTier = ref<any>(null);
const selectedMembershipPrice = ref<string>("");
const catalogueError = computed(() =>
  activePeriod.value === "PASSES"
    ? membershipStore.passError
    : membershipStore.membershipError,
);
const userDetail = computed(() => authStore.user);

const hasMembership = computed(() => {
  return !!userDetail.value?.membership?.membershipPlanId;
});

const hasActivePass = computed(() => {
  const passes = userDetail.value?.passes;
  if (Array.isArray(passes)) {
    // const todayStr = new Date().toLocaleDateString("en-CA");
    return passes.some((p: any) => {
      const isActiveStatus = !p?.status || String(p.status).toLowerCase() === "active";
      // const from = (p?.validFrom ?? p?.startsOn)?.slice?.(0, 10);
      // const to = (p?.validTo ?? p?.endsOn)?.slice?.(0, 10);
      // const isValidDate = !from || !to || (todayStr >= from && todayStr <= to);
      // return isActiveStatus && isValidDate;
      return isActiveStatus;
    });
  }
  return !!passes?.id;
});

const activeReason = computed(() => {
  if (hasMembership.value)
    return "You already have an active membership.";
  return activePeriod.value === "PASSES"
    ? "You already have a pass. You can get a new one after it ends."
    : "You already have a pass. To join now, please contact reception.";
});

const membershipPlans = computed(() => {
  const period = activePeriod.value.toLowerCase();

  const plans
    = period === "custom"
      ? membershipStore.groupedMembershipPlans.custom
      : membershipStore.groupedMembershipPlans[
        period as "monthly" | "quarterly" | "yearly"
      ] || [];

  return plans
    .map((tier: any) => ({
      ...tier,
      selectedOption: tier.options?.find(
        (option: any) => option.frequency?.toUpperCase() === activePeriod.value,
      ),
    }))
    .sort((a: any, b: any) => {
      const priceA = Number(a.selectedOption?.price) || 0;
      const priceB = Number(b.selectedOption?.price) || 0;
      return priceA - priceB;
    });
});

const passPlansByPrice = computed(() =>
  [...membershipStore.passPlans].sort((a, b) => a.price - b.price),
);

function getIcon(index: number) {
  const icons = ["i-lucide-sparkles", "i-lucide-star", "i-lucide-crown"];

  return icons[index] || "i-lucide-check";
}

function getDescriptionItems(description: string) {
  if (!description)
    return [];

  const parser = new DOMParser();
  const doc = parser.parseFromString(description, "text/html");

  return Array.from(doc.querySelectorAll("li"))
    .map(item => item.textContent?.trim())
    .filter(Boolean);
}

function openPassModal(pass: Passes) {
  if (!props.gifting && !bookingEnabled)
    return;
  if (!authStore.isAuthenticated) {
    router.push({ path: "/login", query: { redirect: route.fullPath } });
    return;
  }
  if (props.gifting) {
    emit("giftPass", pass);
    return;
  }
  selectedPass.value = pass;
  isPassModalOpen.value = true;
}

function openMembershipModal(tier: any) {
  if (!props.gifting && !bookingEnabled)
    return;
  if (!authStore.isAuthenticated) {
    router.push({ path: "/login", query: { redirect: route.fullPath } });
    return;
  }
  if (props.gifting) {
    if (tier.selectedOption)
      emit("giftMembership", tier, tier.selectedOption);
    return;
  }
  selectedMembershipTier.value = tier;

  selectedMembershipPrice.value = `NPR ${tier.selectedOption?.price?.toLocaleString()}`;

  isMembershipModalOpen.value = true;
}

async function getMembershipPlans() {
  try {
    loading.value = true;

    await membershipStore.getMembership();
  }
  catch (error: unknown) {
    showError({
      message: getApiErrorMessage(error, "Failed to load membership plans"),
    });
  }
  finally {
    loading.value = false;
  }
}

async function getPassPlans() {
  try {
    loading.value = true;

    await membershipStore.getPass();
  }
  catch (error: unknown) {
    showError({
      message: getApiErrorMessage(error, "Failed to load pass plans"),
    });
  }
  finally {
    loading.value = false;
  }
}

function getFrequencyLabel(frequency: string) {
  switch (frequency.toUpperCase()) {
    case "MONTHLY":
      return "month";
    case "QUARTERLY":
      return "quarter";
    case "YEARLY":
      return "year";
    case "CUSTOM":
      return "custom";
    default:
      return frequency.toLowerCase();
  }
}

function setActivePeriod(period: string) {
  activePeriod.value = period;
  if (!props.gifting)
    router.replace({ query: { ...route.query, tab: period.toLowerCase() } });
}

onMounted(async () => {
  await getMembershipPlans();
  await getPassPlans();
});
</script>

<template>
  <div
    class="relative bg-background dark:bg-secondary-900 text-foreground dark:text-white transition-colors duration-300 w-full overflow-hidden"
    :class="gifting ? 'gift-catalogue' : 'min-h-screen'"
  >
    <div
      v-if="!gifting"
      class="absolute top-0 left-0 w-64 h-64 md:w-96 md:h-96 xl:w-[480px] xl:h-[480px] pointer-events-none select-none z-10 opacity-30 md:opacity-40"
    >
      <img
        :src="IMAGES.LEAF"
        alt="Kora foliage left"
        class="w-full h-full object-cover scale-x-[-1] -translate-x-12 -translate-y-12 rotate-12"
      >
    </div>

    <div
      v-if="!gifting"
      class="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 xl:w-[480px] xl:h-[480px] pointer-events-none select-none z-10 opacity-30 md:opacity-40"
    >
      <img
        :src="IMAGES.LEAF"
        alt="Kora foliage right"
        class="w-full h-full object-cover translate-x-12 -translate-y-12 -rotate-12"
      >
    </div>

    <ClassHeader
      v-if="!gifting"
      label="Kora Membership"
      title="Choose Your Ritual"
      class="pt-6"
    />

    <div class="relative z-20 max-w-400 mx-auto text-center px-4 md:px-8">
      <!-- <span
        class="font-sans font-bold text-xs uppercase tracking-[0.25em] text-primary mb-3 block"
      >
        Kora Membership
      </span>

      <h1
        class="font-serif text-6xl md:text-8xl lg:text-9xl text-foreground dark:text-white font-normal leading-[1.1] tracking-wide mb-6"
      >
        Choose Your <br>
        <span class="text-primary italic">Ritual</span>
      </h1>

      <p
        class="text-sm md:text-base leading-relaxed text-foreground/75 dark:text-secondary-400 font-light max-w-2xl mx-auto"
      >
        We do not sell memberships; we facilitate metamorphosis.
      </p> -->

      <!-- <base-section-label
        label="KORA MEMBERSHIPS"
        align="center"
        class="my-12"
      /> -->

      <div class="w-full overflow-x-auto sm:overflow-visible scrollbar-hide">
        <div
          class="inline-flex min-w-max border border-border/80 bg-card/60 backdrop-blur-md p-1 rounded-xs"
        >
          <button
            v-for="period in membershipPeriods"
            :key="period"
            type="button"
            :aria-pressed="activePeriod === period"
            class="shrink-0 px-4 sm:px-5 py-2.5 text-[10px] sm:text-xs font-semibold tracking-wider uppercase rounded-xs transition-all duration-200 cursor-pointer whitespace-nowrap"
            :class="[
              activePeriod === period
                ? 'bg-primary text-white shadow-sm'
                : 'bg-transparent text-foreground hover:bg-white/[0.02]',
            ]"
            @click="setActivePeriod(period)"
          >
            {{ period === 'CUSTOM' ? "100 DAYS" : period }}
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="loading"
      class="relative z-20 grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-400 mx-auto mt-16 px-4 md:px-8 pb-12"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="border border-border/40 bg-card dark:bg-[#212121] rounded-xs p-6 md:p-8 flex flex-col justify-between"
      >
        <div>
          <div class="flex items-center gap-4">
            <USkeleton class="w-11 h-11 rounded-xs" />
            <div class="flex flex-col gap-1">
              <USkeleton class="h-6 w-32" />
              <USkeleton class="h-3 w-12" />
            </div>
          </div>

          <div class="mt-4 flex flex-col gap-2">
            <USkeleton class="h-10 w-48" />
            <USkeleton class="h-4 w-24" />
          </div>

          <div class="h-px bg-stone-300 dark:bg-stone-700 my-6 w-full" />

          <ul class="space-y-4 my-8">
            <li
              v-for="j in 4"
              :key="j"
              class="flex items-start"
            >
              <USkeleton class="w-4 h-4 rounded-full mr-3 shrink-0" />
              <USkeleton class="h-4 w-full" />
            </li>
          </ul>
        </div>

        <div class="mt-6 pt-4">
          <USkeleton class="h-10 w-full rounded-xs" />
        </div>
      </div>
    </div>
    <div
      v-else-if="catalogueError"
      role="alert"
      class="py-12 text-center space-y-4"
    >
      <p class="text-sm text-secondary-500">
        {{ catalogueError }}
      </p>
      <base-button
        variant="outline"
        class="mx-auto"
        @click="
          activePeriod === 'PASSES' ? getPassPlans() : getMembershipPlans()
        "
      >
        Try again
      </base-button>
    </div>
    <div
      v-else-if="membershipPlans.length > 0"
      class="relative z-20 grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-400 mx-auto mt-16 px-4 md:px-8 pb-12"
    >
      <div
        v-for="(tier, index) in membershipPlans"
        :key="tier.id"
        class="relative backdrop-blur-md rounded-xs p-6 md:p-8 flex flex-col justify-between transition-all duration-500 group border border-border/40 bg-card dark:bg-[#212121]"
      >
        <!-- :class="[
          index === 1
            ? 'border border-primary-700 bg-[#EFEAE2] dark:bg-[#2A2722] lg:scale-[1.03] z-25'
            : 'border border-border/40 bg-card dark:bg-[#212121]',
        ]" -->
        <!-- <div
          v-if="index === 1"
          class="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-primary text-white text-[9px] font-bold tracking-[0.2em] uppercase px-4 py-1 rounded-full shadow-sm z-30"
        >
          Most Chosen
        </div> -->

        <div>
          <div class="flex items-center gap-4">
            <div
              class="w-11 h-11 border rounded-xs flex items-center justify-center shrink-0 border-primary/20 bg-primary/5"
            >
              <UIcon :name="getIcon(index)" class="w-5 h-5 text-primary" />
            </div>

            <div>
              <h3
                class="font-serif text-xl md:text-2xl text-foreground dark:text-white"
              >
                {{ tier.name }}
              </h3>
            </div>
          </div>

          <div v-if="tier.selectedOption" class="mt-4">
            <p
              class="font-number text-4xl md:text-5xl text-foreground dark:text-white tracking-wide"
            >
              <span class="text-[40px]">NPR</span>
              {{ tier.selectedOption.price?.toLocaleString() }}
            </p>

            <p class="text-xs text-muted-foreground mt-2 capitalize">
              Per {{ getFrequencyLabel(tier.selectedOption.frequency) === 'custom' ? '100 Days' : getFrequencyLabel(tier.selectedOption.frequency) }}
            </p>
          </div>

          <div class="h-px bg-stone-300 dark:bg-stone-700 my-6 w-full" />

          <ul class="space-y-4 my-8">
            <li
              v-for="(feature, idx) in getDescriptionItems(tier.description)"
              :key="idx"
              class="flex items-start text-sm text-foreground/80 dark:text-white/80"
            >
              <UIcon
                name="i-lucide-check"
                class="w-4 h-4 text-primary shrink-0 mr-3 mt-0.5"
              />

              <span>
                {{ feature }}
              </span>
            </li>
          </ul>
        </div>

        <div class="mt-6 pt-4">
          <div v-if="!gifting && bookingEnabled && (hasMembership || hasActivePass)">
            <base-button
              variant="outline"
              class="w-full pointer-events-none"
              disabled
            >
              BEGIN NOW
            </base-button>
            <p class="mt-3 text-center text-balance text-xs text-muted-foreground">
              {{ activeReason }}
            </p>
          </div>
          <base-button
            v-else-if="gifting || bookingEnabled"
            variant="outline"
            class="w-full"
            :disabled="!tier.selectedOption"
            @click="openMembershipModal(tier)"
          >
            {{ gifting ? "Gift This Membership" : "BEGIN NOW" }}
          </base-button>
        </div>
      </div>
    </div>
    <div
      v-else-if="
        activePeriod === 'PASSES' && membershipStore.passPlans.length > 0
      "
      class="relative z-20 grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-400 mx-auto mt-16 mb-12 px-4 md:px-8"
    >
      <div
        v-for="pass in passPlansByPrice"
        :key="pass.id"
        class="border border-[#E9DEC8] dark:border-border bg-card rounded-xs p-6 md:p-8 flex flex-col justify-between transition-all duration-300 group"
      >
        <div>
          <div class="flex justify-between items-baseline gap-2 mb-3">
            <h4
              class="font-serif text-xl md:text-2xl text-foreground dark:text-white"
            >
              {{ pass.name }}
            </h4>

            <span class="font-number text-2xl font-normal shrink-0">
              <span class="text-[22px]">NPR</span> {{ pass.price?.toLocaleString() }}
            </span>
          </div>

          <span
            v-if="pass.discount"
            class="inline-flex px-2 py-0.5 border border-primary/30 text-primary text-[9px] font-bold tracking-wider uppercase rounded-xs bg-primary/5 mb-4"
          >
            {{ pass.discount }}% DISCOUNT ON SPA / CAFE / SALON
          </span>

          <div v-if="/<li[\s>]/i.test(pass.description)">
            <ul class="space-y-2 my-8">
              <li
                v-for="(feature, idx) in getDescriptionItems(pass.description)"
                :key="idx"
                class="flex items-start text-sm text-foreground/80 dark:text-white/80"
              >
                <UIcon
                  name="i-lucide-check"
                  class="w-4 h-4 text-primary shrink-0 mr-3 mt-0.5"
                />
                <span>{{ feature }}</span>
              </li>
            </ul>
          </div>

          <div
            v-else
            class="my-4 text-sm text-foreground/80 dark:text-white/80 leading-7"
            v-html="pass.description"
          />
        </div>

        <div class="mt-4">
          <div v-if="!gifting && bookingEnabled && (hasMembership || hasActivePass)">
            <base-button
              variant="outline"
              class="w-full pointer-events-none"
              disabled
            >
              BEGIN NOW
            </base-button>
            <p class="mt-3 text-center text-balance text-xs text-muted-foreground">
              {{ activeReason }}
            </p>
          </div>
          <base-button
            v-else-if="gifting || bookingEnabled"
            variant="outline"
            class="w-full"
            @click="openPassModal(pass)"
          >
            {{ gifting ? "Gift This Pass" : "BEGIN NOW" }}
          </base-button>
        </div>
      </div>
    </div>
    <div v-else class="relative z-20 mt-16 text-center">
      <span class="text-lg text-primary-900 dark:text-primary-800">
        Space to breathe, but no plans here.
      </span>
      <p class="text-sm text-secondary-500 dark:text-secondary-400">
        This timeframe is currently an open canvas. To find the perfect
        supportive structure for your practice, please explore our other
        membership durations.
      </p>
    </div>

    <!-- Modals -->

    <MembershipPassBookingModal
      v-if="!gifting && selectedPass"
      :is-open="isPassModalOpen"
      :pass="selectedPass"
      @close="isPassModalOpen = false"
    />

    <MembershipBookingModal
      v-if="!gifting && selectedMembershipTier"
      :is-open="isMembershipModalOpen"
      :membership="selectedMembershipTier"
      :period="activePeriod"
      :price="selectedMembershipPrice"
      @close="isMembershipModalOpen = false"
    />
  </div>
</template>

<style scoped>
.gift-catalogue > .max-w-400 {
  padding-left: 0;
  padding-right: 0;
}

.gift-catalogue > .grid {
  margin-top: 2.5rem;
}

.gift-catalogue > .grid > div {
  min-height: 32rem;
}

.scale-102 {
  transform: scale(1.02);
}

.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
</style>
