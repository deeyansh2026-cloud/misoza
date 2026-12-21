import misozaLogoLight from '../assets/images/misoza-logo.png';
import misozaLogoDark from '../assets/images/misoza-logo-dark.png';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'h-9 w-auto object-contain' }: BrandLogoProps) {
  return (
    <>
      <img
        src={misozaLogoLight}
        alt="MISOZA — Shop Happy. Live Better."
        width={934}
        height={304}
        className={`${className} theme-only-light`}
      />
      <img
        src={misozaLogoDark}
        alt="MISOZA — Shop Happy. Live Better."
        width={934}
        height={304}
        className={`${className} theme-only-dark`}
      />
    </>
  );
}
