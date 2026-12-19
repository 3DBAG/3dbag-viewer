<template>
  <iframe
    title="3DBAG Dashboard"
    :src="appConfig.dashboardUrl + '/dashboard/'"
    allowfullscreen
  />
</template>

<script setup>
import { appConfig } from '@/config';
</script>

<style scoped>
iframe {
	display: block;
	width: 100%;
	max-width: 80rem;
	height: 100%;
	margin: 0 auto;
	border: 0;
}
</style>
