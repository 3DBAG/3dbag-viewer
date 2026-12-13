<template>
  <section
    class="download-sheet"
    :class="{ 'is-expanded': tab !== 'tiles' }"
    role="dialog"
    aria-labelledby="download-sheet-title"
    @keydown.esc.stop="$emit('close')"
  >
    <h2
      id="download-sheet-title"
      class="is-sr-only"
    >
      {{ $t('nav.download') }}
    </h2>
    <div class="download-sheet-actions">
      <button
        ref="closeButton"
        type="button"
        class="delete"
        :aria-label="$t('download.close')"
        @click="$emit('close')"
      />
    </div>
    <b-tabs
      :value="tab"
      :animated="false"
      :destroy-on-hide="true"
      @input="$emit('tab-change', $event)"
    >
      <b-tab-item
        value="tiles"
        icon="grid"
        :label="$t('download.tiles')"
      >
        <div
          id="tile-downloads"
          class="tile-downloads"
        >
          <p
            v-if="canPickTile && !tileFiles.length"
            class="download-prompt"
          >
            <b-icon
              size="is-small"
              icon="cursor-default-click-outline"
            />
            <span>{{ $t('download.selectedtilefalse') }}</span>
          </p>
          <div
            v-if="tileFiles.length"
            class="tile-download"
          >
            <div
              class="tile-summary"
              aria-live="polite"
            >
              <span class="tile-summary-label">{{ $t('tilenumber') }}</span>
              <strong class="tile-summary-id">{{ selectedTile }}</strong>
              <span class="tile-summary-version">{{ $root.$data.version_number }}</span>
            </div>
            <ul class="tile-download-list">
              <li
                v-for="file in tileFiles"
                :key="file.format"
                class="tile-download-item"
              >
                <div class="dl-group">
                  <a
                    :href="file.url"
                    class="dl-button"
                    :title="getUrlFileName( file.url )"
                    download
                  >
                    <b-icon
                      class="dl-button-icon"
                      icon="download"
                    />
                    <span class="dl-button-text">
                      <span class="dl-button-format">{{ file.format }}</span>
                      <span class="dl-button-ext">{{ getFileExtension( file.url ) }}</span>
                    </span>
                  </a>
                  <a
                    v-if="getCJLoupeUrl( file )"
                    :href="getCJLoupeUrl( file )"
                    class="dl-addon"
                    target="_blank"
                    rel="noopener noreferrer"
                    :title="$t('download.openCJLoupe')"
                    :aria-label="$t('download.openCJLoupe')"
                  >
                    <b-icon
                      size="is-small"
                      icon="eye-outline"
                    />
                  </a>
                  <a
                    v-if="menu.documentation"
                    :href="config.docsUrl + '/' + $route.params.locale + '/delivery/' + file.format.toLowerCase()"
                    class="dl-addon"
                    target="_blank"
                    :title="$t('download.documentation') + ' ' + file.format"
                    :aria-label="$t('download.documentation') + ' ' + file.format"
                  >
                    <b-icon
                      size="is-small"
                      icon="book-open-variant"
                    />
                  </a>
                </div>
                <button
                  v-if="file.sha256"
                  type="button"
                  class="dl-hash"
                  :class="{ 'is-copied': copiedHash === file.sha256 }"
                  :title="file.sha256"
                  :aria-label="$t('download.copySha') + ' ' + file.format"
                  @click="copyHash( file.sha256 )"
                >
                  <span class="dl-hash-label">SHA-256</span>
                  <code>{{ copiedHash === file.sha256 ? $t('download.copied') : shortHash( file.sha256 ) }}</code>
                  <b-icon
                    size="is-small"
                    :icon="copiedHash === file.sha256 ? 'check' : 'content-copy'"
                  />
                </button>
                <span
                  v-else
                  class="dl-hash is-unavailable"
                >
                  <span class="dl-hash-label">SHA-256</span>
                  <span>{{ $t('download.sha256inwfs') }}</span>
                </span>
              </li>
            </ul>
            <span
              class="is-sr-only"
              aria-live="polite"
            >{{ copiedHash ? $t('download.copied') : '' }}</span>
          </div>
          <p
            v-else-if="!canPickTile"
            class="download-prompt"
          >
            {{ $t('download.tilesUnavailable') }}
          </p>
        </div>
      </b-tab-item>
      <b-tab-item
        value="other"
        icon="web"
        :label="$t('download.other')"
      >
        <div class="content">
          <h3
            id="webservices"
            class="title is-6"
          >
            {{ $t('download.webservices') }}
          </h3>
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

          <h3
            v-if="tileIndexUrl"
            class="title is-6"
          >
            {{ $t('download.tile_index') }}
          </h3>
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
          <h3
            v-if="gpkgDump"
            id="downloads-gpkg-dump"
            class="title is-6"
          >
            GPKG data dump
          </h3>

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


          <h3
            v-if="auxiliaryFiles.length"
            id="metadata"
            class="title is-6"
          >
            Metadata
          </h3>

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

          <h3
            v-if="archivedVersions.length"
            id="downloads-versions-dump"
            class="title is-6"
          >
            {{ $t("download.archived_title") }}
          </h3>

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


          <h3 class="title is-6">
            Terms of use
          </h3>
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
			metadataJSON: null,
			copiedHash: null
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

		clearTimeout( this.copiedTimeout );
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

		getFileExtension( url ) {

			const name = this.getUrlFileName( url );
			const index = name.indexOf( '.' );
			return index > 0 ? name.slice( index ) : '';

		},

		shortHash( hash ) {

			return hash.length > 16 ? `${ hash.slice( 0, 6 ) }…${ hash.slice( - 4 ) }` : hash;

		},

		async copyHash( hash ) {

			try {

				if ( navigator.clipboard && window.isSecureContext ) {

					await navigator.clipboard.writeText( hash );

				} else {

					const textarea = document.createElement( 'textarea' );
					textarea.value = hash;
					textarea.setAttribute( 'readonly', '' );
					textarea.style.position = 'fixed';
					textarea.style.opacity = '0';
					document.body.appendChild( textarea );
					textarea.select();
					document.execCommand( 'copy' );
					document.body.removeChild( textarea );

				}

			} catch ( error ) {

				console.error( error );
				return;

			}
			this.copiedHash = hash;
			clearTimeout( this.copiedTimeout );
			this.copiedTimeout = setTimeout( () => {

				this.copiedHash = null;

			}, 1500 );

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
  bottom: 0;
  display: flex;
  flex-direction: column;
  width: fit-content;
  min-width: min(22rem, calc(100% - 1rem));
  max-width: min(68rem, calc(100% - 1rem));
  max-height: min(55%, 32rem);
  margin-inline: auto;
  background: white;
  border-radius: 0.75rem 0.75rem 0 0;
  box-shadow: 0 -4px 24px rgb(23 39 55 / 22%);
}

