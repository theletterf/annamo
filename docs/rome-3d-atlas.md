# Rome's 3D atlas and other city sources

What the city of Rome and others publish that could make Rome's buildings better, checked on 31 December 2026 for issues 111, 112, 75 and 70. A source goes into the game only with an open license or written permission.

| Source | What can be had | Terms | Decision |
| --- | --- | --- | --- |
| [Atlante di Roma Capitale](https://geoportale.comune.roma.it/atlante/), 3D mesh and BIM | A viewer. No download, API or catalogue entry for the mesh is documented | None stated; the city's [legal notes](https://www.comune.roma.it/web/it/note-legali.page) keep the rights to its contents | Ask for permission. Until then, not used |
| [Atlante delle Scuole 3D](https://geoportale.comune.roma.it/atlantedellescuole3d/) | A viewer: schools as points on a 3D map. No models of single schools are documented | As above | Not used |
| City map server (WFS), `DIPSCU:*`: nurseries and schools of 2026-27 with coordinates and building codes | GeoJSON, 390 nurseries, 333 preschools, 916 state schools | None stated | Not used in the game; it served to check the row below |
| City map server, `DIPPC:100_Edifici_Volumi_2020`: 386,769 building volumes with heights | GeoJSON | None stated | Not needed: it has the fields of the regional map below, which comes with a license |
| Regione Lazio, topographic map of 2020 (`2020_DBGT_5K_SHP/Roma.zip`, 1.2 GB, in the [file browser](https://geoportale.regione.lazio.it/cartografia/)) | Shapefiles with the classes of the 2014 map the game was built from, for the whole municipality instead of one sheet | The region's pages name CC BY 4.0 for the data it publishes; the file itself names none | **Used** since January 2027, see below |
| [Open data](https://dati.comune.roma.it/), d158 and d156: nurseries and preschools of 2022-23 | CSV, with addresses and no coordinates | CC BY | **Used**, see below |
| Overture Maps, layer `address`: 406,810 street numbers on Rome's map | GeoParquet | CC BY 4.0 | **Used** to place the row above. It can also place the city's list of shops (issue 72) |
| Open data, d881: covered markets | CSV, with addresses | CC BY-SA | Not used: its share-alike terms do not mix with the ODbL of the map's files |
| Open data on the city's libraries | Loans and members by library, no addresses | CC BY | Nothing to use |
| [AGEA](https://geoportale.agea.gov.it/), RGB aerial photographs corrected for the ground, 20 cm, 2022 to 2024 | GeoTIFF from the portal, reported as at most 20 tiles a request, with a code sent by email | CC BY 4.0, by the portal's own legal notes | **May be used** for the view from above and the colors of roofs (issue 75). A person has to ask for the sheets: the form has a captcha and sends a code by email. Lazio was flown in May and June 2023; the city as it is now needs 49 sheets of about 1 GB. `cities/roma/tools/photo.py` lists them, lays them over the drawn picture and measures the color of the roofs |
| [Aerofototeca](https://geoportale.comune.roma.it/aerofototeca/), aerial photographs of 2022, about 6 cm | Single frames, 350 to 700 MB each, not one seamless picture | CC BY-NC 4.0 inside the files looked at for issue 75; the catalogue says only "Roma Capitale" | Not used, since the license forbids commercial use. The catalogue did not answer for single frames on 31 December |
| Environment ministry, [lidar](https://gn.mase.gov.it/portale/distribuzione-dati-pst) of 2008 and 2010, 1 m | GeoTIFF of ground and surface along the Tiber | CC BY 4.0 | **May be used** for roof shapes (issue 70). Not tried: the download server could not be reached |

## Nurseries and preschools

`cities/roma/tools/town.py nurseries` puts the 541 that the city runs itself on the house at their street number. Private ones are left out, because they come and go and the list is from 2022-23. Compared with the city's own points of 2026-27, 531 of the 541 still exist, and the street numbers lie a median of 32 m from those points (413 compared, 10 of them more than 150 m off).

- 69 houses become schools, and 73 schools get their name.
- 132 had their name already or share a house with one that has.
- 267 are not placed: 121 have no such address in the list, 79 stand by a school already on the map or in a house with another use, 34 have no house near the number, 33 are off the map.

## The regional map of 2020

Compared with the 2014 map (`UN_VOL`, building volumes) inside the game's 1,935 squares:

- 748 volumes (42 hectares) stand where the 2014 map had nothing. 723 of them are dated 2023.
- 2,178 volumes of the 2014 map (54 hectares) are no longer there.
- The rest covers about the same ground: 198,483 volumes on 4,957 hectares, against 199,947 on 4,967. Most are still dated 2003, so roofs do not get finer.

The game has been built from this map since January 2027. `cities/roma/tools/region.py` puts it together from the files of Rome, Ciampino, Frascati and Grottaferrata. From the 2014 map come the Vatican, which lies in no town of the region, and the ruins, because the newer one leaves out some arches of Nero's aqueduct.

## If the city says yes

Ask for one small sample first and look at: its frame and heights against the ground of the game, triangles and pictures per building, and what is left after `tools/world` has cut it into squares. A mesh from aerial photographs is usually one surface with trees and cars in it, so roofs and heights measured from it are likelier to be of use than the mesh itself.
