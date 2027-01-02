<script setup lang="ts">
import { computed } from "vue";
import { formatDate } from "~/utils/format";

const props = withDefaults(defineProps<{
  isOpen: boolean;
  startsOn?: string;
  endsOn?: string;
  requiresPayment?: boolean;
}>(), {
  requiresPayment: true,
});

const emit = defineEmits<{
  accept: [];
  cancel: [];
}>();

const period = computed(() => {
  if (!props.startsOn || !props.endsOn)
    return "the frozen period";
  return `${formatDate(props.startsOn)} – ${formatDate(props.endsOn)}`;
});
</script>

<template>
  <base-modal
    title="Membership Freeze"
    :open="isOpen"
    :modal-width="520"
    :dismissible="false"
  >
    <div class="flex flex-col gap-5">
      <p class="text-sm leading-relaxed text-secondary-500">
        <template v-if="requiresPayment">
          This booking is during your membership freeze ({{ period }}). If you continue and complete payment, your frozen membership period will be released. If you cancel the booking or payment, your membership will remain frozen.
        </template>
        <template v-else>
          This booking is during your membership freeze ({{ period }}). If you continue and confirm this booking, your frozen membership period will be released. If you cancel, your membership will remain frozen.
        </template>
      </p>
      <div class="flex flex-col-reverse sm:flex-row gap-3 pt-1">
        <base-button
          variant="outline"
          class="w-full sm:flex-1 px-5"
          @click="emit('cancel')"
        >
          CANCEL
        </base-button>
        <base-button class="w-full sm:flex-1 px-5" @click="emit('accept')">
          {{ requiresPayment ? "CONTINUE TO PAYMENT" : "CONTINUE" }}
        </base-button>
      </div>
    </div>
  </base-modal>
</template>
