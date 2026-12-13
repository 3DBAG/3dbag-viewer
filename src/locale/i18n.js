import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import nl from './locales/nl.json';

const LOCALE_STORAGE_KEY = '3dbag-locale';
const MESSAGES = { en, nl };

export function saveStoredLocale( locale ) {

	try {

		localStorage.setItem( LOCALE_STORAGE_KEY, locale );

	} catch {}

}

export function resolvePreferredLocale( available = Object.keys( MESSAGES ), fallback = 'en' ) {

	try {

		const stored = localStorage.getItem( LOCALE_STORAGE_KEY );
		if ( available.includes( stored ) ) return stored;

	} catch {}

	const languages = navigator.languages?.length ? navigator.languages : [ navigator.language ];
	for ( const lang of languages ) {

		const base = lang?.trim().toLowerCase().split( '-' )[ 0 ];
		if ( available.includes( base ) ) return base;

	}
	return fallback;

}

export function createAppI18n( locale = resolvePreferredLocale() ) {

	return createI18n( {
		legacy: false,
		globalInjection: true,
		locale,
		fallbackLocale: 'en',
		messages: MESSAGES
	} );

}

export default createAppI18n();