/* The map is not needed outside tile selection (it is dimmed by a backdrop),
   so allow the sheet to grow almost to the top. */
.download-sheet.is-expanded {
  width: min(68rem, calc(100% - 1rem));
  max-height: calc(100% - 1.5rem);
}

.download-sheet-actions {
  position: absolute;
  z-index: 1;
  top: 0.25rem;
  right: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  height: 2.35rem;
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
  padding: 0.25rem 2.75rem 0 0.75rem;
  font-size: 0.9rem;
}

.download-sheet .tabs a {
  padding: 0.4em 0.85em;
}

.download-sheet .b-tabs .tab-content {
  min-height: 0;
  padding: 0.6rem 1rem 0.9rem;
  overflow: auto;
  overscroll-behavior: contain;
}

.download-sheet .table-wrapper {
  overflow-x: auto;
}

.download-sheet .content table {
  font-size: 0.875rem;
}

.download-sheet .content .title:not(:first-child) {
  margin-top: 1.25rem;
}

.download-sheet .content .title {
  margin-bottom: 0.5rem;
}

.download-prompt {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.5rem 0;
  color: #5b6b7b;
  font-size: 0.9rem;
}

.tile-download {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;
}

.tile-summary {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 9rem;
  padding-right: 1.25rem;
  line-height: 1.25;
  border-right: 1px solid #e6ebf0;
}

.tile-summary-label,
.tile-summary-version {
  color: #7a8a99;
  font-size: 0.75rem;
}

.tile-summary-id {
  overflow-wrap: anywhere;
  color: #172737;
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.tile-download-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 0.75rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile-download-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.dl-group {
  display: inline-flex;
  align-items: stretch;
  border-radius: 0.65rem;
  box-shadow: 0 1px 2px rgb(23 39 55 / 12%), 0 4px 12px rgb(23 39 55 / 10%);
  transition: box-shadow 150ms ease, transform 150ms ease;
}

.dl-group:hover {
  box-shadow: 0 2px 4px rgb(23 39 55 / 14%), 0 8px 20px rgb(23 39 55 / 14%);
  transform: translateY(-1px);
}

.dl-button,
.dl-addon {
  display: inline-flex;
  align-items: center;
  color: white;
  background: #2c3e50;
  transition: background-color 150ms ease;
}

.dl-button {
  gap: 0.55rem;
  min-width: 9rem;
  padding: 0.45rem 1rem 0.45rem 0.75rem;
  border-radius: 0.65rem;
}

.dl-button:not(:last-child) {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.dl-addon {
  justify-content: center;
  width: 2.1rem;
  color: rgb(255 255 255 / 75%);
  border-left: 1px solid rgb(255 255 255 / 14%);
}

.dl-addon:last-child {
  border-top-right-radius: 0.65rem;
  border-bottom-right-radius: 0.65rem;
}

.dl-button:hover,
.dl-addon:hover {
  color: white;
  background: #3b5269;
}

.dl-button:focus-visible,
.dl-addon:focus-visible,
.dl-hash:focus-visible {
  outline: 2px solid #4f7de6;
  outline-offset: 2px;
}

.dl-button-icon {
  flex: none;
}

.dl-button-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.15;
}

.dl-button-format {
  font-size: 0.92rem;
  font-weight: 600;
}

.dl-button-ext {
  color: rgb(255 255 255 / 60%);
  font-size: 0.7rem;
}

.dl-hash {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0.45rem;
  color: #7a8a99;
  font-family: inherit;
  font-size: 0.7rem;
  line-height: 1.4;
  white-space: nowrap;
  background: none;
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

.dl-hash:hover {
  color: #2c3e50;
  background: #eef2f6;
}

.dl-hash.is-unavailable {
  cursor: default;
}

.dl-hash.is-unavailable:hover {
  color: #7a8a99;
  background: none;
}

.dl-hash-label {
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.8;
}

.dl-hash .icon {
  width: 0.85rem;
  height: 0.85rem;
  font-size: 0.8rem;
}

.dl-hash code {
  padding: 0;
  color: inherit;
  font-size: inherit;
  background: none;
}

.dl-hash.is-copied {
  color: #2f9e5b;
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
  transform: translateY(100%);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .download-sheet-enter-active,
  .download-sheet-leave-active {
    transition: none;
  }
}
</style>
