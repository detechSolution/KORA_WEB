<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { getHttp } from "~/composables/use-api";
import { API_ENDPOINTS } from "~/config/constants";
import { getApiErrorMessage } from "~/utils/error";

definePageMeta({ layout: "default" });
useSeoMeta({
  title: "Kora | Founding Circle Priority Access",
  description:
    "Join KORA's Founding Circle for a private invitation and early access ahead of our public opening.",
});

const interests = [
  { label: "Founding Membership", value: "Founding Membership" },
  { label: "Movement & Strength", value: "Movement & Strength" },
  { label: "Thermal Recovery & Pool", value: "Thermal Recovery & Pool" },
  { label: "Yoga & Breathwork", value: "Yoga & Breathwork" },
  { label: "Spa & Bodywork", value: "Spa & Bodywork" },
  { label: "Private Coaching / PT", value: "Private Coaching / PT" },
  { label: "Physiotherapy & Rehab", value: "Physiotherapy & Rehab" },
  {
    label: "Nourishing Cafe & Community",
    value: "Nourishing Cafe & Community",
  },
  { label: "Corporate / Group Access", value: "Corporate / Group Access" },
];

const http = getHttp();
const form = reactive({ fullName: "", email: "", whatsappNumber: "+977 " });
const selectedInterests = ref<string[]>([]);
const loading = ref(false);
const errorMessage = ref("");
const submitted = ref(false);
const firstName = computed(() => form.fullName.trim().split(/\s+/)[0] || "");

function toggleInterest(value: string) {
  selectedInterests.value = selectedInterests.value.includes(value)
    ? selectedInterests.value.filter(item => item !== value)
    : [...selectedInterests.value, value];
}

async function submitSignup() {
  if (loading.value)
    return;
  // The browser accepts endings like ".com›" and converts them to ".xn--…".
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim())) {
    errorMessage.value = "Please check your email address.";
    return;
  }
  const whatsappNumber = form.whatsappNumber.trim();
  const phoneDigits = whatsappNumber.replace(/\D/g, "");
  if (
    !whatsappNumber
    || !/^\+?[\d\s\-().]+$/.test(whatsappNumber)
    || phoneDigits.length < 7
    || phoneDigits.length > 15
  ) {
    errorMessage.value
      = "Enter a valid WhatsApp number with its country code, for example +977 980-123-4567.";
    return;
  }
  // Nepal mobile numbers: 10 digits after 977, starting with 9.
  if (phoneDigits.startsWith("977") && !/^9779\d{9}$/.test(phoneDigits)) {
    errorMessage.value = "Please check your WhatsApp number.";
    return;
  }

  loading.value = true;
  errorMessage.value = "";
  try {
    await http.post(API_ENDPOINTS.FOUNDER.SIGNUPS, {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      whatsappNumber: whatsappNumber.replace(/\s+/g, " "),
      interests: selectedInterests.value,
    });
    submitted.value = true;
    // On phones the confirmation text is above the form.
    window.scrollTo({ top: 0 });
  }
  catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      "We could not save your request. Please try again.",
    );
  }
  finally {
    loading.value = false;
  }
}
</script>

