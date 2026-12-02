import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-terrain-planner',
    version: '0.3.0',
    icon: '🏔️',
    title: 'Elevation Ruler',
    description: 'Explore terrain relative to a chosen elevation with adjustable color bands and shaded relief. Experimental visualization only. Not for navigation.',
    author: 'Elevation Ruler Project',
    desktopUI: 'embedded',
    mobileUI: 'small',
    routerPath: '/terrain-planner',
    private: true,
};

export default config;
