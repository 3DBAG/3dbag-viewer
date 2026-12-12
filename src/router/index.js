import Vue from 'vue';
import Router from 'vue-router';
import ThreeViewer from '@/pages/Viewer';
import Documentation from '@/pages/Documentation';
import DashboardView from '@/pages/DashboardView';
import i18n from "@/locale/i18n";

Vue.use( Router );

const router = new Router( {
	linkActiveClass: "is-active",
	mode: 'history',
	routes: [
		{
			path: '/',
			redirect: `/${i18n.fallbackLocale}/viewer`,
		},
		{
			path: '/:locale',
			component: { render: h => h( 'router-view' ) },
			name: 'pages',
			children: [
				{
					path: 'viewer',
					name: 'Viewer',
					component: ThreeViewer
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
								[ '#downloads-gpkg-dump', '#metadata', '#downloads-versions-dump' ].includes( hash ) ? 'other' : 'tiles'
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
	],

	scrollBehavior( to ) {

		if ( to.hash ) return { selector: to.hash };

	}
} );

const previousQuery = {};
const pages = router.options.routes.find( route => route.name === 'pages' ).children;

router.beforeEach( ( to, from, next ) => {

	if ( Object.keys( from.query ).length ) {

		const query = { ...from.query };
		if ( from.name === 'Viewer' ) delete query.download;
		previousQuery[ from.name ] = query;

	}

	// Redirect unprefixed page URLs such as /dashboard to the current locale.
	if ( ! i18n.availableLocales.includes( to.params.locale ) ) {

		const page = pages.find( route => route.path === to.params.locale?.toLowerCase() );
		if ( ! page ) return next( '/' );
		const locale = i18n.availableLocales.includes( from.params.locale ) ? from.params.locale : i18n.fallbackLocale;
		return next( { name: page.name, query: to.query, hash: to.hash, params: { locale } } );

	}

	i18n.locale = to.params.locale;
	if ( from.name !== to.name && to.name in previousQuery ) {

		const query = { ...previousQuery[ to.name ], ...to.query };
		delete previousQuery[ to.name ];
		return next( { name: to.name, query, hash: to.hash, params: to.params } );

	}
	next();

} );

export default router;