<template>
  <main
    class="relative isolate overflow-hidden bg-background px-4 py-14 text-foreground dark:bg-secondary-900 sm:px-6 sm:py-20"
  >
    <div
      class="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-primary/10 blur-3xl"
    />
    <div
      class="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20"
    >
      <section class="flex flex-col justify-center">
        <p
          class="text-[10px] font-semibold uppercase tracking-[0.24em] text-primary-700 sm:text-xs"
        >
          Opening Soon <span class="mx-1">·</span> Hattigauda, Kathmandu
        </p>
        <h1
          class="mt-5 max-w-xl font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl"
        >
          {{
            submitted ? "You’re on the List." : "Step Inside Before We Open."
          }}
        </h1>
        <template v-if="!submitted">
          <p
            class="mt-6 max-w-xl text-sm font-light leading-7 text-muted-foreground sm:text-base"
          >
            Join our Founding Circle for early access to KORA. As a Founding
            Member candidate, you will be among the very first invited to walk
            through the sanctuary, sit with our team over tea, experience the
            space in stillness, and receive a
            <strong class="font-semibold text-foreground">complimentary One-Day Privilege Pass</strong>
            ahead of our public opening.
          </p>
          <p
            class="mt-4 max-w-xl text-sm font-light leading-7 text-muted-foreground sm:text-base"
          >
            We will reach out quietly via email and WhatsApp as soon as private
            doors open.
          </p>
        </template>
        <p
          v-else
          class="mt-6 max-w-xl text-sm font-light leading-7 text-muted-foreground sm:text-base"
        >
          Thank you, {{ firstName }}. We have saved your place for
          <strong class="font-semibold text-foreground">Founding Member Priority Access</strong>. When KORA opens its doors in Hattigauda, we will send your private
          invitation and
          <strong class="font-semibold text-foreground">One-Day Privilege Pass</strong>
          directly to your WhatsApp and email so you can visit, sit with us, and
          experience the sanctuary first.
        </p>
      </section>

      <section class="border border-border bg-card/70 p-5 shadow-sm sm:p-8">
        <div
          v-if="submitted"
          class="flex flex-col items-center py-6 lg:min-h-80 lg:py-0 justify-center text-center"
        >
          <span
            class="flex size-14 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary-700"
          >
            <UIcon name="i-lucide-check" class="size-7" />
          </span>
          <base-button to="/" class="mt-8 justify-center px-8">
            RETURN TO KORA
          </base-button>
        </div>

        <form
          v-else
          class="space-y-5"
          @submit.prevent="submitSignup"
        >
          <div>
            <label
              for="founder-name"
              class="mb-2 block text-xs font-medium"
            >Full Name <span class="text-destructive">*</span></label>
            <input
              id="founder-name"
              v-model="form.fullName"
              required
              autocomplete="name"
              placeholder="Your full name"
              class="founder-input"
            >
          </div>
          <div>
            <label
              for="founder-email"
              class="mb-2 block text-xs font-medium"
            >Email Address <span class="text-destructive">*</span></label>
            <input
              id="founder-email"
              v-model="form.email"
              required
              type="email"
              autocomplete="email"
              placeholder="name@example.com"
              class="founder-input"
            >
          </div>
          <div>
            <label
              for="founder-whatsapp"
              class="mb-2 block text-xs font-medium"
            >WhatsApp Number <span class="text-destructive">*</span></label>
            <input
              id="founder-whatsapp"
              v-model="form.whatsappNumber"
              required
              type="tel"
              autocomplete="tel"
              placeholder="+977 98XXXXXXXX"
              class="founder-input"
            >
          </div>
          <fieldset>
            <legend class="mb-2 text-xs font-medium">
              What draws you to KORA?
              <span class="font-normal text-muted-foreground">(Optional)</span>
            </legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="interest in interests"
                :key="interest.value"
                type="button"
                :aria-pressed="selectedInterests.includes(interest.value)"
                class="rounded-full border px-3 py-2 text-xs transition-colors"
                :class="
                  selectedInterests.includes(interest.value)
                    ? 'border-primary bg-primary/10 text-primary-800 dark:text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
                "
                @click="toggleInterest(interest.value)"
              >
                {{ interest.label }}
              </button>
            </div>
          </fieldset>
          <p
            v-if="errorMessage"
            role="alert"
            class="text-sm text-destructive"
          >
            {{ errorMessage }}
          </p>
          <base-button
            type="submit"
            :loading="loading"
            class="w-full justify-center py-3 text-xs font-semibold tracking-[0.16em]"
          >
            REQUEST PRIORITY ACCESS
          </base-button>
          <p class="text-center text-xs leading-5 text-muted-foreground">
            No spam, ever. Just a private invitation when we are ready to
            welcome you.
          </p>
        </form>
      </section>
    </div>
  </main>
</template>

<style scoped>
.founder-input {
  width: 100%;
  min-height: 44px;
  border: 1px solid var(--color-border);
  border-radius: 2px;
  background: white;
  padding: 0.7rem 0.85rem;
  color: var(--color-foreground);
  font-size: 0.875rem;
  outline: none;
}

.dark {
  .founder-input {
    background: transparent;
    border-color: var(--color-border);
    color: var(--color-foreground);
  }
}

.founder-input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.founder-input::placeholder {
  color: var(--color-muted-foreground);
  opacity: 0.65;
}
</style>
