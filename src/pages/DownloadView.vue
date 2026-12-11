<template>
  <section
    class="download-sheet"
    role="dialog"
    aria-labelledby="download-sheet-title"
    @keydown.esc.stop="$emit('close')"
  >
    <header class="download-sheet-header">
      <h2 id="download-sheet-title">
        {{ $t('nav.download') }}
      </h2>
      <button
        ref="closeButton"
        type="button"
        class="delete"
        :aria-label="$t('download.close')"
        @click="$emit('close')"
      />
    </header>
    <b-tabs
      :value="tab"
      :animated="false"
      :destroy-on-hide="true"
      @input="$emit('tab-change', $event)"
    >
      <b-tab-item
        value="tiles"
        :label="$t('download.tiles')"
      >
        <div
          id="tile-downloads"
          class="content"
        >
          <p
            v-if="canPickTile"
            class="download-prompt"
          >
            {{ $t('download.selectedtilefalse') }}
          </p>
          <div
            v-if="tileFiles.length"
            aria-live="polite"
          >
            <h3 class="title is-5">
              {{ $t('tilenumber') }} {{ selectedTile }}
            </h3>
            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{{ $t('download.format') }}</th>
                    <th>{{ $t('download.file') }}</th>
                    <th>SHA-256</th>
                    <th>{{ $t('download.version') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="file in tileFiles"
                    :key="file.format"
                  >
                    <td>
                      {{ file.format }}
                      <a
                        v-if="menu.documentation"
                        :href="config.docsUrl + '/' + $route.params.locale + '/delivery/' + file.format.toLowerCase()"
                        target="_blank"
                        :aria-label="$t('download.documentation')"
                      >
                        <b-icon
                          size="is-small"
                          icon="help-circle"
                        />
                      </a>
                    </td>
                    <td>
                      <span class="tile-file-actions">
                        <a
                          :href="file.url"
                          download
                        >{{ getUrlFileName( file.url ) }}</a>
                        <a
                          v-if="getCJLoupeUrl( file )"
                          :href="getCJLoupeUrl( file )"
                          class="button is-small is-light"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <b-icon
                            size="is-small"
                            icon="open-in-new"
                          />
                          <span>CJLoupe</span>
                        </a>
                      </span>
                    </td>
                    <td class="tile-checksum">
                      {{ file.sha256 || $t('download.sha256inwfs') }}
                    </td>
                    <td>{{ $root.$data.version_number }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p v-else-if="!canPickTile">
            {{ $t('download.tilesUnavailable') }}
          </p>
        </div>
      </b-tab-item>
      <b-tab-item
        value="webservices"
        :label="$t('download.webservices')"
      >
        <div
          id="webservices"
          class="content"
        >
          <p v-if="!webServiceRows.length">
            {{ $t('download.webservicesUnavailable') }}
          </p>
          <p v-if="webServiceRows.length">
            {{ $t("download.webservicespar") }}
          </p>

          <div
            v-if="webServiceRows.length"
            class="table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>URL</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="source in webServiceRows"
                  :key="source.key"
                >
                  <td>
                    {{ source.label }} <a
                      v-if="menu.documentation"
                      :href="config.docsUrl + '/' + $route.params.locale + source.docsPath"
                      target="_blank"
                    ><b-icon
                      size="is-small"
                      icon="help-circle"
                    /></a>
                  </td>
                  <td><a :href="source.href">{{ source.href }}</a></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </b-tab-item>
      <b-tab-item
        value="other"
        :label="$t('download.other')"
      >
        <div class="content">
          <h2
            v-if="tileIndexUrl"
            class="title is-5"
          >
            {{ $t('download.tile_index') }}
          </h2>
          <p v-if="tileIndexUrl">
            {{ $t("download.tile_index_par") }}
          </p>
          <div
            v-if="tileIndexUrl"
            class="table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  <th>{{ $t("download.file") }}</th>
                  <th>{{ $t("download.format") }}</th>
                  <th>{{ $t("download.version") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <a
                      :href="tileIndexUrl"
                      download
                    > {{ tileIndexUrl }} </a>
                  </td>
                  <td>
                    FlatGeoBuf
                    <a
                      v-if="menu.documentation"
                      :href="config.docsUrl + '/' + $route.params.locale + '/delivery/fgb'"
                      target="_blank"
                    ><b-icon
                      size="is-small"
                      icon="help-circle"
                    /></a>
                  </td>
                  <td>{{ $root.$data[ "version_number" ] }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <hr v-if="tileIndexUrl && gpkgDump">
          <h2
            v-if="gpkgDump"
            id="downloads-gpkg-dump"
            class="title is-5"
          >
            GPKG data dump
          </h2>

          <p v-if="gpkgDump">
            {{ $t("download.gpgkdumppar") }}
          </p>
          <div
            v-if="gpkgDump"
            class="table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  <th>{{ $t("download.file") }}</th>
                  <th>SHA-256</th>
                  <th>{{ $t("download.format") }}</th>
                  <th>{{ $t("download.size") }}</th>
                  <th>{{ $t("download.version") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <a
                      :href="gpkgDump.url"
                      download
                    > {{ getUrlFileName( gpkgDump.url ) }} </a>
                  </td>
                  <td>
                    {{ gpkgDump.sha256 || '—' }}
                  </td>
                  <td>
                    GPKG
                    <a
                      v-if="menu.documentation"
                      :href="config.docsUrl + '/' + $route.params.locale + '/delivery/gpkg'"
                      target="_blank"
                    ><b-icon
                      size="is-small"
                      icon="help-circle"
                    /></a>
                  </td>
                  <td>{{ gpkgDump.filesize || '—' }}</td>
                  <td>{{ $root.$data[ "version_number" ] }}</td>
                </tr>
              </tbody>
            </table>
          </div>


          <h2
            v-if="auxiliaryFiles.length"
            id="metadata"
            class="title is-5"
          >
            Metadata
          </h2>

          <p v-if="auxiliaryFiles.length">
            {{ $t("download.metadatapar") }}
          </p>

          <div
            v-if="auxiliaryFiles.length"
            class="table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  <th>{{ $t("download.format") }}</th>
                  <th>{{ $t("download.file") }}</th>
                  <th>{{ $t("download.description") }}</th>
                  <th>{{ $t("download.version") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="file in auxiliaryFiles"
                  :key="file.key"
                >
                  <td>{{ file.format }}</td>
                  <td>
                    <a
                      :href="file.url"
                      download
                    >{{ getUrlFileName( file.url ) }}</a>
                  </td>
                  <td>{{ $t( file.descriptionKey ) }}</td>
                  <td>{{ $root.$data[ "version_number" ] }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <b-button
            v-if="metadataUrl"
            :label="$t('download.previewMetadata')"
            icon-left="magnify"
            :aria-expanded="String(showMetadataJSON)"
            @click="toggleMetadataPreview"
          />
          <div
            v-if="showMetadataJSON && metadataJSON"
            class="box metadata-preview"
          >
            <vue-json-pretty
              :data="metadataJSON"
              :show-length="true"
            />
          </div>

          <h2
            v-if="archivedVersions.length"
            id="downloads-versions-dump"
            class="title is-5"
          >
            {{ $t("download.archived_title") }}
          </h2>

          <div
            v-if="archivedVersions.length"
            class="table-wrapper"
          >
            <table>
              <thead>
                <tr>
                  <th>{{ $t("download.version") }}</th>
                  <th v-if="hasArchivedMetadata">
                    Metadata
                  </th>
                  <th v-if="hasArchivedGpkgDump">
                    {{ $t("download.gpkg_dump") }}
                  </th>
                  <th v-if="hasArchivedTileIndex">
                    {{ $t("download.tile_index") }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="entry in archivedVersions"
                  :key="entry.version"
                >
                  <td>{{ entry.version }}</td>
                  <td v-if="hasArchivedMetadata">
                    <a
                      v-if="entry.metadata"
                      :href="entry.metadata"
                      download
                    >{{ getUrlFileName( entry.metadata ) }}</a>
                    <span v-else>—</span>
                  </td>
                  <td v-if="hasArchivedGpkgDump">
                    <a
                      v-if="entry.gpkgDump"
                      :href="entry.gpkgDump.url"
                      download
                    >{{ getUrlFileName( entry.gpkgDump.url ) }}</a>
                    <template v-if="entry.gpkgDump">
                      (<a :href="entry.gpkgDump.url + '.sha256.txt'">SHA-256</a>)
                    </template>
                    <span v-else>—</span>
                  </td>
                  <td v-if="hasArchivedTileIndex">
                    <a
                      v-if="entry.tileIndex"
                      :href="entry.tileIndex"
                      download
                    >{{ entry.tileIndex }}</a>
                    <span v-else>—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>


          <h2 class="title is-5">
            Terms of use
          </h2>
          <p
            xmlns:cc="http://creativecommons.org/ns#"
            xmlns:dct="http://purl.org/dc/terms/"
          >
            <a
              property="dct:title"
              rel="cc:attributionURL"
              :href="config.webUrl"
            >3DBAG</a> by the
            <a
              rel="cc:attributionURL dct:creator"
              property="cc:attributionName"
              :href="config.geoinfoUrl"
            >3D geoinformation research group</a>
            and
            <a
              rel="cc:attributionURL dct:creator"
              property="cc:attributionName"
              :href="config.threeDgiUrl"
            >3DGI</a>
            is licensed under
            <a
              :href="config.creativecommonsUrl"
              target="_blank"
              rel="license noopener noreferrer"
              style="display:inline-block;"
            >CC BY 4.0<img
              style="height:22px!important;margin-left:3px;vertical-align:text-bottom;"
              :src="config.creativeCommonsIconUrl + '/cc.svg?ref=chooser-v1'"
            ><img
              style="height:22px!important;margin-left:3px;vertical-align:text-bottom;"
              :src="config.creativeCommonsIconUrl + '/by.svg?ref=chooser-v1'"
            ></a>
          </p>
          <p v-if="menu.documentation">
            Read the <a
              :href="config.docsUrl + '/en/copyright'"
              target="_blank"
            >terms of use for the 3DBAG</a>.
          </p>
        </div>
      </b-tab-item>
    </b-tabs>
  </section>
</template>

<script>
import VueJsonPretty from 'vue-json-pretty';
import 'vue-json-pretty/lib/styles.css';
import { appConfig } from '@/config';
import {
	getArchivedVersions,
	getAuxiliaryFiles,
	getGpkgDump,
	getWebServiceRows,
	isDefinedUrl
} from '@/utils/manifest';

export default {

	name: 'DownloadView',

	components: { VueJsonPretty },

	props: {
		tab: { type: String, required: true },
		tileIndexUrl: { type: String, default: null },
		tileFormats: { type: Array, required: true },
		selectedTile: { type: String, default: null },
		tileAttributes: { type: Object, default: null },
		canPickTile: Boolean
	},

	data() {

		return {
			config: appConfig,
			menu: this.$root.$data.menu,
			settings: this.$root.$data.settings,
			versionData: this.$root.$data.version_data,
			versionsDataArchived: this.$root.$data.versions_data_archived,
			showMetadataJSON: false,
			metadataJSON: null
		};

	},

	computed: {
		tileFiles() {

			if ( ! this.tileIndexUrl || ! this.selectedTile ) return [];
			const [ x, y, z ] = this.selectedTile.split( '-' );
			return this.tileFormats.map( ( { key, hashProperty } ) => ( {
				format: key,
				url: this.versionData[ key ].replaceAll( '{TID_X}', x ).replaceAll( '{TID_Y}', y ).replaceAll( '{TID_Z}', z ),
				sha256: this.tileAttributes?.[ hashProperty ]
			} ) );

		},
		gpkgDump() {

			return getGpkgDump( this.versionData );

		},
		metadataUrl() {

			return isDefinedUrl( this.versionData.metadata ) ? this.versionData.metadata : null;

		},
		auxiliaryFiles() {

			return getAuxiliaryFiles( this.versionData );

		},
		webServiceRows() {

			return getWebServiceRows( this.versionData );

		},
		archivedVersions() {

			return getArchivedVersions( this.versionsDataArchived );

		},
		hasArchivedMetadata() {

			return this.archivedVersions.some( entry => entry.metadata );

		},
		hasArchivedGpkgDump() {

			return this.archivedVersions.some( entry => entry.gpkgDump );

		},
		hasArchivedTileIndex() {

			return this.archivedVersions.some( entry => entry.tileIndex );

		},
	},

	mounted() {

		this.previousFocus = document.activeElement;
		this.$refs.closeButton.focus( { preventScroll: true } );

	},

	beforeDestroy() {

		if ( this.$el.contains( document.activeElement ) ) this.previousFocus?.focus( { preventScroll: true } );

	},

	methods: {
		getUrlFileName( url ) {

			try {

				return decodeURIComponent( new URL( url, window.location.href ).pathname.split( '/' ).pop() );

			} catch ( error ) {

				return url.split( /[?#]/ )[ 0 ].split( '/' ).pop();

			}

		},

		getCJLoupeUrl( file ) {

			if ( ! this.settings.cjloupe || ! [ 'CityJSON', 'CityJSONL' ].includes( file.format ) ) return null;
			return `https://3dgi.github.io/CJLoupe/?cj=${ encodeURIComponent( file.url ) }`;

		},
		async toggleMetadataPreview() {

			this.showMetadataJSON = ! this.showMetadataJSON;
			if ( ! this.showMetadataJSON || this.metadataJSON ) return;
			try {

				const response = await fetch( this.metadataUrl );
				this.metadataJSON = await response.json();

			} catch ( error ) {

				this.showMetadataJSON = false;
				console.error( error );

			}

		}
	}
};
</script>

<style>
.download-sheet {
  position: absolute;
  z-index: 8;
  inset-inline: 0;
  bottom: var(--attribution-clearance, 2rem);
  display: flex;
  flex-direction: column;
  width: min(68rem, calc(100% - 1rem));
  max-height: min(55%, 32rem);
  margin-inline: auto;
  background: white;
  border-radius: 0.75rem;
  box-shadow: 0 6px 24px rgb(23 39 55 / 22%);
}

.download-sheet-header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem 0.25rem;
}

.download-sheet-header h2 {
  color: #172737;
  font-size: 1.125rem;
  font-weight: 600;
}

.download-sheet > .b-tabs {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.download-sheet .tabs {
  flex: none;
  margin: 0;
  padding-inline: 1rem;
}

.download-sheet .b-tabs .tab-content {
  min-height: 0;
  padding: 0.85rem 1rem 1rem;
  overflow: auto;
  overscroll-behavior: contain;
}

.download-sheet .table-wrapper {
  overflow-x: auto;
}

.download-sheet .content table {
  font-size: 0.875rem;
}

.download-sheet .download-prompt {
  margin-bottom: 0.65rem;
}

.download-sheet .download-prompt:last-child {
  margin-bottom: 0;
}

.tile-file-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

.tile-checksum {
  font-family: monospace;
  overflow-wrap: anywhere;
  min-width: 7rem;
}

.download-sheet .metadata-preview {
  margin-top: 0.75rem;
}

.download-sheet-enter-active,
.download-sheet-leave-active {
  transition: transform 220ms ease, opacity 220ms ease;
}

.download-sheet-enter,
.download-sheet-leave-to {
  transform: translateY(calc(100% + var(--attribution-clearance, 2rem)));
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .download-sheet-enter-active,
  .download-sheet-leave-active {
    transition: none;
  }
}
</style>
