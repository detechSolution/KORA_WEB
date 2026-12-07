<script setup lang="ts">
import type { CoachFocus, CoachProfile } from "~/data/personal-training";
import { computed, ref } from "vue";
import {
  AUDIENCE_PROFILES,
  buildPersonalTrainingWhatsAppUrl,
  COACH_FOCUSES,
  COACHES,
  COACHING_PILLARS,
  PERSONAL_TRAINING_FAQS,
} from "~/data/personal-training";
import { IMAGES } from "~/utils/images";

definePageMeta({
  layout: "default",
});

useSeoMeta({
  title: "Kora | Personal Training",
  description:
    "Personalized one-on-one coaching at KORA crafted around your body, pace, and stillness.",
});

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");

function isLogoPhoto(photo: string): boolean {
  return photo === IMAGES.BLACK_LOGO || photo === IMAGES.WHITE_LOGO;
}

function getCoachPhotoSrc(photo: string): string {
  if (isLogoPhoto(photo)) {
    return isDark.value ? IMAGES.WHITE_LOGO : IMAGES.BLACK_LOGO;
  }
  return photo;
}

const selectedFocus = ref<CoachFocus>("All");
const selectedCoach = ref<CoachProfile | null>(null);
const coachFocusFilters = COACH_FOCUSES.map(focus => ({
  label: focus,
  value: focus,
}));

const filteredCoaches = computed(() => {
  if (selectedFocus.value === "All")
    return COACHES;
  return COACHES.filter(coach => coach.focuses.includes(selectedFocus.value as Exclude<CoachFocus, "All">));
});

const headCoachWhatsAppUrl = buildPersonalTrainingWhatsAppUrl(
  "Hi KORA, I'd like to consult the Head Coach about personal training.",
);

function getCoachConsultationUrl(coach: CoachProfile): string {
  return buildPersonalTrainingWhatsAppUrl(
    `Hi KORA, I'd like to book a Free Consultation with ${coach.name} (${coach.primarySpecialty}).`,
  );
}

function getCoachSessionUrl(coach: CoachProfile): string {
  return buildPersonalTrainingWhatsAppUrl(
    `Hi KORA, I'd like to book a personal training session with ${coach.name} (${coach.primarySpecialty}).`,
  );
}

function openCoachModal(coach: CoachProfile) {
  selectedCoach.value = coach;
}

function closeCoachModal() {
  selectedCoach.value = null;
}
</script>

