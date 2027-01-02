<script setup lang="ts">
type Props = {
  size?: "sm" | "md";
};

withDefaults(defineProps<Props>(), { size: "md" });
</script>

<template>
  <!-- The cards that the payment accepts. Each logo has a version for dark mode. -->
  <div
    class="flex items-center"
    :class="size === 'sm' ? 'gap-2.5' : 'gap-4'"
  >
    <img
      src="/images/logo/visa.svg"
      alt="Visa"
      class="w-auto dark:hidden"
      :class="size === 'sm' ? 'h-3' : 'h-[18px]'"
    >
    <img
      src="/images/logo/visa_white.svg"
      alt="Visa"
      class="hidden w-auto dark:block"
      :class="size === 'sm' ? 'h-3' : 'h-[18px]'"
    >
    <img
      src="/images/logo/mastercard.svg"
      alt="Mastercard"
      class="w-auto dark:hidden"
      :class="size === 'sm' ? 'h-5' : 'h-[30px]'"
    >
    <img
      src="/images/logo/mastercard_white.svg"
      alt="Mastercard"
      class="hidden w-auto dark:block"
      :class="size === 'sm' ? 'h-5' : 'h-[30px]'"
    >
  </div>
</template>
