import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-terrain-planner',
    version: '0.2.6',
    icon: '🏔️',
    title: 'Terrain Planner',
    description: 'Experimental geographic visualization only. Not a navigation aid or flight planning system.',
    author: 'Terrain Planner Project',
    desktopUI: 'embedded',
    mobileUI: 'small',
    routerPath: '/terrain-planner',
    private: true,
};

export default config;
