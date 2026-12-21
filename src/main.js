import '@/styles/main.css';
import { appConfig, loadRuntimeConfig } from './config';

async function start() {

	if ( import.meta.env.VUE_APP_RUNTIME_CONFIG === 'true' ) {

		Object.assign( appConfig, await loadRuntimeConfig() );

	}

	// The router and its components read appConfig as their modules load.
	await import( './mount' );

}

start().catch( error => {

	console.error( error );
	const message = document.createElement( 'p' );
	message.setAttribute( 'role', 'alert' );
	message.textContent = 'The 3DBAG viewer could not start. Please try again.';
	const retry = document.createElement( 'button' );
	retry.textContent = 'Retry';
	retry.addEventListener( 'click', () => window.location.reload() );
	document.getElementById( 'app' ).replaceChildren( message, retry );

} );
