export type Garment = 'tshirt' | 'shirt' | 'sweater' | 'trousers' | 'scarf' | 'bag';

const shapes: Record<Garment, string> = {
  tshirt:
    'M430 330 Q600 430 770 330 L960 420 L890 600 L800 565 L800 960 L400 960 L400 565 L310 600 L240 420 Z',
  shirt:
    'M450 320 L600 400 L750 320 L910 390 L980 860 L880 880 L810 590 L810 970 L390 970 L390 590 L320 880 L220 860 L290 390 Z',
  sweater:
    'M440 330 Q600 400 760 330 L920 400 L1000 880 L880 910 L800 610 L800 940 L400 940 L400 610 L320 910 L200 880 L280 400 Z',
  trousers: 'M420 260 L780 260 L840 1000 L660 1000 L600 500 L540 1000 L360 1000 Z',
  scarf: 'M480 260 L640 260 L700 960 L540 960 Z M660 300 L790 340 L820 900 L700 880 Z',
  bag: 'M340 500 L860 500 L900 980 L300 980 Z M440 500 Q440 280 600 280 Q760 280 760 500 L710 500 Q710 330 600 330 Q490 330 490 500 Z',
};

/** A flat illustration, so the demo does not depend on third-party photographs. */
export function garmentSvg(garment: Garment, color: string): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200">
      <defs><pattern id="weave" width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M0 7H14M7 0V14" stroke="#182C3A" stroke-opacity=".08" stroke-width="2"/></pattern></defs>
      <rect width="1200" height="1200" fill="#E7EDEA"/>
      <ellipse cx="600" cy="1020" rx="330" ry="26" fill="#182C3A" opacity=".12"/>
      <g stroke="#182C3A" stroke-opacity=".35" stroke-width="6" stroke-linejoin="round">
        <path d="${shapes[garment]}" fill="${color}"/><path d="${shapes[garment]}" fill="url(#weave)"/></g>
    </svg>`,
  );
}
