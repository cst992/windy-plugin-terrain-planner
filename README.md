# Elevation Ruler

**Your Altitude. Your Perspective.**

An independent, free Windy plugin for visualizing terrain relative to a selected reference elevation.

![Elevation Ruler preview (v0.3.0)](src/screenshot.jpg)

## Getting started

1. Open Elevation Ruler in Windy and read the usage notice.
2. Use a 2D map and zoom in to level 8 or closer.
3. Select a reference elevation with the slider or +/- buttons (500 ft increments, 0–25,000 ft).
4. Adjust opacity from 0–100%. Toggle Terrain to disable the overlay.
5. Open settings to change color thresholds, hillshade intensity and terrain detail. Use the point inspection button to inspect an approximate DEM cell elevation.

## Default color bands

The difference is the selected reference elevation minus the DEM elevation, in feet.

| Color | Difference |
| --- | --- |
| Red | Zero or negative |
| Orange | Greater than zero, up to 500 ft |
| Yellow | Greater than 500, up to 1,000 ft |
| Green | Greater than 1,000 ft |

Gray hatch indicates unknown/unclassified data. Confirmed ocean may be transparent. Coverage and detail are limited by the view and device. Green does not mean safe.

## Important notice

NOT FOR NAVIGATION. This experimental, uncertified tool is for general geographic visualization only. It is not a navigation aid, flight planning system or terrain/obstacle avoidance system. Do not use it for flight decisions, minimum altitudes, route selection or obstacle clearance. Data may be inaccurate, incomplete, outdated or unavailable. No verified obstacle data is included. Grid spacing is not source accuracy; vertical datum is not verified per tile. Use official current aeronautical information and approved equipment. Provided AS IS without warranties. To the extent permitted by law, developers and contributors disclaim liability arising from use or reliance. Nothing excludes liability that cannot lawfully be excluded.

## Data and attribution

- [Mapzen terrain tiles on AWS](https://registry.opendata.aws/terrain-tiles/) — [source-specific attribution and license terms](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/), data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- The underlying data remain subject to their respective licenses.

## Privacy and support

The plugin stores terrain settings locally and requests map tiles from AWS and OpenFreeMap. Requests may disclose IP addresses and tile coordinates to those providers. Optional support is available through an external link on eligible desktop web environments only; no features require payment.

## Known limitations

Tested on desktop and iPhone during private beta. Android and iPad compatibility require separate verification. Mobile weather radar may delay touch controls. Coverage can be partial during map movement, network failures or changes in detail.

## Development

Built with the [Windy plugin template](https://github.com/windycom/windy-plugin-template). Install dependencies with `npm install`, then run `npm start` and open Windy's developer mode with the local development URL. This is an independent project, not an official Windy product.
