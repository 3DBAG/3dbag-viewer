import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import nl from './locales/nl.json';

export function createAppI18n( locale = 'en' ) {

	return createI18n( {
		legacy: false,
		globalInjection: true,
		locale,
		fallbackLocale: 'en',
		messages: { en, nl }
	} );

}

export default createAppI18n();
