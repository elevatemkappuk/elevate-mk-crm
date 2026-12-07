export type NavigationCapability = string;

export interface CrmNavigationItem {
  readonly id: string;
  readonly label: string;
  readonly path: string;
  readonly icon: string;
  readonly group?: string;
  readonly exact?: boolean;
  readonly anyCapabilities?: readonly NavigationCapability[];
  readonly visibleKey?: 'crmAdmin' | 'staffManagement' | 'moderation' | 'privacy' | 'legalHolds' | 'administration';
}

export interface CrmNavigationModule {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly direct?: CrmNavigationItem;
  readonly children?: readonly CrmNavigationItem[];
}

const item = (id: string, label: string, path: string, icon: string, options: Pick<CrmNavigationItem, 'anyCapabilities' | 'visibleKey' | 'group' | 'exact'> = {}): CrmNavigationItem => ({ id, label, path, icon, ...options });

export const CRM_NAVIGATION: readonly CrmNavigationModule[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z', direct: item('dashboard', 'Dashboard', '/dashboard', 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z') },
  { id: 'people', label: 'People', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 11a4 4 0 1 0 0-8', direct: item('people', 'People', '/people', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 11a4 4 0 1 0 0-8') },
  { id: 'events', label: 'Events', icon: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 9h16', children: [
    item('events.all', 'All events', '/events', 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 9h16', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.series', 'Event Series', '/event-series', 'M4 6h16 M4 12h10 M4 18h16 M17 9v6 M14 12h6', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.venues', 'Venues', '/venues', 'M4 20V6l8-3 8 3v14M8 20v-5h8v5M8 9h.01M12 9h.01M16 9h.01', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.speakers', 'Speakers', '/speakers', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.sponsors', 'Sponsors', '/sponsors', 'M4 5h16v14H4zM8 9h8M8 13h5', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.sponsorship-arrangements', 'Sponsorship arrangements', '/sponsorship-arrangements', 'M4 6h16M4 12h16M4 18h10', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.historical-recognition', 'Historical recognition', '/historical-sponsor-recognitions', 'M5 5h14v14H5zM8 9h8M8 13h5', { group: 'Operational', anyCapabilities: ['EVENTS_READ'] }),
    item('events.categories', 'Event categories', '/administration/event-categories', 'M4 5h16v14H4zM8 9h8M8 13h5', { group: 'Configuration', anyCapabilities: ['EVENTS_CATEGORY_MANAGE', 'EVENTS_TAXONOMY_MANAGE'] }),
    item('events.tags', 'Event tags', '/administration/event-tags', 'M4 5h16v14H4zM8 9h8M8 13h5', { group: 'Configuration', anyCapabilities: ['EVENTS_TAG_MANAGE', 'EVENTS_TAXONOMY_MANAGE'] }),
    item('events.facilities', 'Facilities catalogue', '/administration/catalogue/facilities', 'M4 5h16v14H4zM8 9h8M8 13h5', { group: 'Configuration', anyCapabilities: ['EVENTS_FACILITY_CATALOGUE_MANAGE'] }),
    item('events.layouts', 'Layout types', '/administration/catalogue/layout-types', 'M4 5h16v14H4zM8 9h8M8 13h5', { group: 'Configuration', anyCapabilities: ['EVENTS_LAYOUT_CATALOGUE_MANAGE'] }),
  ] },
  { id: 'marketing', label: 'Marketing', icon: 'M4 5h16v14H4zM8 9h8M8 13h5', children: [
    item('marketing.audience', 'Audience Preview', '/marketing/audience-preview', 'M4 5h16M4 12h16M4 19h16M8 5v14M16 5v14'),
    item('marketing.campaigns', 'Campaigns', '/marketing/campaigns', 'M4 5h16v14H4zM8 9h8M8 13h5'),
  ] },
  { id: 'administration', label: 'Administration', icon: 'm9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', children: [
    item('administration.overview', 'Administration overview', '/administration', 'm9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0-8', { exact: true, visibleKey: 'crmAdmin' }),
    item('administration.staff', 'Staff Management', '/staff-management', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0-8M17 11a4 4 0 0 0 4-4 4 4 0 0 0-4-4', { visibleKey: 'staffManagement' }),
    item('administration.moderation', 'Moderation', '/moderation', 'M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Zm0 5v4m0 3h.01', { visibleKey: 'moderation' }),
    item('administration.imports', 'Historical Imports', '/imports', 'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7', { visibleKey: 'crmAdmin' }),
  ] },
  { id: 'privacy', label: 'Privacy & governance', icon: 'M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Zm0 5v5m0 3h.01', children: [
    item('privacy.administration', 'Privacy Administration', '/privacy-administration', 'M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Zm0 5v5m0 3h.01', { visibleKey: 'privacy' }),
    item('privacy.legalHolds', 'Legal holds', '/legal-holds', 'M12 3 5 6v5c0 4.5 2.7 8 7 10 4.3-2 7-5.5 7-10V6Zm0 5v4m0 3h.01', { visibleKey: 'legalHolds' }),
  ] },
];
