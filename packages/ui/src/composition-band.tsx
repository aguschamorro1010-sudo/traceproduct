import { cx } from './class-names.js';

export interface BandShare {
  name: string;
  percentage: number;
  component: string;
}

/** Each thread has a colour and a weave, so shares stay distinct without seeing colour. */
const threads = [
  { color: '#126B63', weave: 'M0 4H8' },
  { color: '#BCE784', weave: 'M0 8 8 0' },
  { color: '#182C3A', weave: 'M4 0V8' },
  { color: '#8FB9B4', weave: 'M0 0 8 8' },
  { color: '#925900', weave: 'M0 4H8M4 0V8' },
  { color: '#DCE5E1', weave: 'M0 2H8M0 6H8' },
] as const;

function Swatch({ index, className }: { index: number; className?: string }) {
  const { color, weave } = threads[index % threads.length]!;
  const stroke =
    color === '#BCE784' || color === '#DCE5E1' || color === '#8FB9B4' ? '182C3A' : 'FFFFFF';
  const image = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Cpath d='${weave}' stroke='%23${stroke}' stroke-opacity='.35'/%3E%3C/svg%3E")`;
  return (
    <span
      aria-hidden="true"
      className={cx('block', className)}
      style={{ backgroundColor: color, backgroundImage: image }}
    />
  );
}

/** Fibre composition drawn as a woven band, in true proportion. */
export function CompositionBand({
  shares,
  large = false,
  formatPercentage = (value) => `${value.toLocaleString('es', { maximumFractionDigits: 3 })} %`,
}: {
  shares: readonly BandShare[];
  large?: boolean;
  formatPercentage?: (value: number) => string;
}) {
  const components = [...new Set(shares.map((share) => share.component))];
  return (
    <div className="flex flex-col gap-6">
      {components.map((component) => {
        const parts = shares.filter((share) => share.component === component);
        const total = Math.max(
          100,
          parts.reduce((sum, share) => sum + share.percentage, 0),
        );
        return (
          <div key={component}>
            {components.length > 1 && <h3 className="mb-2 text-sm">{component}</h3>}
            <div
              aria-hidden="true"
              className={cx('flex gap-0.5 overflow-hidden bg-line', large ? 'h-12' : 'h-6')}
            >
              {parts.map((share, index) => (
                <div key={index} style={{ width: `${(share.percentage / total) * 100}%` }}>
                  <Swatch index={index} className="h-full" />
                </div>
              ))}
            </div>
            <ul className={cx('mt-3 flex flex-col gap-2', large ? 'text-lg' : 'text-sm')}>
              {parts.map((share, index) => (
                <li key={index} className="flex items-center gap-3">
                  <Swatch
                    index={index}
                    className="size-4 shrink-0 rounded-full border border-ink/30"
                  />
                  <span className="min-w-0 flex-1">{share.name}</span>
                  <span className="font-semibold tabular-nums">
                    {formatPercentage(share.percentage)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
