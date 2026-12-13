import { createMemoryHistory } from 'vue-router';
import {
	createAppI18n,
	resolvePreferredLocale,
	saveStoredLocale
} from '@/locale/i18n';

vi.mock( '@/components/ThreeViewer.vue', () => ( { default: {} } ) );

import { createAppRouter } from '@/router';

function mockNavigatorLanguages( languages ) {

	vi.spyOn( navigator, 'languages', 'get' ).mockReturnValue( languages );
	vi.spyOn( navigator, 'language', 'get' ).mockReturnValue( languages[ 0 ] || '' );

}

afterEach( () => {

	vi.restoreAllMocks();
	localStorage.clear();

} );

it( 'resolves locale from localStorage, then navigator.languages, falling back to en', () => {

	mockNavigatorLanguages( [ 'de-DE', 'nl-BE', 'en-US' ] );
	expect( resolvePreferredLocale() ).toBe( 'nl' );

	saveStoredLocale( 'en' );
	expect( resolvePreferredLocale() ).toBe( 'en' );

	localStorage.setItem( '3dbag-locale', 'de' );
	expect( resolvePreferredLocale() ).toBe( 'nl' );

	mockNavigatorLanguages( [ 'fr-FR' ] );
	expect( resolvePreferredLocale() ).toBe( 'en' );

} );

it( 'redirects root and locale-less paths using preferred locale while keeping explicit locale URLs', async () => {

	mockNavigatorLanguages( [ 'nl-NL' ] );
	const i18n = createAppI18n();
	const router = createAppRouter( { history: createMemoryHistory(), i18n } );

	await router.push( '/' );
	await router.isReady();
	expect( router.currentRoute.value.fullPath ).toBe( '/nl/viewer' );
	expect( i18n.global.locale.value ).toBe( 'nl' );

	// Visiting an explicit English link keeps English without overwriting preference.
	await router.push( '/en/viewer' );
	expect( i18n.global.locale.value ).toBe( 'en' );
	expect( localStorage.getItem( '3dbag-locale' ) ).toBeNull();

	// Stored preference overrides browser language on subsequent root visits.
	saveStoredLocale( 'en' );
	await router.push( '/' );
	expect( router.currentRoute.value.fullPath ).toBe( '/en/viewer' );

} );
