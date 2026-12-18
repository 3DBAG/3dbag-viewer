import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default mergeConfig(
	viteConfig,
	defineConfig( {
		envDir: false,
		test: {
			environment: 'jsdom',
			globals: true,
			setupFiles: [ './tests/setup.js' ],
			css: false
		}
	} )
);
