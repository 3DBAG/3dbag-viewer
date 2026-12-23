import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const rootDir = path.dirname( fileURLToPath( import.meta.url ) );
const manifestPath = path.resolve( rootDir, process.env.MANIFEST_PATH || 'src/assets/manifest.json' );

let runtimeConfig;
const viewerStartup = {
	name: 'viewer-startup',
	configResolved( config ) {

		runtimeConfig = config.env.VUE_APP_RUNTIME_CONFIG === 'true';

	},
	transformIndexHtml( html, { bundle, chunk } ) {

		const tags = [];
		if ( runtimeConfig ) {

			// Start before the bootstrap downloads. The app handles failures after it loads.
			tags.push( {
				tag: 'script',
				children: "window.__viewerConfigRequest = fetch('/viewer-config.json', {cache:'no-store', mode:'same-origin', redirect:'error'}).catch(() => null);"
			} );

		}
		if ( bundle ) {

			// The entry imports only mount.js. Preload it without running it before validation.
			const [ mount ] = chunk.dynamicImports;
			tags.push( { tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: '/' + mount } } );
			for ( const file of bundle[ mount ].viteMetadata.importedCss ) {

				tags.push( { tag: 'link', injectTo: 'head', attrs: { rel: 'stylesheet', crossorigin: true, href: '/' + file } } );

			}

		}
		return tags;

	}
};

export default defineConfig( {
	base: '/',
	envPrefix: [ 'VITE_', 'VUE_APP_' ],
	plugins: [ vue(), viewerStartup ],
	resolve: {
		alias: {
			'@': path.resolve( rootDir, 'src' ),
			'@manifest': manifestPath
		}
	},
	build: {
		sourcemap: true
	},
	preview: {
		allowedHosts: ['gilfoyle.tail9ee977.ts.net']
	}
} );
