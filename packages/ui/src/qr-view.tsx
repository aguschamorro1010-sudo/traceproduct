import { buttonClass } from './button.js';

export function QrView({
  reference,
  svgUrl,
  pngUrl,
}: {
  reference: string;
  svgUrl: string;
  pngUrl: string;
}) {
  return (
    <figure className="flex flex-wrap items-center gap-6">
      {/* The code is a small vector file; there is nothing for an image optimiser to do. */}
      <img
        src={svgUrl}
        width={176}
        height={176}
        alt={`Código QR del pasaporte ${reference}`}
        className="rounded-control border border-line bg-surface"
      />
      <figcaption className="flex flex-col items-start gap-3">
        <span className="font-mono text-sm">{reference}</span>
        <a className={buttonClass('primary')} href={svgUrl} download={`${reference}.svg`}>
          Descargar SVG para imprenta
        </a>
        <a className={buttonClass('secondary')} href={pngUrl} download={`${reference}.png`}>
          Descargar PNG
        </a>
      </figcaption>
    </figure>
  );
}
