import type { SVGProps } from 'react';

const paths = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  product: 'M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',
  passport: 'M6 3h12v18H6zM9 7h6M9 17h6M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  material: 'M4 8c4-4 4 4 8 0s4 4 8 0M4 13c4-4 4 4 8 0s4 4 8 0M4 18c4-4 4 4 8 0s4 4 8 0',
  document: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  import: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M4 20h16',
  export: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 20h16',
  integration: 'M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0zM12 16v5',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  history: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  check: 'M5 12.5 10 17l9-10',
  checkCircle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l3 3 5-6',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2',
  warning: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.2v.3',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.7v.3',
  archive: 'M4 5h16v4H4zM6 9v11h12V9M10 13h4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 10v9',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  chevron: 'M9 6l6 6-6 6',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  offline: 'M4 4l16 16M5 12a10 10 0 0 1 4-2.5M12 9a10 10 0 0 1 7 3M8.5 15.5a5 5 0 0 1 7 0M12 19v.2',
  logout: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
} as const;

export type IconName = keyof typeof paths;

/** Decorative: the text beside it, or an aria-label on the control, carries the meaning. */
export function Icon({
  name,
  size = 20,
  ...props
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
      style={{ flexShrink: 0, ...props.style }}
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** A garment label whose threads connect. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M7 3h13l7 7v16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="#BCE784" />
      <path
        d="M9 21c4 0 3-9 7-9s2 9 7 9"
        fill="none"
        stroke="#0B4F49"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="9" cy="21" r="2.4" fill="#0B4F49" />
      <circle cx="16" cy="12" r="2.4" fill="#0B4F49" />
      <circle cx="23" cy="21" r="2.4" fill="#0B4F49" />
    </svg>
  );
}
