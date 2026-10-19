export function Icon({ name }: { name: 'grid' | 'settings' | 'panel' | 'copy' | 'link' }) {
  const paths = {
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    settings: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
    panel: 'M3 4h18v16H3z M15 4v16 M7 9l3 3-3 3',
    copy: 'M8 8h12v13H8z M16 8V3H3v13h5',
    link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
