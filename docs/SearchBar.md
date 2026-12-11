# Viewer search

The viewer uses [PDOK Locatieserver](https://www.pdok.nl/introductie/-/article/pdok-locatieserver-1) to suggest and locate addresses, streets, postcodes, localities, and municipalities. It also resolves exact BAG nummeraanduiding and adresseerbaar object IDs. Suggestions are grouped by type in relevance order.

Search for a building with its 16-digit BAG pand ID or full `NL.IMBAG.Pand.…` identifier, or select an address linked to a single BAG verblijfsobject pand. The [PDOK BAG Features API](https://api.pdok.nl/kadaster/bag/ogc/v2) resolves the building identifier and footprint, and the viewer selects the matching building by `identificatie` as its 3D tile loads. If the building is unavailable in the active dataset, the viewer shows a location marker and a status message.

Type in the map toolbar to open suggestions below the search field. Use Up and Down to move through suggestions, Enter to select, and Escape to dismiss them. Search labels and status messages are available in Dutch and English.

The optional environment variables `VUE_APP_PDOK_LOCATIESERVER_URL` and `VUE_APP_PDOK_BAG_URL` override the two service base URLs. See [the environment example](../.env.example) for their defaults.
