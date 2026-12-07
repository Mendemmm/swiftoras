import Link from 'next/link';
import { Icon } from './icons';

export function AccountNav({ staff, current }: { staff: boolean; current: 'home' | 'shipments' | 'account' | 'notifications' }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation" data-staff={staff || undefined} data-customer={!staff || undefined}>
      {staff ? <>
        <Link href="/shipments" prefetch={false} aria-label="Shipments" aria-current={current === 'shipments' ? 'page' : undefined}><Icon name="truck" /></Link>
        <Link href="/shipments/new" prefetch={false} className="add-shipment" aria-label="Create shipment"><Icon name="plus" /></Link>
        <Link href="/account" prefetch={false} aria-label="Account" aria-current={current === 'account' ? 'page' : undefined}><Icon name="account" /></Link>
      </> : <>
        <Link href="/shipments" prefetch={false} aria-label="Home" aria-current={current === 'home' ? 'page' : undefined}><Icon name="dashboard" /><span>Home</span></Link>
        <Link href="/shipments/orders" prefetch={false} aria-label="Shipment orders" aria-current={current === 'shipments' ? 'page' : undefined}><Icon name="truck" /><span>Shipment</span></Link>
        <Link href="/account" prefetch={false} aria-label="Account" aria-current={current === 'account' ? 'page' : undefined}><Icon name="account" /><span>Account</span></Link>
        <Link href="/shipments#notifications" prefetch={false} aria-label="Notifications" aria-current={current === 'notifications' ? 'page' : undefined}><Icon name="bell" /><span>Notification</span></Link>
      </>}
    </nav>
  );
}
