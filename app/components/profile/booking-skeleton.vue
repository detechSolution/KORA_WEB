<template>
  <div class="flex flex-col">
    <div
      v-for="i in 3"
      :key="i"
      class="flex flex-col sm:flex-row justify-between py-6 border-b border-border gap-4 sm:gap-6"
    >
      <!-- Left side: Title, badges, metadata -->
      <div class="flex flex-col justify-center gap-3 w-full">
        <div class="flex items-center gap-2.5">
          <USkeleton class="h-6 w-40 sm:w-52 rounded" />
          <USkeleton class="h-5 w-16 rounded" />
          <USkeleton class="h-5 w-16 rounded" />
        </div>

        <USkeleton class="h-4 w-56 rounded" />
      </div>

      <!-- Right side: Price & Buttons -->
      <div
        class="flex flex-row sm:flex-col lg:flex-row items-center sm:items-end lg:items-center justify-between sm:justify-center gap-4 shrink-0"
      >
        <USkeleton class="h-6 w-20 rounded" />

        <div class="flex items-center gap-2.5">
          <USkeleton class="h-9 w-32 rounded" />
          <USkeleton class="h-9 w-20 rounded" />
        </div>
      </div>
    </div>
  </div>
</template>
