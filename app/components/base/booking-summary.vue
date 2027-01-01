<script setup lang="ts">
type Detail = {
  icon: string;
  text: string;
};

type Props = {
  title: string;
  /** Ready to show, for example "5,500" */
  price: string;
  total: string;
  /** Small line under the title, for example "NPR 5,500 × 2 people" */
  note?: string;
  details?: Detail[];
};

withDefaults(defineProps<Props>(), {
  note: "",
  details: () => [],
});
</script>

<template>
  <div class="border-t border-border/40 pt-5">
    <div class="flex flex-col gap-4 mb-5">
      <div>
        <div class="flex justify-between items-start gap-4 text-foreground">
          <h4 class="font-serif lining-nums text-lg font-medium leading-snug">
            {{ title }}
          </h4>
          <span class="shrink-0 whitespace-nowrap text-sm leading-7">
            NPR {{ price }}
          </span>
        </div>
        <p v-if="note" class="text-xs text-muted-foreground">
          {{ note }}
        </p>
      </div>

      <ul v-if="details.length" class="flex flex-col gap-2 text-sm text-foreground">
        <li
          v-for="detail in details"
          :key="detail.icon"
          class="flex items-start gap-2.5"
        >
          <UIcon :name="detail.icon" class="w-4 h-4 mt-0.5 shrink-0 text-primary" />
          <span class="min-w-0 break-words">{{ detail.text }}</span>
        </li>
      </ul>

      <!-- Discount, number of tickets -->
      <slot />
    </div>

    <div
      class="flex justify-between items-center border-t border-border/40 pt-4 text-foreground text-2xl"
    >
      <span class="font-serif font-bold">Total</span>
      <span class="font-number font-bold">NPR {{ total }}</span>
    </div>
  </div>
</template>
