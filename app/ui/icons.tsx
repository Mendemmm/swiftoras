export type IconName = 'parcel' | 'plane' | 'chevron' | 'arrow' | 'search' | 'truck' | 'plus' | 'account' | 'route' | 'dashboard' | 'bell' | 'logout';

export function IconDefinitions() {
  return (
    <svg className="symbols" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <symbol id="icon-account" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" /><path d="M4 21v-1a8 6 0 0 1 16 0v1" /></symbol>
      <symbol id="icon-parcel" viewBox="0 0 24 24"><path d="m12 2.7 9 4.7v9.2l-9 4.7-9-4.7V7.4z" fill="currentColor" stroke="none"/><path d="m3.4 7.6 8.6 4.6 8.6-4.6M12 12.2v9" stroke="var(--parcel-seam, var(--background))" strokeWidth="1.25"/></symbol>
      <symbol id="icon-plane" viewBox="0 0 24 24"><path d="m2.7 11.1 7.7-2.3V4.7a1.6 1.6 0 1 1 3.2 0v4.1l7.7 2.3v2l-7.7 1.3v3.9l2.2 1.1v1.1H8.2v-1.1l2.2-1.1v-3.9l-7.7-1.3z" fill="currentColor" stroke="none"/></symbol>
      <symbol id="icon-chevron" viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></symbol>
      <symbol id="icon-arrow" viewBox="0 0 24 24"><path d="M5 12h13m-5-5 5 5-5 5"/></symbol>
      <symbol id="icon-search" viewBox="0 0 24 24"><circle cx="10.7" cy="10.7" r="8"/><path d="m16.5 16.5 5 5"/></symbol>
      <symbol id="icon-truck" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M5 4h11v12h-4a3.3 3.3 0 0 0-5.9 0H3v-3h4v-1.6H2V10h6V8.4H3V7h5V5.5H5Zm12 4h3.2l3 4v4h-1.5a3.2 3.2 0 0 0-4.7-.4Zm1.5 1.6V12h3l-1.9-2.4Z"/><circle cx="9" cy="18" r="2" fill="currentColor" stroke="none"/><circle cx="19.1" cy="18" r="2" fill="currentColor" stroke="none"/></symbol>
      <symbol id="icon-plus" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></symbol>
      <symbol id="icon-route" viewBox="0 0 24 24"><path d="M4 4a2.5 2.5 0 0 1 5 0c0 1.7-2.5 4-2.5 4S4 5.7 4 4Zm11 12a2.5 2.5 0 0 1 5 0c0 1.7-2.5 4-2.5 4S15 17.7 15 16ZM11 5h2.5a2.5 2.5 0 0 1 0 5H10a3.5 3.5 0 0 0 0 7h2"/></symbol>
      <symbol id="icon-dashboard" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></symbol>
      <symbol id="icon-bell" viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></symbol>
      <symbol id="icon-logout" viewBox="0 0 24 24"><path d="M10 5H5v14h5M14 8l4 4-4 4M9 12h9"/></symbol>
    </svg>
  );
}

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" aria-hidden="true"><use href={`#icon-${name}`} /></svg>;
}
