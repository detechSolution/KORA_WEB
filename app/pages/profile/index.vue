<script setup lang="ts">
import type { Booking } from "~/data/profile";
import type { MemberBookingItem } from "~/types/member";
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import z from "zod";
import { useNotification } from "~/composables/use-notification";
import { usePagination } from "~/composables/use-pagination";
import { useAuthStore } from "~/stores/auth";
import { useMemberStore } from "~/stores/member";
import { getNepalDateString } from "~/utils/common";
import { getApiErrorMessage, isApiError } from "~/utils/error";
import { formatDate, formatPrice, formatShortDate } from "~/utils/format";
import { IMAGES } from "~/utils/images";
import { formatSessionLocation } from "~/utils/session";

definePageMeta({
  auth: true,
  layout: "default",
});

useSeoMeta({
  title: "Kora | Profile",
  description: "View and manage your Kora profile and bookings.",
});

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const memberStore = useMemberStore();
const { pagination } = usePagination(10);

const loading = ref(true);
const formRef = ref<InstanceType<typeof UForm> | null>(null);
const activeTab = ref("TODAY");
const activeSidebarTab = ref<"info" | "bookings" | "pass" | "password">("info");
const activePassTab = ref("ACTIVE");

const { success, error: showError } = useNotification();
const loadingPassword = ref(false);

const isVerifyModalOpen = ref(false);
const resendingVerification = ref(false);
const resendVerificationTimer = ref(0);
let resendVerificationInterval: ReturnType<typeof setInterval> | null = null;

function startResendTimer() {
  resendVerificationTimer.value = 60;
  if (resendVerificationInterval)
    clearInterval(resendVerificationInterval);
  resendVerificationInterval = setInterval(() => {
    if (resendVerificationTimer.value > 0) {
      resendVerificationTimer.value--;
    }
    else {
      if (resendVerificationInterval)
        clearInterval(resendVerificationInterval);
    }
  }, 1000);
}

onUnmounted(() => {
  if (resendVerificationInterval)
    clearInterval(resendVerificationInterval);
});

async function handleResendVerification(): Promise<void> {
  if (resendVerificationTimer.value > 0 || resendingVerification.value)
    return;
  try {
    resendingVerification.value = true;
    await authStore.resendVerificationEmail();
    success({ message: "Verification code sent! Please check your email." });
    startResendTimer();
  }
  catch (error: unknown) {
    showError({
      message: getApiErrorMessage(
        error,
        "Failed to resend verification code. Please try again.",
      ),
    });
  }
  finally {
    resendingVerification.value = false;
  }
}

