<template>
  <div
    id="building-info"
    class="field has-addons"
  >
    <b-dropdown
      ref="attributes"
      aria-role="list"
      :can-close="['escape']"
      :mobile-modal="false"
      class="control dropdown is-hoverable is-up"
    >
      <template #trigger="{ active }">
        <b-button
          aria-haspopup="true"
          type="is-warning"
          :icon-left="'table'"
          :icon-right="active ? 'menu-down' : 'menu-up'"
        >
          <span class="is-hidden-mobile">{{ $t("attributes") }}</span>
        </b-button>
      </template>

      <b-dropdown-item
        custom
        aria-role="listitem"
      >
        <div
          class="table-container"
        >
          <table
            class="table is-fullwidth is-striped has-text-left"
            style="margin-bottom: 0.75rem"
          >
            <thead>
              <tr>
                <th>{{ $t("attribute") }}</th>
                <th>{{ $t("value") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="building.tileID">
                <td>{{ $t("tilenumber") }}</td>
                <td>
                  <span>
                    <router-link
                      :to="{ name: 'Viewer', query: { ...$route.query, download: 'tiles', tid: building.tileID } }"
                      class="tag is-primary"
                    >
                      <b-icon
                        class="mr-1"
                        size="is-small"
                        icon="download"
                      />
                      {{ building.tileID }}
                    </router-link>
                  </span>
                </td>
              </tr>
              <tr
                v-for="name in attrNames"
                :key="name"
              >
                <td>
                  <a
                    v-if="documentationEnabled"
                    target="_blank"
                    :href="config.docsUrl + '/' + $route.params.locale + '/schema/attributes/#' + name"
                  >{{ name }}</a>
                  <span v-else>{{ name }}</span>
                </td>
                <td>
                  <code style="color:inherit">{{ building.attributes[name] }}</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p
          v-if="documentationEnabled"
          class="mb-2"
        >
          {{ $t("BuildingInfo.attr1") }} <a :href="config.docsUrl + '/' + $route.params.locale + '/schema/attributes/' ">{{ $t("documentation") }}</a>.
        </p>
        <p v-if="feedbackEnabled">
          <a
            class="tag is-danger"
            @click="$emit('report-data')"
          >{{ $t("viewer.issue") }}</a>
        </p>
      </b-dropdown-item>
    </b-dropdown>
    <div
      v-if="h_clicked !== null"
      class="control"
    >
      <b-button
        type="is-static"
        :icon-left="'arrow-expand-vertical'"
        :title="heightTitle"
      >
        <b>{{ h_clicked }}</b> m
        <span
          v-if="building.heightReference !== 'OBJECT_MIN_VERTEX'"
          class="is-hidden-mobile"
        >({{ $t('BuildingInfo.ellipsoid') }})</span>
      </b-button>
    </div>
    <div
      v-if="azimuthAngle !== null"
      class="control"
    >
      <b-button
        type="is-static"
        :icon-left="'angle-acute'"
      >
        <b>{{ azimuthAngle }}</b> °
      </b-button>
    </div>
  </div>
</template>

<script>
import { appConfig } from '@/config';

export default {

	name: 'BuildingInformation',

	props: {
		documentationEnabled: {
			type: Boolean,
			default: true
		},
		feedbackEnabled: {
			type: Boolean,
			default: true
		},
		visibleAttributes: {
			type: Array,
			default: null
		},
		building: { type: Object, required: true }
	},

	data() {

		return { config: appConfig };

	},

	computed: {
		attrNames() {

			const { attributes } = this.building;
			if ( this.visibleAttributes === null ) return Object.keys( attributes );
			return this.visibleAttributes.filter( name => Object.prototype.hasOwnProperty.call( attributes, name ) );

		},

		h_clicked: function () {

			const height = this.building.height === undefined ? this.building.pz : this.building.height;
			if ( Number.isFinite( height ) ) return height.toFixed( 1 );
			return null;

		},

		azimuthAngle: function () {

			if ( this.building.azimuthAngle !== undefined ) {

				return this.building.azimuthAngle.toFixed( 1 );

			}

			return null;

		},

		heightTitle: function () {

			return this.building.heightReference === 'OBJECT_MIN_VERTEX' ?
				this.$t( 'BuildingInfo.objectHeight' ) : this.$t( 'BuildingInfo.ellipsoidalHeight' );

		}

	},
	watch: {
		building( value ) {

			if ( value.source === 'search' ) this.$refs.attributes.isActive = true;

		}
	},
	mounted() {

		if ( this.building.source === 'search' ) this.$refs.attributes.isActive = true;

	}
};
</script>

<style>
#building-info .table-container {
	max-height: 350px;
	overflow: auto;
}

@media screen and (max-width: 768px) {
	#building-info .dropdown-menu {
		width: calc(100vw - 1rem);
		max-width: calc(100vw - 1rem);
	}

	#building-info .dropdown-content,
	#building-info .dropdown-item,
	#building-info .table-container {
		max-width: 100%;
	}

	#building-info table {
		width: 100%;
		table-layout: fixed;
	}

	#building-info th:first-child {
		width: 42%;
	}

	#building-info td {
		overflow-wrap: anywhere;
		word-break: break-word;
	}
}
</style>
