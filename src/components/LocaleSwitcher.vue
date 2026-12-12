<template>
  <div class="navbar-item has-dropdown is-hoverable">
    <a class="navbar-link">
      <b-icon icon="translate" />
    </a>
    <div class="navbar-dropdown is-right">
      <router-link
        v-for="locale in $i18n.availableLocales"
        :key="locale"
        :to="{ name: $route.name, params: { locale }, query: $route.query, hash: $route.hash }"
        class="navbar-item"
      >
        {{ $t('localeName', locale) }}
      </router-link>
    </div>
  </div>
</template>
