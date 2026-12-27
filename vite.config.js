import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const rootDir = path.dirname( fileURLToPath( import.meta.url ) );
const manifestPath = path.resolve( rootDir, process.env.MANIFEST_PATH || 'src/assets/manifest.json' );

export default defineConfig( {
	base: '/',
	envPrefix: [ 'VITE_', 'VUE_APP_' ],
	plugins: [ vue() ],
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
