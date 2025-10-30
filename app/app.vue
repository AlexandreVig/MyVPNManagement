<script setup lang="ts">
import { Toaster } from '@/components/ui/sonner'
import 'vue-sonner/style.css'
</script>

<template>
  <div>
    <NuxtRouteAnnouncer />
    <Toaster />
    <GitNavbar />
    <main class="container mx-auto px-4 py-8">
      <div class="max-w-4xl mx-auto space-y-6">
        <VPNConfig />
        <PythonConsole />
      </div>
    </main>
  </div>
</template>