<template>
  <div class="bg-background dark:bg-secondary-900 text-foreground font-sans min-h-screen">
    <!-- Hero Section -->
    <div class="relative mb-16">
      <class-header label="Personalized Coaching at KORA" title="Personal Training">
        <div class="space-y-6 max-w-4xl">
          <h2 class="font-serif text-2xl md:text-3xl text-foreground font-normal leading-tight tracking-wide">
            Crafted Around Your Body, Pace, and Stillness.
          </h2>
          <p class="text-muted-foreground font-light text-sm md:text-base leading-relaxed">
            At KORA, personal training is an intimate, considered practice—never a rigid script or a crowded floor routine. Each session is shaped around how your body moves today, where it holds tension, and what restores your energy over time.
          </p>
          <p class="text-muted-foreground font-light text-sm md:text-base leading-relaxed">
            Whether you are building foundational strength, refining technique, or returning to your rhythm, your coach holds space for steady, intelligent progression.
          </p>
          <div class="flex flex-col sm:flex-row gap-4 pt-2">
            <base-button
              :to="headCoachWhatsAppUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              CONSULT THE HEAD COACH
            </base-button>
            <base-button to="/membership" variant="outline">
              EXPLORE MEMBERSHIP
            </base-button>
          </div>
        </div>
      </class-header>

      <div
        class="pointer-events-none absolute top-0 right-0 w-64 h-64 md:w-76 md:h-76 xl:w-80 xl:h-80 aspect-square z-10 -translate-y-12"
      >
        <img
          :src="IMAGES.LEAF"
          alt="Kora foliage decoration"
          class="w-full h-full object-cover"
        >
      </div>
    </div>

    <!-- Our Coaches -->
    <section
      id="coaches"
      class="max-w-400 mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-20 scroll-mt-24"
    >
      <div class="flex flex-col gap-4 mb-10">
        <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700">
          OUR COACHES
        </span>
        <h2 class="font-serif text-3xl md:text-5xl text-foreground font-normal leading-tight tracking-wide">
          Guided by Craft, Presence &amp; Care.
        </h2>
      </div>

      <!-- Focus Filters -->
      <div class="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4 pb-6 mb-10 border-b border-border">
        <span class="text-xs uppercase tracking-widest text-muted-foreground shrink-0">
          Browse by focus:
        </span>
        <div class="w-full min-w-0 overflow-x-auto no-scrollbar">
          <ClassFilter
            v-model="selectedFocus"
            :filters="coachFocusFilters"
          />
        </div>
      </div>

      <!-- Coach Cards Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        <button
          v-for="coach in filteredCoaches"
          :key="coach.id"
          type="button"
          class="group text-left border border-border bg-card/40 dark:bg-secondary-800/30 rounded-xs overflow-hidden transition-colors hover:border-primary-700 focus-visible:outline-2 focus-visible:outline-primary cursor-pointer flex flex-col"
          @click="openCoachModal(coach)"
        >
          <div
            class="w-full aspect-[3/2] overflow-hidden relative flex items-center justify-center"
            :class="isLogoPhoto(coach.photo) ? 'bg-[#F7F4EE] dark:bg-secondary-800/60' : 'bg-muted'"
          >
            <img
              :src="getCoachPhotoSrc(coach.photo)"
              :alt="coach.name"
              class="transition-transform duration-700 ease-out group-hover:scale-105"
              :class="isLogoPhoto(coach.photo) ? 'w-44 max-w-[65%] h-auto object-contain' : 'w-full h-full object-cover'"
            >
            <div
              v-if="!isLogoPhoto(coach.photo)"
              class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity"
            />
          </div>
          <div class="p-6 flex flex-col gap-1.5 w-full">
            <h3 class="font-serif text-2xl text-foreground font-normal tracking-wide">
              {{ coach.name }}
            </h3>
            <p class="text-xs md:text-sm text-primary-700 dark:text-primary tracking-wide">
              {{ coach.primarySpecialty }}
            </p>
            <span class="mt-3 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground group-hover:text-primary-700 transition-colors">
              View profile &amp; book
              <UIcon name="i-lucide-arrow-up-right" class="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </div>
    </section>

    <!-- Why One-on-One Coaching -->
    <section class="w-full lg:min-h-[80vh] grid grid-cols-1 lg:grid-cols-2 gap-0 bg-background dark:bg-secondary-900 border-t border-border">
      <div class="w-full h-[36vh] sm:h-[44vh] lg:min-h-[80vh] lg:h-auto relative overflow-hidden group">
        <img
          :src="IMAGES.REHAB_MOVEMENT"
          alt="KORA one-on-one coaching studio"
          class="w-full h-full object-cover transition-transform duration-[6000ms] ease-out-quad group-hover:scale-105"
        >
        <div class="absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/5 pointer-events-none" />
      </div>

      <div class="w-full flex flex-col justify-center px-6 sm:px-8 md:px-12 xl:px-24 py-14 md:py-20">
        <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700 mb-3">
          WHY ONE-ON-ONE COACHING
        </span>
        <h2 class="font-serif text-3xl md:text-4xl text-foreground font-normal leading-tight tracking-wide mb-6">
          Direction Over Guesswork.
        </h2>
        <p class="text-muted-foreground font-light text-sm md:text-base leading-relaxed mb-8">
          Moving without intention often leads to plateaus, strain, or burnout. Dedicated coaching brings calm clarity to every session—aligning effort with recovery so your body grows stronger without losing ease.
        </p>

        <ul class="space-y-6 text-sm md:text-base text-muted-foreground font-light">
          <li v-for="pillar in COACHING_PILLARS" :key="pillar.title">
            <strong class="text-foreground font-medium block mb-1">{{ pillar.title }}:</strong>
            {{ pillar.description }}
          </li>
        </ul>
      </div>
    </section>

    <!-- Who This Is For -->
    <section class="w-full lg:min-h-[80vh] grid grid-cols-1 lg:grid-cols-2 gap-0 bg-background dark:bg-secondary-900 border-t border-border">
      <div class="w-full flex flex-col justify-center px-6 sm:px-8 md:px-12 xl:px-24 py-14 md:py-20 order-2 lg:order-1">
        <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700 mb-3">
          WHO THIS IS FOR
        </span>
        <h2 class="font-serif text-3xl md:text-4xl text-foreground font-normal leading-tight tracking-wide mb-8">
          Every Rhythm Has a Place.
        </h2>

        <div class="space-y-6">
          <div
            v-for="item in AUDIENCE_PROFILES"
            :key="item.label"
            class="border-l-2 border-primary-700/60 pl-5 py-1"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-700 mb-1.5">
              {{ item.label }}
            </p>
            <p class="text-muted-foreground font-light text-sm md:text-base leading-relaxed">
              {{ item.description }}
            </p>
          </div>
        </div>
      </div>

      <div class="w-full h-[36vh] sm:h-[44vh] lg:min-h-[80vh] lg:h-auto relative overflow-hidden group order-1 lg:order-2">
        <img
          :src="IMAGES.REHAB_SANCTUARY"
          alt="Personalized training progression at KORA"
          class="w-full h-full object-cover transition-transform duration-[6000ms] ease-out-quad group-hover:scale-105"
        >
        <div class="absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/5 pointer-events-none" />
      </div>
    </section>

    <!-- Uncertain Where to Begin -->
    <section class="max-w-400 mx-auto px-4 md:px-8 lg:px-12 py-16 md:py-24 border-t border-border">
      <div class="border border-border bg-card/40 dark:bg-secondary-800/30 rounded-xs p-8 md:p-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div class="max-w-2xl space-y-4">
          <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700 block">
            UNCERTAIN WHERE TO BEGIN?
          </span>
          <h2 class="font-serif text-3xl md:text-4xl text-foreground font-normal leading-tight tracking-wide">
            Speak With Our Head Coach.
          </h2>
          <p class="text-muted-foreground font-light text-sm md:text-base leading-relaxed">
            Choosing the right coach is personal. If you are unsure which discipline or mentor fits you best, spend a quiet moment with our Head Coach. We listen to your goals, history, and rhythm—then pair you with the coach and start a cadence that feels right.
          </p>
        </div>

        <div class="shrink-0">
          <base-button
            :to="headCoachWhatsAppUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            CONSULT THE HEAD COACH
          </base-button>
        </div>
      </div>
    </section>

    <!-- FAQ Section -->
    <section class="max-w-5xl mx-auto px-4 md:px-8 py-12 md:py-20">
      <div class="text-center mb-12 space-y-3">
        <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700 block">
          FREQUENTLY ASKED QUESTIONS
        </span>
        <h2 class="font-serif text-3xl md:text-4xl text-foreground font-normal leading-tight tracking-wide">
          Clarity Before You Begin.
        </h2>
      </div>

      <UAccordion
        :items="PERSONAL_TRAINING_FAQS"
        :ui="{
          item: 'px-6',
        }"
      />
    </section>

    <!-- Closing CTA Section -->
    <section
      class="relative py-28 md:py-36 px-6 overflow-hidden bg-background dark:bg-secondary-900 text-center flex flex-col items-center justify-center border-t border-border"
    >
      <div
        class="absolute bottom-0 left-0 w-64 h-64 md:w-96 md:h-96 pointer-events-none select-none z-10 opacity-30 md:opacity-40"
      >
        <img
          :src="IMAGES.LEAF"
          alt="leaf"
          class="w-full h-full object-cover scale-x-[-1] scale-y-[-1]"
        >
      </div>
      <div
        class="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 pointer-events-none translate-x-12 -translate-y-12 select-none z-10 opacity-30 md:opacity-40"
      >
        <img
          :src="IMAGES.LEAF"
          alt="leaf decoration"
          class="w-full h-full object-cover"
        >
      </div>

      <div class="max-w-[1400px] flex flex-col items-center justify-center gap-10 relative z-20">
        <div class="mx-auto flex flex-col items-center max-w-3xl">
          <span class="font-sans text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700 mb-4">
            PERSONALIZED COACHING AT KORA
          </span>
          <h2 class="font-serif text-3xl md:text-5xl text-foreground font-normal leading-tight tracking-wide mb-6">
            Begin at Your Own<br>
            <span class="text-primary italic">Steady Cadence</span>
          </h2>
          <p class="max-w-2xl text-muted-foreground font-light text-sm md:text-base leading-relaxed mb-10">
            Consult our Head Coach, explore our coaching roster, or activate your KORA membership to begin your one-on-one practice.
          </p>

          <div class="flex flex-col sm:flex-row flex-wrap gap-4 justify-center items-center">
            <base-button
              :to="headCoachWhatsAppUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              CONSULT THE HEAD COACH
            </base-button>
            <base-button to="#coaches" variant="outline">
              FIND YOUR TRAINER
            </base-button>
            <base-button to="/membership" variant="outline">
              EXPLORE MEMBERSHIP
            </base-button>
          </div>
        </div>
      </div>
    </section>

    <!-- Coach Profile Modal -->
    <base-modal
      v-if="selectedCoach"
      :open="!!selectedCoach"
      :title="selectedCoach.name"
      :modal-width="900"
      dismissible
      @close="closeCoachModal"
    >
      <div class="max-h-[calc(90vh-6rem)] overflow-y-auto grid grid-cols-1 md:grid-cols-[270px_1fr] gap-6 md:gap-8 border-t border-border/70 pt-6">
        <div
          class="relative w-full aspect-[4/3] overflow-hidden rounded-lg shrink-0 flex items-center justify-center"
          :class="isLogoPhoto(selectedCoach.photo) ? 'bg-[#F7F4EE] dark:bg-secondary-800/60' : 'bg-muted'"
        >
          <img
            :src="getCoachPhotoSrc(selectedCoach.photo)"
            :alt="selectedCoach.name"
            :class="isLogoPhoto(selectedCoach.photo) ? 'w-44 max-w-[65%] h-auto object-contain' : 'w-full h-full object-cover'"
          >
          <span
            class="md:hidden absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-secondary-900/90 backdrop-blur-sm px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-foreground shadow-sm"
          >
            <span class="size-1.5 rounded-full bg-primary-700" aria-hidden="true" />
            {{ selectedCoach.name.replace(/^KORA\s+/i, "") }}
          </span>
        </div>

        <div class="flex flex-col gap-5">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-700 mb-1.5">
              {{ selectedCoach.primarySpecialty }}
            </p>
            <p class="text-sm text-muted-foreground font-light leading-relaxed">
              {{ selectedCoach.bio }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-3 md:gap-4 md:border-y md:border-border md:py-4">
            <div class="rounded-md bg-[#F7F4EE] dark:bg-secondary-800/50 p-3.5 md:rounded-none md:bg-transparent md:p-0">
              <p class="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Profile
              </p>
              <p class="text-sm text-foreground font-medium md:font-normal">
                {{ selectedCoach.experience }}
              </p>
            </div>
            <div class="rounded-md bg-[#F7F4EE] dark:bg-secondary-800/50 p-3.5 md:rounded-none md:bg-transparent md:p-0">
              <p class="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Credentials
              </p>
              <p class="text-sm text-foreground font-medium md:font-normal">
                {{ selectedCoach.credential }}
              </p>
            </div>
          </div>

          <div>
            <p class="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">
              Specialties
            </p>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="specialty in selectedCoach.specialties"
                :key="specialty"
                class="px-3.5 py-1.5 md:px-3 md:py-1 text-xs rounded-full md:rounded-xs border border-border/70 bg-[#F7F4EE]/70 dark:bg-secondary-800/40 md:bg-transparent text-foreground"
              >
                {{ specialty }}
              </span>
            </div>
          </div>

          <div class="rounded-xl bg-[#F7F4EE] dark:bg-secondary-800/50 p-4 sm:p-5 md:rounded-none md:bg-transparent md:p-0 space-y-4 mt-auto">
            <div class="flex items-baseline justify-between md:justify-start gap-3 flex-wrap">
              <p class="font-serif text-xl text-foreground">
                {{ selectedCoach.startingRate }}
              </p>
              <span class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                60 MIN
              </span>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center gap-3">
              <base-button
                :to="getCoachConsultationUrl(selectedCoach)"
                target="_blank"
                rel="noopener noreferrer"
                trailing-icon="i-lucide-arrow-right"
                class="w-full sm:w-auto px-5 text-[11px] tracking-wider whitespace-nowrap"
              >
                BOOK A FREE CONSULTATION
              </base-button>
              <base-button
                :to="getCoachSessionUrl(selectedCoach)"
                target="_blank"
                rel="noopener noreferrer"
                variant="outline"
                class="w-full sm:w-auto px-5 text-[11px] tracking-wider whitespace-nowrap bg-white/80 dark:bg-transparent md:bg-[#C9A55A1A]"
              >
                BOOK THE SESSION
              </base-button>
            </div>
          </div>
        </div>
      </div>
    </base-modal>
  </div>
</template>

<style scoped>
.ease-out-quad {
  transition-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
</style>
