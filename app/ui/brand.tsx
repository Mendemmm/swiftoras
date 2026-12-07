import Link from 'next/link';
import Image from 'next/image';
import logo from '../../assets/Logo.png';
import { brandName } from '../lib/brand';

export function Brand() {
  return <Link className="site-brand" href="/" aria-label={`${brandName} home`}><Image src={logo} alt="" sizes="(max-width: 480px) 115px, 160px" /></Link>;
}
