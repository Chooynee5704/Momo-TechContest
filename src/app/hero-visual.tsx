import { LoginMosaic } from "./login-mosaic";

export function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <svg width="0" height="0" className="hero-glass-filters" focusable="false">
        <defs>
          <filter id="hero-ribbon-cutout" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -10 -10 -10 0 29.4" result="cutout" />
            <feMorphology in="cutout" operator="dilate" radius="4" result="expanded" />
            <feMorphology in="expanded" operator="erode" radius="4" result="silhouette" />
            <feComposite in="SourceGraphic" in2="silhouette" operator="in" />
          </filter>
          <filter id="hero-glass-refraction" x="-15%" y="-25%" width="130%" height="150%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".008 .018" numOctaves="1" seed="7" result="refraction" />
            <feDisplacementMap in="SourceGraphic" in2="refraction" scale="36" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
      </svg>
      <div className="hero-bricks"><LoginMosaic variant="hero" /></div>
      <div className="hero-glass-refraction">
        <div className="hero-bricks hero-bricks--refracted"><LoginMosaic variant="hero" /></div>
      </div>
    </div>
  );
}
