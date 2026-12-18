<template>
  <section class="page-section">
    <div
      id="dashboard"
      class="dashboard-frame"
    >
      <iframe
        class="dashboard-iframe"
        title="3DBAG Dashboard"
        :src="dashboardUrl"
        allowfullscreen
      />
    </div>
  </section>
</template>

<script setup>
import { appConfig } from '@/config';

const dashboardUrl = appConfig.dashboardUrl + '/dashboard';
</script>

<style scoped>
.page-section {
	max-width: 80rem;
	margin: 0 auto;
	padding: 1.5rem 1.25rem 3rem;
}

.dashboard-frame {
	position: relative;
	overflow: hidden;
	padding-top: 56.25%;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
}

.dashboard-iframe {
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	border: 0;
}
</style>
