<template>
  <iframe
    id="dashboard"
    class="dashboard-iframe"
    title="3DBAG Dashboard"
    :src="dashboardUrl"
    allowfullscreen
  />
</template>

<script setup>
import { appConfig } from '@/config';

const dashboardUrl = appConfig.dashboardUrl + '/dashboard/';
</script>

<style scoped>
.dashboard-iframe {
	display: block;
	width: 100%;
	max-width: 80rem;
	height: 100%;
	margin: 0 auto;
	border: 0;
}
</style>
