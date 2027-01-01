<script setup lang="ts">
import { SOCIAL_LINKS } from "~/config/constants";

const navColumns = [
  {
    title: "Spaces",
    links: [
      { label: "NUTRITION", to: "/nutrition" },
      { label: "RECOVERY", to: "/recovery" },
      { label: "REHABILITATION", to: "/rehabilitation" },
      { label: "WELLNESS", to: "/wellness" },
    ],
  },
  {
    title: "Navigate",
    links: [
      { label: "SESSIONS", to: "/session?tab=all" },
      { label: "SPA RITUALS", to: "/spa" },
      { label: "MEMBERSHIP", to: "/membership" },
      { label: "SCHEDULE", to: "/schedules" },
      { label: "PERSONAL TRAINING", to: "/personal-training" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "CAREERS", to: "/careers" },
      { label: "FEEDBACK & INQUIRY", to: "/inquire" },
      { label: "CORPORATE & RETREATS", to: "/inquire-kora-corporate" },
      { label: "KORA ETIQUETTE", to: "/etiquette" },
      { label: "CSR", to: "/csr" },
      { label: "TERMS & POLICY", to: "/policy" },
      { label: "MEDICAL WAIVER", to: "/waiver" },
    ],
  },
];

const contacts = [
  { label: "Email", value: "info@koranepal.com", href: "mailto:info@koranepal.com" },
  // { label: "Phone", value: "01-4785467, 9845787654" },
  { label: "Address", value: "Hattigauda, Kathmandu, Nepal" },
];

const socials = [
  {
    icon: "i-lucide-instagram",
    href: SOCIAL_LINKS.INSTAGRAM,
    title: "Instagram",
  },
  {
    icon: "i-lucide-facebook",
    href: SOCIAL_LINKS.FACEBOOK,
    title: "Facebook",
  },
  {
    icon: "i-simple-icons-tiktok",
    href: SOCIAL_LINKS.TIKTOK,
    title: "TikTok",
  },
  {
    icon: "i-lucide-linkedin",
    href: SOCIAL_LINKS.LINKEDIN,
    title: "LinkedIn",
  },
];
</script>

<template>
  <footer
    class="font-sans bg-[#111112] text-foreground border-t border-border transition-colors duration-300"
  >
    <!-- Grid Links -->
    <div class="max-w-400 mx-auto px-4 md:px-8 lg:px-12 py-16">
      <div
        class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12 gap-10 lg:gap-8"
      >
        <!-- Brand -->
        <div class="lg:col-span-4 flex flex-col gap-6">
          <NuxtLink
            to="/"
            class="flex items-center gap-3 w-fit focus:outline-none"
          >
            <img
              src="/logo/kora_white_logo.svg"
              alt="KORA Logo"
              class="w-32 h-8 object-contain"
            >
          </NuxtLink>
          <p class="text-secondary-foreground text-sm leading-relaxed max-w-70">
            The bridge between the chaos of the city and the clarity of the
            self.
          </p>
        </div>

        <!-- Nav Columns -->
        <div
          v-for="col in navColumns"
          :key="col.title"
          class="lg:col-span-2 flex flex-col gap-4"
        >
          <h4
            class="text-secondary-foreground text-xs md:text-sm font-semibold tracking-widest uppercase"
          >
            {{ col.title }}
          </h4>
          <ul
            class="flex flex-col gap-3 text-xs md:text-sm text-muted-foreground"
          >
            <li v-for="link in col.links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="hover:text-primary text-secondary-200 transition-colors duration-200"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
        </div>

        <!-- Contacts -->
        <div class="lg:col-span-2 flex flex-col gap-5">
          <h4
            class="text-secondary-foreground text-xs md:text-sm font-semibold tracking-widest uppercase"
          >
            Contacts
          </h4>
          <div class="flex flex-col gap-4 text-xs">
            <div
              v-for="c in contacts"
              :key="c.label"
              class="flex flex-col gap-1"
            >
              <span
                class="text-secondary-400 font-bold uppercase tracking-wider text-[10px]"
              >{{ c.label }}</span>
              <a
                v-if="c.href"
                :href="c.href"
                class="text-secondary-200 text-sm hover:text-primary transition-colors duration-200"
              >{{ c.value }}</a>
              <p
                v-else
                class="text-secondary-200 text-sm leading-relaxed whitespace-pre-line"
              >
                {{ c.value }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom Bar -->
    <div class="border-t border-secondary-800 py-6">
      <div
        class="max-w-400 mx-auto px-4 md:px-8 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4"
      >
        <p class="text-white text-xs text-center sm:text-left">
          Kora &copy; {{ new Date().getFullYear() }} All Rights Reserved
          <span class="mx-2 text-secondary-500" aria-hidden="true">·</span>
          <NuxtLink
            to="/business-information"
            class="text-secondary-200 transition-colors hover:text-primary"
          >
            Business Information
          </NuxtLink>
        </p>
        <div class="flex items-center gap-3">
          <a
            v-for="s in socials"
            :key="s.title"
            :href="s.href"
            :title="s.title"
            target="_blank"
            rel="noopener noreferrer"
            class="w-9 h-9 flex items-center justify-center rounded-lg bg-[#5E5D5C33] text-white hover:text-foreground hover:border-primary/50 hover:bg-background active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <UIcon :name="s.icon" class="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  </footer>
</template>
