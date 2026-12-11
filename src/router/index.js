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
			component: {
				template: '<router-view @show-about="$emit(\'show-about\')" />',
			},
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

	scrollBehavior: function ( to ) {

		if ( to.hash ) {

			return {

				selector: to.hash

			};

		}

	},
} );

let previousQuery = {};
const routes = router.options.routes;
let routeNames = [];
for ( let i = 0; i < routes.length; i ++ ) {

	if ( routes[ i ].name == 'pages' ) {

		for ( let j = 0; j < routes[ i ].children.length; j ++ ) {

			routeNames.push( routes[ i ].children[ j ].name );

		}

	}

}

router.beforeEach( ( to, from, next )=> {

	if ( Object.keys( from.query ).length != 0 ) {

		const query = { ...from.query };
		if ( from.name === 'Viewer' ) {

			delete query.download;
			delete query.tid;

		}
		previousQuery[ from.name ] = query;

	}

	// Check if locale is valid or otherwise if the route directs to an existing page
	if ( ! i18n.availableLocales.includes( to.params.locale ) ) {

		const routeNamesLower = routeNames.map( a => a.toLowerCase() );
		const routeIndex = routeNamesLower.indexOf( to.params.locale.toLowerCase() );

		if ( routeIndex != - 1 && i18n.availableLocales.includes( from.params.locale ) ) {

			i18n.locale = from.params.locale;

			next( { name: routeNames[ routeIndex ], query: to.query, hash: to.hash, params: { locale: from.params.locale } } );

		} else if ( routeIndex != - 1 ) {

			i18n.locale = i18n.fallbackLocale;

			next( { name: routeNames[ routeIndex ], query: to.query, hash: to.hash, params: { locale: i18n.fallbackLocale } } );

		} else next( "/" );


	} else if ( from.name != to.name && to.name in previousQuery ) {

		const query = { ...previousQuery[ to.name ], ...to.query };
		delete previousQuery[ to.name ];
		next( { name: to.name, query, hash: to.hash, params: { locale: to.params.locale } } );

	}	else {

		i18n.locale = to.params.locale;

		next();

	}

} );

export default router;
