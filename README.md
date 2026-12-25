# 3DBAG Viewer

This is the repository for the components of the website and viewer of the 3DBAG. For general 3DBAG or data-related questions, issues see https://docs.3dbag.nl/en/contact/ . 

The Vue viewer imports its 3D Tiles on MapLibre engine from
`vimoc/maplibre/3dtiles`. The app pins a vimoc commit in `package.json` and
`package-lock.json`. See the [vimoc usage guide](https://github.com/3DGI/vimoc#streaming-3d-tiles).

To test a local vimoc checkout alongside this app, run `npm install --no-save ../vimoc`
before starting the dev server. The Vue adapter converts RD camera targets to WGS84
longitude and latitude for the engine.

## Installation

Requires Node version 26 (you can use [nvm](https://github.com/nvm-sh/nvm) to install)

```
npm install
```

Alternatively, use the Nix development shell, which provides Node 26 and npm 11:

```
nix develop
npm install
```

### Compiles and hot-reloads for development
```
npm run serve
```

### Compiles and minifies for production
```
npm run build
```

### Startup

Hosted builds use `VUE_APP_RUNTIME_CONFIG=true npm run build`. The HTML starts
one same-origin request for `/viewer-config.json` while the browser downloads
the app module and styles. The module runs only after configuration validation.
Keep the app imports in `src/mount.js` because modules read the URLs as they
initialize. Without the flag the viewer uses its build-time defaults and
does not request the JSON file.

### Environment-specific URLs

Hosted release slots use `VUE_APP_RUNTIME_CONFIG=true npm run build`. The same
files work on staging and production. Before mounting, the viewer fetches
`/viewer-config.json` from its own origin without caching or following redirects.
The edge must return a JSON object with `environment` (`production` or `staging`),
`edition` and eight HTTPS origins without trailing slashes: `webUrl`,
`productionWebUrl`, `latestUrl`, `dataUrl`, `apiUrl`, `dashboardUrl`, `docsUrl`
and `labsUrl`. The viewer stops and offers a retry if configuration is unavailable
or invalid. Staging shows a preview banner and links to the published viewer.

The manifest's current release must match the served edition for its attribute
list, colormaps, release type, file size and checksum to apply. The legacy
edition `v20261215` also matches `v2026.12.15`. Other editions keep the current
service and download URLs and show the edition supplied by the edge.

Local and feature builds omit the flag and use build-time settings.
Production URLs are the defaults. To build against a local services stack, copy
`.env.local.example` to `.env.local` and run `npm run build` or `npm run serve`.

The main service variables are `VUE_APP_WEB_URL`, `VUE_APP_DOCS_URL`,
`VUE_APP_API_URL`, `VUE_APP_DATA_URL`, `VUE_APP_LABS_URL` and `VUE_APP_DASHBOARD_URL`.
Current files use `VUE_APP_LATEST_URL` if set, otherwise the configured data
service's `/latest` path or the production latest host when no override is set.

To use the local dashboard with `npm run serve`, start `just run` in the
`3dbag-dashboard` checkout and add the following to `.env.development.local`
in the viewer before starting Vite. The viewer appends `/dashboard/` to this
origin. Production builds ignore this development override.

```dotenv
VUE_APP_DASHBOARD_URL=http://127.0.0.1:8050
```

### Custom data manifest

`src/assets/manifest.json` defines the active data version, the sources shown on
the download page, and optional navigation links. Sources that are omitted from
the active version are omitted from the interface. The viewer supports the
`lod12`, `lod13`, and `lod22` entries in `Cesium3DTilesets` or `3DTilesets`.

Set `MANIFEST_PATH` to use another manifest without modifying the bundled file.
Relative paths are resolved from the repository root; absolute paths also work.

```sh
MANIFEST_PATH=../data/manifest.json npm run serve
```

For example, a deployment with one experimental tileset and no external project
links can use:

```json
{
  "menu": {
    "documentation": false,
    "dashboard": false,
    "feedback": false
  },
  "settings": {
    "defaultBasemap": "openfreemap"
  },
  "locations": {
    "example": {
      "name": "Example building",
      "rdx": 155000,
      "rdy": 463000,
      "ox": 200,
      "oy": 250,
      "oz": 200
    }
  },
  "latest": "experiment",
  "versions": {
    "experiment": {
      "release-type": "experimental",
      "visible_attributes": [
        "identificatie",
        "status"
      ],
      "Cesium3DTilesets": {
        "lod22": "https://example.test/experiment/tileset.json"
      }
    }
  }
}
```

`settings.defaultBasemap` selects the initial viewer basemap: `standaard` (raster
BRT), `grijs` (grayscale raster BRT), `luchtfoto` (aerial imagery), or `openfreemap`.
Missing or invalid values fall back to `standaard`. Users can still switch basemaps
using the toolbar.

To show a dismissible service notice, add a root-level `serviceNotice` to the
manifest used at build time. Its `body` is required; `title` is optional and
defaults to a localized “Service notice” label. Both fields accept a plain
string or localized text. Omit `serviceNotice` to hide the banner.

```json
"serviceNotice": {
  "title": { "en": "Maintenance", "nl": "Onderhoud" },
  "body": {
    "en": "Some services are temporarily unavailable.",
    "nl": "Sommige diensten zijn tijdelijk niet beschikbaar."
  }
}
```

Viewer links include `basemap` and `lod` query parameters alongside the camera
coordinates, for example `?basemap=openfreemap&lod=lod22`. These override the
manifest defaults and follow toolbar changes and browser back/forward navigation.
Missing or invalid values are replaced with the defaults; a LoD must be available
in the active version's tilesets.

Root-level `locations` may be a named object as above or an array. On an initial visit
without camera coordinates in the route, the viewer chooses one valid location
at random. Each location uses the route-compatible RD target (`rdx`, `rdy`) and
local east/up/south camera offset (`ox`, `oy`, `oz`). If no valid locations are
configured, the viewer targets the center of the root 3D Tiles bounding sphere
from a capped 100-500 metre viewing distance. This keeps nationwide tilesets
close enough to show buildings rather than fitting their complete extent. The
root tileset extent is also shown as a primary-blue dashed boundary, with the map
outside it darkened by a translucent mask and exterior labels hidden.

Optionally, a root-level `boundary` GeoJSON `Polygon` or `MultiPolygon` (in WGS84
`[lng, lat]` coordinates) can be set in the manifest to override the rectangular
tileset bounding box for the dashed outline, outside-AOI mask, pan limits, and
exterior label filtering (such as the simplified Netherlands polygon in the
default manifest).

Each version may define `visible_attributes` as an ordered array of structural
metadata property names shown in the building attribute panel. If the property
is omitted or is not an array, all attributes available on the selected feature
are shown. An empty array hides all metadata rows; the tile number remains
visible when available.

The optional download sources are `TILE_INDEX`, `CityJSON`, `OBJ`, `GPKG`,
`IFC`, `WMS`, `WFS`, `OGCAPI`, `GPKG_DUMP`, `metadata`, and
`missing_buildings`. Per-tile downloads require `TILE_INDEX` as well as at least
one per-tile format. Existing manifests without a `menu` object keep the default
menu behavior: documentation and feedback are enabled and dashboard is hidden.

### Lints and fixes files
```
npm run lint
```

## Development

### Following the guidelines

We are using [ESLint](https://eslint.org/) to enforce Vue's [style guide](https://v3.vuejs.org/style-guide/). This means, the project will not compile if those guidelines are not followed.

#### Automatically fix issues

Just run:
```
npm run lint
```

#### Using Visual Studio Code

If you are using VS Code for development, you can enable ESLint suggestions on the editor:

1. Install the [Vuter](https://marketplace.visualstudio.com/items?itemName=yoyo930021.vuter) and [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) plugins
2. Add the following lines to your VS Code `setting.json`:
```JSON
"eslint.validate": [
    "javascript",
    "javascriptreact",
    "vue"
],
"vetur.validation.template": false
```

## 3DBAG organisation

This software is part of the 3DBAG project. For more information visit the [3DBAG organisation](https://github.com/3DBAG).
