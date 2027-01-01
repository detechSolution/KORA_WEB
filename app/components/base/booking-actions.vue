<script setup lang="ts">
type Props = {
  showBack?: boolean;
  /** Keeps the buttons in view. Off where something must be ticked first. */
  sticky?: boolean;
};

withDefaults(defineProps<Props>(), { showBack: true, sticky: true });

const emit = defineEmits<{
  back: [];
  addToCart: [];
  checkout: [];
}>();
</script>

<template>
  <div
    class="grid grid-cols-2 gap-2 sm:flex sm:gap-4"
    :class="sticky ? 'sticky bottom-0 z-10 mt-4 pt-3 sm:pt-4 bg-nirvana-mist dark:bg-secondary-900' : 'mt-6'"
  >
    <base-button
      v-if="showBack"
      variant="outline"
      @click="emit('back')"
    >
      Back
    </base-button>
    <base-button
      class="sm:ml-auto px-3 sm:px-8 whitespace-nowrap bg-black dark:bg-black hover:bg-black/70"
      :class="{ 'col-span-2': !showBack }"
      @click="emit('addToCart')"
    >
      ADD TO CART
    </base-button>
    <base-button
      class="col-span-2 uppercase text-[11px] tracking-widest font-bold px-8 h-11 rounded-none bg-[#A08860] hover:bg-[#8c7550] text-white"
      @click="emit('checkout')"
    >
      PROCEED TO CHECKOUT
    </base-button>
  </div>
</template>
