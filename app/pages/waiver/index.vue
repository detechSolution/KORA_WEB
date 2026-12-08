<script setup lang="ts">
import { WAIVER } from "~/data/waiver";
import { IMAGES } from "~/utils/images";

definePageMeta({
  layout: "default",
});

useSeoMeta({
  title: "Kora | Medical & Liability Waiver",
  description: WAIVER.governingLaw,
});
</script>

<template>
  <div
    class="relative bg-background dark:bg-secondary-900 text-foreground dark:text-white transition-colors duration-300 w-full min-h-screen py-12 overflow-hidden"
  >
    <!-- Premium absolute-positioned foliage watermark overlay (Left) -->
    <div
      class="absolute top-0 left-0 w-64 h-64 md:w-96 md:h-96 xl:w-[480px] xl:h-[480px] pointer-events-none select-none z-10 opacity-30 md:opacity-40"
    >
      <img
        :src="IMAGES.LEAF"
        alt="Kora foliage left"
        class="w-full h-full object-cover scale-x-[-1] -translate-x-12 -translate-y-12 rotate-12"
      >
    </div>

    <!-- Premium absolute-positioned foliage watermark overlay (Right) -->
    <div
      class="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 xl:w-[480px] xl:h-[480px] pointer-events-none select-none z-100000 opacity-30 md:opacity-40"
    >
      <img
        :src="IMAGES.LEAF"
        alt="Kora foliage right"
        class="w-full h-full object-cover translate-x-12 -translate-y-12 -rotate-12"
      >
    </div>

    <div class="relative z-20 mx-auto px-4 md:px-8">
      <div class="border-b border-border text-center space-y-6 pb-16">
        <p class="text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] text-primary-700">
          {{ WAIVER.documentName }}
        </p>
        <h1
          class="font-serif text-3xl md:text-5xl lg:text-6xl text-secondary dark:text-white font-normal tracking-wide"
        >
          KORA Wellness Sanctuary:<br>{{ WAIVER.title }}
        </h1>
        <p
          class="text-xs md:text-base leading-relaxed text-secondary-500 dark:text-secondary-400 font-light max-w-4xl mx-auto"
        >
          {{ WAIVER.governingLaw }}
        </p>
      </div>

      <div class="max-w-400 md:px-6 mx-auto py-24">
        <div class="space-y-8">
          <div
            v-for="section in WAIVER.sections"
            :key="section.heading"
            class="flex flex-col gap-6 border-b border-border pb-6 last:border-b-0"
          >
            <h3 class="font-serif text-secondary dark:text-white text-xl md:text-3xl font-normal">
              {{ section.heading }}
            </h3>
            <p
              v-for="(paragraph, index) in section.paragraphs"
              :key="index"
              class="text-xs md:text-base leading-relaxed text-secondary-700 dark:text-secondary-200 font-light"
            >
              {{ paragraph }}
            </p>
          </div>

          <div class="border border-primary-700/30 bg-primary-700/5 rounded-xs px-6 py-5 mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p class="text-xs md:text-sm font-medium tracking-wide text-secondary dark:text-white">
              {{ WAIVER.acceptance }}
            </p>
            <NuxtLink
              to="/policy"
              class="text-xs font-semibold uppercase tracking-widest text-primary-700 underline underline-offset-4 hover:text-primary shrink-0"
            >
              Read Terms &amp; Policy
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
