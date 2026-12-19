import { createRouter, createWebHistory, RouterView } from 'vue-router';
import Viewer from '@/pages/Viewer.vue';
import Documentation from '@/pages/Documentation.vue';
import DashboardView from '@/pages/DashboardView.vue';
import defaultI18n, { resolvePreferredLocale } from '@/locale/i18n';

export function createAppRouter( { history = createWebHistory(), i18n = defaultI18n } = {} ) {

	const fallbackLocale = String( i18n.global.fallbackLocale.value || 'en' );
	const defaultLocale = () => resolvePreferredLocale( i18n.global.availableLocales, fallbackLocale );

	const routes = [
		{
			path: '/',
			redirect: () => `/${ defaultLocale() }/viewer`,
		},
		{
			path: '/:locale',
			component: RouterView,
			name: 'pages',
			children: [
				{
					path: 'viewer',
					name: 'Viewer',
					component: Viewer
				},
				{
					path: 'download',
					name: 'Download',
					redirect: ( { params, query, hash } ) => ( {
						name: 'Viewer',
						params,
						query: {
							...query,
							download: hash === '#webservices' ? 'webservices' :
								hash === '#downloads-versions-dump' ? 'archive' :
									[ '#downloads-gpkg-dump', '#metadata' ].includes( hash ) ? 'other' : 'tiles'
						},
						hash
					} )
				},
				{
					path: 'dashboard',
					name: 'Dashboard',
					component: DashboardView
				},
				{
					path: 'docs',
					name: 'Docs',
					component: Documentation
				}
			],
		},
	];

	const router = createRouter( {
		linkActiveClass: 'is-active',
		history,
		routes,
		scrollBehavior( to ) {

			if ( to.hash ) return { el: to.hash };

		}
	} );

	const previousQuery = {};
	const pages = routes.find( route => route.name === 'pages' ).children;

	router.beforeEach( ( to, from ) => {

		if ( Object.keys( from.query ).length ) {

			const query = { ...from.query };
			if ( from.name === 'Viewer' ) delete query.download;
			previousQuery[ from.name ] = query;

		}

		const localeParam = Array.isArray( to.params.locale ) ? to.params.locale[ 0 ] : to.params.locale;
		const fromLocale = Array.isArray( from.params.locale ) ? from.params.locale[ 0 ] : from.params.locale;
		const available = i18n.global.availableLocales;

		if ( ! available.includes( localeParam ) ) {

			const page = pages.find( route => route.path === localeParam?.toLowerCase() );
			if ( ! page ) return '/';
			const locale = available.includes( fromLocale ) ? fromLocale : defaultLocale();
			return { name: page.name, query: to.query, hash: to.hash, params: { locale } };

		}

		i18n.global.locale.value = localeParam;
		if ( typeof document !== 'undefined' ) document.documentElement.lang = localeParam;

		if ( from.name !== to.name && to.name in previousQuery ) {

			const query = { ...previousQuery[ to.name ], ...to.query };
			delete previousQuery[ to.name ];
			return { name: to.name, query, hash: to.hash, params: to.params };

		}

	} );

	return router;

}

export default createAppRouter();