const schema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),

    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .regex(/[A-Z]/, "New password must contain at least one uppercase letter")
      .regex(/\d/, "New password must contain at least one number")
      .regex(
        /[!@#$%^&*(),.?":{}|<>_\-\\[\]/+=~`';]/,
        "New password must contain at least one special character",
      ),

    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

type Schema = z.output<typeof schema>;
const passwordForm = reactive<Partial<Schema>>({
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

async function handleUpdatePassword() {
  try {
    await formRef.value?.validate();
  }
  catch {
    return;
  }

  try {
    loadingPassword.value = true;
    const payload = {
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    };
    await authStore.updatePassword(
      payload as { currentPassword: string; newPassword: string },
    );
    success({ message: "Password updated successfully." });
    passwordForm.currentPassword = "";
    passwordForm.newPassword = "";
    passwordForm.confirmPassword = "";
    await authStore.logout();
    await router.replace("/login");
  }
  catch (error: any) {
    showError({
      message: error?.data?.message || "Failed to update password.",
    });
  }
  finally {
    loadingPassword.value = false;
  }
}

const apiError = reactive({
  phone: null as string | null,
});
const profileSchema = z
  .object({
    fullName: z.string().min(1, "Full name is required"),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((val) => {
        if (!val)
          return true;
        // Accept international phone formats (optional leading '+', digits, spaces, hyphens, dots, parentheses)
        if (!/^\+?[\d\s\-().]+$/.test(val))
          return false;
        const digits = val.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      }, "Please enter a valid phone number (e.g. +1 555 123 4567 or 98XXXXXXXX)"),
    email: z.string().email("Invalid email address"),
    height: z.preprocess(
      value => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),

    weight: z.preprocess(
      value => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
    injuryHistory: z.string().optional(),
    preferences: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (apiError.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: apiError.phone,
      });
    }
  });

function setApiError(
  field: "phone",
  message: string,
): void {
  apiError[field] = message;
}

function clearApiError(): void {
  apiError.phone = null;
}

type ProfileSchema = z.output<typeof profileSchema>;
const profileForm = reactive<Partial<ProfileSchema>>({
  fullName: "",
  phone: "",
  email: "",
  height: undefined,
  weight: undefined,
  injuryHistory: "",
  preferences: "",
});

watch(() => profileForm.phone, clearApiError);

const profileFormRef = ref<InstanceType<typeof UForm> | null>(null);
const loadingProfile = ref(false);

// On phones the content is below the menu: slide down to it after a press.
const tabContent = ref<HTMLElement | null>(null);
async function showTabContent() {
  if (window.matchMedia("(min-width: 1024px)").matches)
    return;
  await nextTick();
  tabContent.value?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
}

function handleProfileTabClick(tab: "info" | "bookings" | "pass" | "password") {
  router.push({ query: { tab } });
  activeSidebarTab.value = tab;
  void showTabContent();

  if (tab === "pass") {
    const cachedUser = authStore.user;
    profileForm.fullName = cachedUser.name || "";
    profileForm.phone = cachedUser.phoneNumber || "";
    profileForm.email = cachedUser.email || "";
  }
}
function normalizeOptionalNumber(value: unknown): number | null {
  if (value === "" || value === null || value === undefined)
    return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function handleUpdateProfile() {
  try {
    await profileFormRef.value?.validate();
  }
  catch {
    return;
  }

  try {
    loadingProfile.value = true;
    // const trimmedPhone = profileForm.phone?.trim();
    const payload = {
      ...(profileForm.fullName ? { fullName: profileForm.fullName } : {}),
      // ...(trimmedPhone ? { phoneNumber: trimmedPhone } : {}),
      phoneNumber: profileForm.phone?.trim() || null,
      height: normalizeOptionalNumber(profileForm.height),
      weight: normalizeOptionalNumber(profileForm.weight),
      injuryHistory: profileForm.injuryHistory ?? "",
      preferences: profileForm.preferences ?? "",
    };
    await authStore.updateProfile(payload);
    await authStore.checkAuth(true);
    success({ message: "Profile updated successfully." });
  }
  catch (error: any) {
    const message = getApiErrorMessage(
      error,
      "Something went wrong. Please try again.",
    );
    if (isApiError(error)) {
      const errors = error.data?.errors as Array<{ code?: string; message?: string }> | undefined;
      const phoneError = errors?.find(
        (item: { code?: string; message?: string }) => item.code === "users.phone_number.required",
      );
      switch (error.data.code || phoneError?.code) {
        case "users.phone_number.required":
          setApiError("phone", phoneError?.message || message);
          try {
            await profileFormRef.value?.validate();
          }
          catch {
            // The validation error is expected; UForm displays it below the phone field.
          }
          return;
      }
    }
    showError({ message });
  }
  finally {
    loadingProfile.value = false;
  }
}

const dashboardData = computed(() => memberStore.dashboardData);
const profileData = computed(() => dashboardData.value?.profile);
const summaryData = computed(() => dashboardData.value?.summary);
const membershipData = computed(() => dashboardData.value?.membership);

const membershipFreeze = computed(() => {
  return (
    authStore.user?.membershipFreeze
    || (membershipData.value as any)?.membershipFreeze
    || (dashboardData.value as any)?.membershipFreeze
    || null
  );
});

const hasFreezeDates = computed(() => {
  return Boolean(
    membershipFreeze.value
    && membershipFreeze.value.startsOn
    && membershipFreeze.value.endsOn,
  );
});

const isFreezeActive = computed(() => {
  const startsOn = membershipFreeze.value?.startsOn;
  const endsOn = membershipFreeze.value?.endsOn;
  if (typeof startsOn !== "string" || typeof endsOn !== "string")
    return false;

  const toLocalDay = (value: string): number => {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const date = dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(value);
    if (Number.isNaN(date.getTime()))
      return Number.NaN;
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  };

  const startDay = toLocalDay(startsOn);
  const endDay = toLocalDay(endsOn);
  const today = new Date(`${getNepalDateString()}T00:00:00`);

  return Number.isFinite(startDay)
    && Number.isFinite(endDay)
    && today.getTime() >= startDay
    && today.getTime() <= endDay;
});

function mapBookingType(itemType: string): Booking["type"] {
  const normalized = itemType.toLowerCase();
  if (normalized === "spa")
    return "Spa";
  if (normalized === "pass" || normalized === "passes")
    return "Pass";
  return "Session";
}

function extractTimeFromIso(value?: string): string {
  if (!value)
    return "";
  const match = /T(\d{2}:\d{2})/.exec(value);
  return match?.[1] ?? "";
}

function resolveBookingDisplayAmount(
  totalAmount: number,
  quantity: number,
  activeCount: number,
  cancelledCount: number,
  isCancelledTab: boolean,
): number {
  if (quantity <= 0)
    return totalAmount;
  if (isCancelledTab) {
    if (cancelledCount > 0 && cancelledCount < quantity)
      return Math.round((totalAmount * cancelledCount * 100) / quantity) / 100;
    return totalAmount;
  }
  if (activeCount < quantity)
    return Math.round((totalAmount * activeCount * 100) / quantity) / 100;
  return totalAmount;
}

async function fetchBookings() {
  try {
    loading.value = true;
    const statusMap: Record<string, string> = {
      TODAY: "today",
      UPCOMING: "upcoming",
      PAST: "past",
      CANCELED: "cancelled",
    };
    const params = {
      status: statusMap[activeTab.value],
      page: pagination.value.page,
      limit: pagination.value.pageSize,
    };
    await memberStore.getBookings(params);
  }
  catch (error) {
    console.error("Error fetching bookings:", error);
  }
  finally {
    loading.value = false;
  }
}

const user = computed(() => {
  return {
    name: profileData.value?.fullName || "",
    initials: profileData.value?.initials || "",
    email: profileData.value?.email || "",
    phone: profileData.value?.phoneNumber || "",
    // memberSince is a full timestamp: always show the Nepal date.
    memberSince: profileData.value?.memberSince
      ? new Date(profileData.value.memberSince).toLocaleDateString("en-US", {
          timeZone: "Asia/Kathmandu",
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "",
    isMember: membershipData.value?.isActive || false,
    membership: {
      hasPlan: Boolean(
        (membershipData.value
          && (membershipData.value.planId
            || (membershipData.value as any).membershipPlanId))
          || authStore.user?.membership
          || hasFreezeDates.value,
      ),
      name:
        membershipData.value?.planName
        || authStore.user?.membership?.plan?.name
        || "Active Membership",
      startDate: formatDate(
        membershipData.value?.subscriptionStartDate
        || (membershipData.value as any)?.validFrom
        || authStore.user?.membership?.validFrom
        || "",
      ),
      endDate: formatDate(
        membershipData.value?.subscriptionEndDate
        || (membershipData.value as any)?.validTo
        || authStore.user?.membership?.validTo
        || "",
      ),
      subtitle: "",
      period:
        membershipData.value?.frequencyLabel
        || authStore.user?.membership?.option?.frequency
        || "",
      tier:
        membershipData.value?.planName
        || authStore.user?.membership?.plan?.name
        || "",
      billing: membershipData.value
        ? `${membershipData.value.currency} ${membershipData.value.price}`
        : authStore.user?.membership
          ? `${authStore.user.membership.plan?.currency || "NPR"} ${authStore.user.membership.option?.price || ""}`
          : "",
      benefit: membershipData.value?.memberBenefitPercent
        ? `${membershipData.value.memberBenefitPercent}% off`
        : "",
    },
    stats: {
      todayBookings: summaryData.value?.todayBookings || 0,
      totalBookings: summaryData.value?.totalBookings || 0,
      upcoming: summaryData.value?.upcomingBookings || 0,
      canceled: (summaryData.value?.cancelledBookings || 0),
    },
  };
});

const filteredBookings = computed<Booking[]>(() => {
  const data = memberStore.bookingsData?.data || [];
  const isCancelledTab = activeTab.value === "CANCELED";

  return data.flatMap((b) => {
    const items: MemberBookingItem[] = b.items && b.items.length > 0
      ? b.items
      : [
          {
            id: b.id,
            itemType: b.itemType,
            roomType: b.roomType ?? null,
            venue: b.venue ?? null,
            venueType: b.venueType ?? null,
            location: b.location ?? null,
            referenceId: b.productId ?? 0,
            title: b.itemName,
            description: null,
            status: b.status,
            quantity: 1,
            quantityCancelled: b.status === "cancelled" ? 1 : 0,
            remainingQuantity: b.status === "cancelled" ? 0 : 1,
            unitAmount: b.originalAmount ?? b.amount ?? 0,
            totalAmount: b.amount ?? 0,
            currency: b.currency || "NPR",
            bookingDate: b.bookedFor ? b.bookedFor.slice(0, 10) : "",
            bookingTime: b.bookingTime || extractTimeFromIso(b.bookedFor),
            scheduledAt: b.bookedFor,
          },
        ];

    return items.map((item) => {
      const quantity = item.quantity ?? 1;
      const quantityCancelled = item.quantityCancelled ?? 0;
      const remainingQuantity = item.remainingQuantity ?? Math.max(0, quantity - quantityCancelled);
      const totalAmount = item.totalAmount !== undefined ? item.totalAmount : b.amount;
      const unitAmount = item.unitAmount ?? (quantity > 0 ? Math.round((totalAmount * 100) / quantity) / 100 : totalAmount);
      const currency = item.currency || b.currency || "NPR";
      const displayAmount = resolveBookingDisplayAmount(
        totalAmount,
        quantity,
        remainingQuantity,
        quantityCancelled,
        isCancelledTab,
      );
      const scheduledSource = item.bookingDate || item.scheduledAt || b.bookedFor || b.bookedAt;

      return {
        id: item.id,
        bookingId: b.id,
        uniqueId: b.items && b.items.length > 0 ? `${b.id}-${item.id}` : b.id.toString(),
        bookingCode: b.bookingCode,
        title: item.title,
        type: mapBookingType(item.itemType),
        date: formatShortDate(scheduledSource),
        time: item.bookingTime || b.bookingTime || extractTimeFromIso(item.scheduledAt || b.bookedFor),
        bookingDate: item.bookingDate || (b.bookedFor ? b.bookedFor.slice(0, 10) : ""),
        scheduledAt: item.scheduledAt || b.bookedFor,
        location: formatSessionLocation(
          item.venue || item.location || b.venue || b.location,
          item.venueType ?? b.venueType,
        ),
        description: item.description
          ? item.description.replace(/<[^>]*>?/g, "")
          : "",
        currency,
        quantity,
        quantityCancelled,
        remainingQuantity,
        unitAmount,
        totalAmount,
        price: `${currency} ${formatPrice(displayAmount)}`,
        image: b.bannerUrl ?? undefined,
        status: item.status || activeTab.value,
        productId: item.referenceId || b.productId || undefined,
        itemType: item.itemType,
        refundStatus: b.refundStatus,
        visitors: b.visitors || [],
      };
    });
  });
});

const tabs = computed(() => {
  const pastCount = summaryData.value?.pastBookings || 0;

  return [
    { value: "TODAY", label: `TODAY (${user.value.stats.todayBookings})` },
    { value: "UPCOMING", label: `UPCOMING (${user.value.stats.upcoming})` },
    { value: "PAST", label: `PAST (${pastCount})` },
    { value: "CANCELED", label: `CANCELLED (${user.value.stats.canceled})` },
  ];
});

const filteredPasses = computed(() => {
  const passes = dashboardData.value?.passes || [];
  return passes.filter(p => p.status.toUpperCase() === activePassTab.value);
});

// With a membership or a pass no other pass can be bought (same rule as on the
// Membership page), so the button is replaced by the reason.
const noNewPassReason = computed(() => {
  if (authStore.user?.membership?.membershipPlanId)
    return "Your membership already includes what a pass offers.";
  if (filteredPasses.value.length > 0)
    return "You can get a new pass after this one ends.";
  return "";
});

watch(activeTab, async () => {
  pagination.value.page = 1;
  await fetchBookings();
});

watch(
  () => route.query.tab,
  (tab) => {
    const selectedTab = Array.isArray(tab) ? tab[0] : tab;

    if (selectedTab === "bookings") {
      activeSidebarTab.value = "bookings";
    }
  },
  { immediate: true },
);

onMounted(async () => {
  const cachedUser = authStore.user;
  profileForm.fullName = cachedUser.name || "";
  profileForm.phone = cachedUser.phoneNumber || "";
  profileForm.email = cachedUser.email || "";

  if (cachedUser.profile) {
    profileForm.height = cachedUser.profile.height ?? undefined;
    profileForm.weight = cachedUser.profile.weight ?? undefined;
    profileForm.injuryHistory = cachedUser.profile.injuryHistory || "";
    profileForm.preferences = cachedUser.profile.preferences || "";
  }

  await memberStore.getDashboard();
  // Nothing today but bookings later: open those (the watch on activeTab loads them).
  if (activeTab.value === "TODAY" && !user.value.stats.todayBookings && user.value.stats.upcoming)
    activeTab.value = "UPCOMING";
  else
    await fetchBookings();

  if (
    route.query.verify === "true"
    && authStore.user.isEmailVerified === false
  ) {
    isVerifyModalOpen.value = true;
  }
});
</script>

<template>
  <div
    class="relative bg-background dark:bg-secondary-900 text-foreground dark:text-white min-h-screen pt-16 overflow-hidden font-sans"
  >
    <!-- Premium absolute-positioned foliage watermark overlay (Right) -->
    <div
      class="absolute top-0 right-0 w-76 h-76 xl:w-80 xl:h-80 pointer-events-none select-none z-0 opacity-20 dark:opacity-30"
    >
      <img
        :src="IMAGES.LEAF"
        alt="Kora foliage right"
        class="w-full h-full object-cover"
      >
    </div>

    <div class="relative z-10 max-w-400 mx-auto mb-20 px-4 md:px-8 lg:px-12">
      <!-- Top Header / User Info -->
      <div
        class="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12"
      >
        <div class="flex items-center gap-6">
          <!-- Avatar -->
          <div
            class="w-24 h-24 bg-[#B59A6D] text-white flex items-center justify-center text-3xl font-serif rounded-sm shadow-sm shrink-0"
          >
            {{ user.initials }}
          </div>
          <!-- Details -->
          <div class="flex flex-col">
            <div class="flex items-center gap-4 mb-2">
              <h1
                class="font-serif text-4xl md:text-5xl font-normal tracking-wide text-foreground"
              >
                {{ user.name }}
              </h1>
            </div>
            <div
              class="flex flex-wrap items-center gap-6 text-sm text-stone-400 font-light"
            >
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-mail" class="w-4 h-4" />
                <span>{{ user.email }}</span>
              </div>
              <div v-if="user.phone" class="flex items-center gap-2">
                <UIcon name="i-lucide-phone" class="w-4 h-4" />
                {{ user.phone }}
              </div>
              <div
                v-if="user.membership.hasPlan"
                class="flex items-center gap-2"
              >
                <UIcon name="i-lucide-calendar" class="w-4 h-4" />
                Member Since: {{ user.memberSince }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Stats Row -->
      <div class="grid grid-cols-3 gap-2 sm:gap-6 mb-8 md:mb-16">
        <!-- Card 1 -->
        <div
          class="bg-card border border-border rounded-sm p-3 sm:p-6 flex flex-col justify-between h-20 sm:h-28"
        >
          <div
            class="flex items-center gap-1.5 sm:gap-2 text-[10px] font-normal tracking-wide sm:tracking-widest uppercase text-stone-500 dark:text-stone-400"
          >
            <UIcon
              name="i-lucide-calendar"
              class="w-3.5 h-3.5 text-[#B59A6D]"
            />
            TOTAL
          </div>
          <div class="font-serif lining-nums text-2xl sm:text-3xl text-foreground">
            {{ user.stats.totalBookings }}
          </div>
        </div>
        <!-- Card 2 -->
        <div
          class="bg-card border border-border rounded-sm p-3 sm:p-6 flex flex-col justify-between h-20 sm:h-28"
        >
          <div
            class="flex items-center gap-1.5 sm:gap-2 text-[10px] font-normal tracking-wide sm:tracking-widest uppercase text-stone-500 dark:text-stone-400"
          >
            <UIcon name="i-lucide-clock" class="w-3.5 h-3.5 text-[#B59A6D]" />
            UPCOMING
          </div>
          <div class="font-serif lining-nums text-2xl sm:text-3xl text-foreground">
            {{ user.stats.upcoming }}
          </div>
        </div>
        <!-- Card 3 -->
        <div
          class="bg-card border border-border rounded-sm p-3 sm:p-6 flex flex-col justify-between h-20 sm:h-28"
        >
          <div
            class="flex items-center gap-1.5 sm:gap-2 text-[10px] font-normal tracking-wide sm:tracking-widest uppercase text-stone-500 dark:text-stone-400"
          >
            <UIcon
              name="i-lucide-x-square"
              class="w-3.5 h-3.5 text-[#B59A6D]"
            />
            CANCELLED
          </div>
          <div class="font-serif lining-nums text-2xl sm:text-3xl text-foreground">
            {{ user.stats.canceled }}
          </div>
        </div>
      </div>

      <!-- Main Layout: Sidebar + Content -->
      <div class="flex flex-col lg:flex-row gap-5 lg:gap-8">
        <!-- Sidebar -->
        <div class="w-full lg:w-[280px] shrink-0">
          <div class="bg-card border border-border rounded-sm p-4">
            <button
              class="w-full flex items-center justify-start px-6 py-3.5 text-xs font-bold tracking-widest uppercase transition-colors"
              :class="
                activeSidebarTab === 'info'
                  ? 'bg-[#B59A6D] text-white'
                  : 'text-secondary-900 dark:text-stone-300 hover:bg-[#C9A55A1A]'
              "
              @click="handleProfileTabClick('info')"
            >
              MY INFO
            </button>
            <button
              class="w-full flex items-center justify-start px-6 py-3.5 text-xs font-bold tracking-widest uppercase transition-colors"
              :class="
                activeSidebarTab === 'bookings'
                  ? 'bg-[#B59A6D] text-white'
                  : 'text-secondary-900 dark:text-stone-300 hover:bg-[#C9A55A1A]'
              "
              @click="handleProfileTabClick('bookings')"
            >
              MY BOOKINGS
            </button>
            <button
              class="w-full flex items-center justify-start px-6 py-3.5 text-xs font-bold tracking-widest uppercase transition-colors"
              :class="
                activeSidebarTab === 'pass'
                  ? 'bg-[#B59A6D] text-white'
                  : 'text-secondary-900 dark:text-stone-300 hover:bg-[#C9A55A1A]'
              "
              @click="handleProfileTabClick('pass')"
            >
              MY PASS
            </button>
            <button
              class="w-full flex items-center justify-start px-6 py-3.5 text-xs font-bold tracking-widest uppercase transition-colors"
              :class="
                activeSidebarTab === 'password'
                  ? 'bg-[#B59A6D] text-white'
                  : 'text-secondary-900 dark:text-stone-300 hover:bg-[#C9A55A1A]'
              "
              @click="handleProfileTabClick('password')"
            >
              UPDATE PASSWORD
            </button>
          </div>
        </div>

        <!-- Content -->
        <div ref="tabContent" class="flex-1 min-w-0 scroll-mt-36">
          <!-- MY INFO CONTENT -->
          <div v-if="activeSidebarTab === 'info'" class="flex flex-col gap-10">
            <!-- Email Verification Pending Notice -->
            <div
              v-if="authStore.isAuthenticated && authStore.user.isEmailVerified === false"
              class="bg-white dark:bg-[#1b1815] border border-border rounded-sm p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
            >
              <div class="flex items-start md:items-center gap-4">
                <div
                  class="w-10 h-10 border border-border flex items-center justify-center rounded-xs text-primary-700 bg-amber-500/10 shrink-0"
                >
                  <UIcon name="i-lucide-mail-warning" class="w-5 h-5" />
                </div>
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <h4 class="font-serif text-xl text-foreground font-normal">
                      Email Verification Pending
                    </h4>
                    <span
                      class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-xs bg-[#FEF3C7] dark:bg-[#322313] text-primary-800 dark:text-amber-400 border border-amber-500/30"
                    >
                      Action Required
                    </span>
                  </div>
                  <p
                    class="text-sm text-secondary-400 font-light leading-relaxed"
                  >
                    Your email address
                    <strong class="text-foreground font-medium">{{
                      user.email
                    }}</strong>
                    is not verified yet. Please verify your email to enable
                    bookings.
                  </p>
                </div>
              </div>

              <div
                class="flex items-center gap-3 shrink-0 w-full md:w-auto justify-end"
              >
                <button
                  type="button"
                  class="text-sm text-[#B59A6D] hover:underline disabled:opacity-50 cursor-pointer font-medium"
                  :disabled="
                    resendVerificationTimer > 0 || resendingVerification
                  "
                  @click="handleResendVerification"
                >
                  <span v-if="resendingVerification">Sending...</span>
                  <span v-else-if="resendVerificationTimer > 0">Resend ({{ resendVerificationTimer }}s)</span>
                  <span v-else>Resend Code</span>
                </button>
                <base-button
                  class="h-9 px-4 text-xs tracking-wider"
                  @click="isVerifyModalOpen = true"
                >
                  VERIFY EMAIL
                </base-button>
              </div>
            </div>

            <!-- Membership -->
            <div
              v-if="user.membership.hasPlan"
              class="bg-[#C9A55A1A] border border-border rounded-sm p-6"
            >
              <div
                class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4"
              >
                <div class="flex items-center gap-4">
                  <div
                    class="w-10 h-10 border border-[#B59A6D] flex items-center justify-center rounded-xs text-[#B59A6D]"
                  >
                    <UIcon name="i-lucide-star" class="w-5 h-5" />
                  </div>
                  <div>
                    <h4 class="font-serif text-2xl text-foreground font-normal">
                      {{ user.membership.name }}
                    </h4>
                    <p
                      class="text-[9px] font-bold tracking-widest uppercase text-stone-400 mt-1"
                    >
                      {{ user.membership.subtitle || "DEEPEN THE PRACTICE" }}
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <span
                    v-if="isFreezeActive"
                    class="border border-sky-400/40 bg-sky-500/10 text-sky-500 dark:text-sky-400 text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-xs flex items-center gap-1.5"
                  >
                    <UIcon name="i-lucide-snowflake" class="w-3.5 h-3.5" />
                    FROZEN
                  </span>
                  <div
                    v-if="user.membership.period"
                    class="border border-[#B59A6D] text-[#B59A6D] text-[10px] font-bold tracking-widest uppercase px-4 py-1.5 rounded-xs"
                  >
                    {{ user.membership.period }}
                  </div>
                </div>
              </div>

              <!-- Freeze Period Notice -->
              <div
                v-if="hasFreezeDates"
                class="mt-4 p-4 rounded-xs bg-sky-500/10 border border-sky-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div class="flex items-center gap-3">
                  <div
                    class="w-9 h-9 rounded-full bg-sky-500/20 text-sky-500 dark:text-sky-400 flex items-center justify-center shrink-0"
                  >
                    <UIcon name="i-lucide-snowflake" class="w-4 h-4" />
                  </div>
                  <div>
                    <div
                      class="font-medium text-foreground flex items-center gap-2"
                    >
                      <span>Membership Freeze</span>
                      <span
                        v-if="membershipFreeze?.status"
                        class="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-xs bg-sky-500/20 text-sky-500 dark:text-sky-400 border border-sky-500/30"
                      >
                        {{ membershipFreeze.status }}
                      </span>
                    </div>
                    <div
                      v-if="membershipFreeze?.reason"
                      class="text-secondary-400 text-[11px] mt-0.5 capitalize"
                    >
                      Reason: {{ membershipFreeze.reason }}
                    </div>
                  </div>
                </div>

                <div class="text-left sm:text-right shrink-0">
                  <div
                    class="text-[9px] font-bold tracking-widest uppercase text-stone-400 mb-0.5"
                  >
                    FREEZE DATES
                  </div>
                  <div class="text-sm font-serif text-foreground font-medium">
                    {{ formatDate(membershipFreeze.startsOn) }} &ndash;
                    {{ formatDate(membershipFreeze.endsOn) }}
                  </div>
                </div>
              </div>

              <div
                class="grid grid-cols-1 pt-4 mt-4 border-t border-border/40 gap-4"
                :class="hasFreezeDates ? 'sm:grid-cols-4' : 'sm:grid-cols-3'"
              >
                <div v-if="user.membership.startDate">
                  <div
                    class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                  >
                    MEMBERSHIP STARTS
                  </div>
                  <div class="text-base text-foreground font-serif">
                    {{ user.membership.startDate }}
                  </div>
                </div>

                <div v-if="user.membership.endDate">
                  <div
                    class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                  >
                    MEMBERSHIP ENDS
                  </div>
                  <div class="text-base text-foreground font-serif">
                    {{ user.membership.endDate }}
                  </div>
                </div>

                <!-- <div v-if="hasFreezeDates">
                  <div
                    class="text-[9px] font-bold tracking-widest uppercase text-sky-500 dark:text-sky-400/90 mb-1 flex items-center gap-1"
                  >
                    <UIcon name="i-lucide-snowflake" class="w-3 h-3 text-sky-400" />
                    FREEZE PERIOD
                  </div>
                  <div class="text-base text-foreground font-serif">
                    {{ formatDate(membershipFreeze!.startsOn as string) }} &ndash; {{ formatDate(membershipFreeze!.endsOn as string) }}
                  </div>
                </div> -->

                <div :class="hasFreezeDates ? 'sm:text-right' : 'text-right'">
                  <div
                    class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                  >
                    BILLING
                  </div>
                  <div class="text-xl text-foreground font-number">
                    {{ user.membership.billing }}
                  </div>
                </div>
              </div>
            </div>

            <div
              v-else
              class="bg-card border border-border rounded-sm p-8 flex flex-col items-center justify-center text-center"
            >
              <div
                class="w-14 h-14 border border-border bg-[#C9A55A1A] flex items-center justify-center text-[#B59A6D] rounded-full mb-4"
              >
                <UIcon name="i-lucide-award" class="w-6 h-6" />
              </div>
              <h4 class="font-serif text-2xl text-foreground mb-2">
                No Active Membership
              </h4>
              <p class="text-sm text-stone-400 font-light mb-6">
                Elevate your experience with an exclusive Kora membership and
                unlock premium benefits.
              </p>
              <base-button
                variant="outline"
                class="w-full sm:w-auto px-8"
                @click="router.push('/membership')"
              >
                Explore Memberships
              </base-button>
            </div>

            <UForm
              ref="profileFormRef"
              :schema="profileSchema"
              :state="profileForm"
              @submit="handleUpdateProfile"
            >
              <!-- Personal Details Form -->
              <div>
                <div class="flex flex-col mb-6">
                  <h3
                    class="flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-[#B59A6D]"
                  >
                    <UIcon name="i-lucide-file-text" class="w-4 h-4" />
                    PERSONAL DETAILS
                  </h3>
                </div>

                <div class="border-b border-border">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <base-input
                      v-model="profileForm.fullName"
                      name="fullName"
                      type="text"
                      label="FULL NAME"
                      placeholder="Enter your full name"
                    />

                    <base-input
                      v-model="profileForm.phone"
                      name="phone"
                      type="text"
                      label="PHONE NUMBER"
                      placeholder="Enter your phone number"
                    />

                    <div>
                      <div class="flex items-center justify-between mb-1.5">
                        <label
                          class="text-[11px] font-bold tracking-widest text-[#B59A6D] uppercase"
                        >
                          EMAIL ADDRESS
                        </label>
                        <button
                          v-if="authStore.isAuthenticated && authStore.user.isEmailVerified === false"
                          type="button"
                          class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-xs bg-amber-500/15 text-amber-400 border border-amber-500/30 cursor-pointer hover:bg-amber-500/25 transition-colors"
                          @click="isVerifyModalOpen = true"
                        >
                          Verify Now
                        </button>
                        <span
                          v-else-if="authStore.isAuthenticated"
                          class="text-[10px] uppercase font-medium tracking-wider text-emerald-400 flex items-center gap-1"
                        >
                          <UIcon name="i-lucide-check-circle" class="w-3 h-3" />
                          Verified
                        </span>
                      </div>
                      <base-input
                        v-model="profileForm.email"
                        name="email"
                        type="email"
                        placeholder="Enter your email"
                        disabled
                      />
                    </div>
                  </div>
                </div>
              </div>

              <!-- Health & Preferences Form -->
              <div>
                <div class="flex flex-col mb-6">
                  <h3
                    class="flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-[#B59A6D]"
                  >
                    <UIcon
                      name="i-lucide-heart-pulse"
                      class="w-4 h-4 text-[#B59A6D]"
                    />
                    HEALTH & PREFERENCES
                  </h3>
                </div>

                <div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <base-input
                      v-model="profileForm.height"
                      name="height"
                      type="number"
                      label="HEIGHT"
                      placeholder="Enter height in centimeter"
                      @keydown="preventInvalidNumberInput"
                    />

                    <base-input
                      v-model="profileForm.weight"
                      name="weight"
                      type="number"
                      label="WEIGHT"
                      placeholder="Enter weight in kg"
                      @keydown="preventInvalidNumberInput"
                    />

                    <base-input
                      v-model="profileForm.injuryHistory"
                      name="injuryHistory"
                      type="text"
                      label="INJURY HISTORY"
                      placeholder="Enter your injury history"
                    />

                    <base-input
                      v-model="profileForm.preferences"
                      name="preferences"
                      type="text"
                      label="PREFERENCE"
                      placeholder="Enter your preferences"
                    />
                  </div>
                  <div
                    class="flex justify-end pt-6 border-t border-border mt-4"
                  >
                    <base-button
                      type="submit"
                      :loading="loadingProfile"
                      class="px-6"
                    >
                      SAVE CHANGES
                    </base-button>
                  </div>
                </div>
              </div>
            </UForm>
          </div>

          <!-- MY BOOKINGS CONTENT -->
          <div v-if="activeSidebarTab === 'bookings'">
            <div
              class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8"
            >
              <h3
                class="flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-[#B59A6D]"
              >
                <UIcon name="i-lucide-calendar-days" class="w-4 h-4" />
                BOOKINGS
              </h3>
              <div class="w-full overflow-x-auto no-scrollbar">
                <ClassFilter
                  v-model="activeTab"
                  :filters="tabs"
                  button-class="text-[9px] xl:text-xs"
                />
              </div>
            </div>

            <!-- Bookings List -->
            <div v-if="loading">
              <ProfileBookingSkeleton />
            </div>
            <div v-else>
              <div
                v-if="['TODAY', 'UPCOMING'].includes(activeTab) && filteredBookings.length > 0"
                class="flex items-start sm:items-center gap-2.5 px-4 py-3 mb-2 rounded-sm bg-[#C9A55A1A] border border-border text-xs text-stone-600 dark:text-stone-300 font-light"
              >
                <UIcon name="i-lucide-info" class="w-4 h-4 text-[#B59A6D] shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Online cancellation closes 5 hours before the start (24 hours for spa). Please contact reception.
                </span>
              </div>

              <div v-if="filteredBookings.length > 0" class="flex flex-col">
                <ProfileBookingItem
                  v-for="booking in filteredBookings"
                  :key="booking.uniqueId || booking.id"
                  :booking="booking"
                  :active-tab="activeTab"
                  @fetch-bookings="fetchBookings"
                  @fetch-dashboard-data="memberStore.getDashboard"
                />
              </div>
              <div
                v-else
                class="py-20 flex flex-col items-center justify-center text-center"
              >
                <div
                  class="w-14 h-14 border border-border bg-card flex items-center justify-center text-[#B59A6D] rounded-sm mb-6"
                >
                  <UIcon name="i-lucide-calendar" class="w-6 h-6" />
                </div>
                <h4 class="font-serif text-2xl text-foreground mb-3">
                  No Bookings Found
                </h4>
                <p class="text-sm text-stone-400 font-light">
                  Book sessions, spa or passes to begin your ritual
                </p>
              </div>
            </div>
            <base-pagination
              :page="pagination.page"
              :total="memberStore.bookingsData?.meta?.total || 0"
              :items-per-page="pagination.pageSize"
              :disabled="memberStore.loading"
              @update:page="
                (v) => {
                  pagination.page = v;
                  fetchBookings();
                }
              "
            />
          </div>

          <!-- MY PASSES CONTENT -->
          <div v-if="activeSidebarTab === 'pass'">
            <div
              class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8"
            >
              <div>
                <h3
                  class="flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-[#B59A6D] mb-2"
                >
                  <UIcon name="i-lucide-ticket" class="w-4 h-4" />
                  MY PASSES
                </h3>
                <p class="text-sm text-stone-500 dark:text-stone-400 font-light">
                  View your active and upcoming passes.
                </p>
                <p v-if="noNewPassReason" class="mt-1 text-sm text-stone-500 dark:text-stone-400 font-light">
                  {{ noNewPassReason }}
                </p>
              </div>
              <base-button
                v-if="!noNewPassReason"
                :to="{ path: '/membership', query: { tab: 'passes' } }"
              >
                PURCHASE NEW PASS
              </base-button>
            </div>

            <div
              v-if="filteredPasses.length > 0"
              class="flex flex-col gap-6 mb-8"
            >
              <div
                v-for="pass in filteredPasses"
                :key="pass.id"
                class="bg-card border border-border rounded-sm flex flex-col md:flex-row overflow-hidden"
              >
                <div
                  class="bg-[#F3EFE9] dark:bg-[#2A2621] w-full md:w-[280px] p-6 flex flex-col justify-between shrink-0 relative"
                >
                  <div
                    class="absolute top-0 right-0 w-full h-full pointer-events-none select-none opacity-20 dark:opacity-10"
                  >
                    <img
                      :src="IMAGES.LEAF"
                      class="w-full h-full object-cover"
                    >
                  </div>
                  <div class="relative z-10 flex justify-end mb-8">
                    <UIcon
                      name="i-lucide-star"
                      class="w-6 h-6 text-[#B59A6D]"
                    />
                  </div>
                  <div class="relative z-10">
                    <h3 class="font-serif text-3xl text-foreground mb-1">
                      KORA
                    </h3>
                    <p
                      class="text-sm font-light text-foreground mb-4 uppercase"
                    >
                      {{ pass.name }}
                    </p>
                  </div>
                  <div class="relative z-10 mt-12">
                    <p
                      class="text-[9px] font-bold tracking-widest uppercase text-[#B59A6D]"
                    >
                      DEEPEN THE PRACTICE
                    </p>
                  </div>
                </div>

                <div class="p-6 md:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <div
                      class="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8 border-b border-border pb-8"
                    >
                      <div>
                        <div
                          class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                        >
                          PASS TYPE
                        </div>
                        <div class="text-lg font-serif text-foreground">
                          {{ pass.name }}
                        </div>
                      </div>
                      <div>
                        <div
                          class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                        >
                          PURCHASED ON
                        </div>
                        <div
                          class="flex items-center gap-2 text-sm text-foreground"
                        >
                          <UIcon
                            name="i-lucide-calendar"
                            class="w-4 h-4 text-stone-400"
                          />
                          {{ formatDate(pass.startsOn) }}
                        </div>
                      </div>
                    </div>

                    <div
                      class="text-[10px] font-bold tracking-widest uppercase text-stone-500 mb-4"
                    >
                      PASS DETAILS
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                      <div>
                        <div
                          class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                        >
                          Valid From
                        </div>
                        <div class="text-sm text-foreground">
                          {{ formatDate(pass.startsOn) }}
                        </div>
                      </div>
                      <div>
                        <div
                          class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                        >
                          Valid Until
                        </div>
                        <div class="text-sm text-foreground">
                          {{ formatDate(pass.endsOn) }}
                        </div>
                      </div>
                      <div>
                        <div
                          class="text-[9px] font-bold tracking-widest uppercase text-stone-500 mb-1"
                        >
                          Total Price
                        </div>
                        <div class="text-sm text-foreground">
                          {{ pass.currency }} {{ pass.price }}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              v-else
              class="py-12 flex flex-col items-center justify-center text-center bg-card border border-border rounded-sm mb-8"
            >
              <div
                class="w-14 h-14 border border-border bg-[#C9A55A1A] flex items-center justify-center text-[#B59A6D] rounded-full mb-4"
              >
                <UIcon name="i-lucide-ticket" class="w-6 h-6" />
              </div>
              <h4 class="font-serif text-2xl text-foreground mb-2">
                No Passes Found
              </h4>
              <p class="text-sm text-stone-400 font-light mb-6">
                You do not have any {{ activePassTab.toLowerCase() }} passes.
              </p>
            </div>
          </div>

          <!-- UPDATE PASSWORD CONTENT -->
          <div v-if="activeSidebarTab === 'password'">
            <h3
              class="flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-[#B59A6D] mb-6"
            >
              <UIcon name="i-lucide-lock" class="w-4 h-4" />
              CHANGE PASSWORD
            </h3>

            <div
              class="bg-[#C9A55A1A] border border-border rounded-sm p-6 mb-8"
            >
              <h4 class="text-sm font-bold text-foreground mb-3">
                Password Requirements
              </h4>
              <ul
                class="text-xs text-stone-400 space-y-1.5 list-disc list-inside"
              >
                <li>At least 8 characters long</li>
                <li>At least one uppercase (capital) letter</li>
                <li>At least one number</li>
                <li>At least one special symbol</li>
              </ul>
            </div>

            <UForm
              ref="formRef"
              :schema="schema"
              :state="passwordForm"
              class="space-y-6 mb-8 max-w-xl"
              @submit="handleUpdatePassword"
            >
              <base-input
                v-model="passwordForm.currentPassword"
                name="currentPassword"
                type="password"
                label="CURRENT PASSWORD"
                placeholder="Enter your current password"
              />

              <base-input
                v-model="passwordForm.newPassword"
                name="newPassword"
                type="password"
                label="NEW PASSWORD"
                placeholder="Enter your new password"
              />

              <base-input
                v-model="passwordForm.confirmPassword"
                name="confirmPassword"
                type="password"
                label="CONFIRM NEW PASSWORD"
                placeholder="Confirm your new password"
              />

              <base-button
                type="submit"
                :loading="loadingPassword"
                class="mt-6"
              >
                UPDATE PASSWORD
              </base-button>
            </UForm>
          </div>
        </div>
      </div>
    </div>

    <profile-verify-email-modal
      :open="isVerifyModalOpen"
      :email="user.email"
      @close="isVerifyModalOpen = false"
    />
  </div>
</template>

<style scoped></style>
