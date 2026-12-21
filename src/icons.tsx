import type { SVGProps } from 'react'

// Luma's folded horizon. Paths share a 24-unit grid and diagonal cut terminals.
type Props = SVGProps<SVGSVGElement> & { size?: number }
export function Mark({ size = 28, ...props }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden
      {...props}
    >
      <path d="M1 24 13 3H19L7 24Z M11 24 21 7 24 12 17 24Z M21 24 26 16 31 24Z" />
      <path opacity=".62" d="M1 27H31L27 30H5Z" />
    </svg>
  )
}
function glyph(path: string) {
  return function Icon({ size = 22, ...props }: Props) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.65}
        strokeLinejoin="round"
        strokeLinecap="square"
        aria-hidden
        {...props}
      >
        <path d={path} />
      </svg>
    )
  }
}
export const Menu = glyph('M3 5H21M3 12H16M3 19H11M18 19L21 16')
export const Sun = glyph(
  'M2 17H22M6 21H18M5 14A7 7 0 0 1 19 14M12 2V4M4 5L6 7M20 5L18 7M9 14L12 10 15 14',
)
export const CalendarDays = glyph(
  'M3 5H21V17L17 21H3Z M7 3V7M17 3V7M3 10H21M7 14H9M12 14H14M7 17H9M17 21V17H21',
)
export const VoiceMark = glyph(
  'M2 10V14M6 6V18M10 10V21M14 3V16M18 7V13M22 10V14',
)
export const ChartNoAxesColumn = glyph(
  'M3 21H21M4 17V14L9 9V17M13 17V10L20 3V17',
)
export const BookOpen = glyph(
  'M2 5L12 8 22 5V18L12 21 2 18ZM12 8V21M6 2L12 4 18 2M16 11L19 10',
)
export const Settings = glyph(
  'M2 7H8L11 4 14 7H22M2 17H12L15 14 18 17H22M8 7L11 10 14 7M12 17L15 20 18 17',
)
export const SlidersHorizontal = glyph(
  'M4 3V13M4 17V21M2 15H6M12 3V6M10 8H14M12 10V21M20 3V11M18 13H22M20 15V21',
)
export const ListFilter = glyph('M2 5H22M6 11H18M10 17H14L10 21')
export const Search = glyph(
  'M16 16L22 22M18 10A8 8 0 1 1 2 10 8 8 0 1 1 18 10M6 10L10 6',
)
export const Plus = glyph('M12 3V21M3 12H21')
export const Check = glyph('M3 12L9 18 21 5')
export const Play = glyph('M6 3L20 12 6 21Z')
export const ArrowRight = glyph('M2 12H21L14 5M21 12L14 19')
export const ArrowUp = glyph('M12 22V3L4 11M12 3L20 11')
export const ArrowDown = glyph('M12 2V21L4 13M12 21L20 13')
export const ChevronRight = glyph('M9 5L16 12 9 19')
export const ChevronLeft = glyph('M15 5L8 12 15 19')
export const X = glyph('M5 5L19 19M5 19L19 5')
export const Moon = glyph('M21 15A9.5 9.5 0 1 1 9 3Q6 18 21 15ZM16 3V9M13 6H19')
export const Trash2 = glyph('M3 6H21M5 6L7 21H17L19 6M9 6V3H15V6M12 10V17')
export const Leaf = glyph(
  'M20 3C20 21 8 20 5 17 1 7 12 6 20 3ZM3 21L14 10M9 15H14',
)
export const BriefcaseBusiness = glyph(
  'M2 6H22V20H2ZM8 6V3H16V6M2 10L12 14 22 10M12 12V16',
)
export const Heart = glyph(
  'M12 21L3 12C-1 5 7 1 12 7 17 1 25 5 21 12ZM7 12H10L12 10 14 14 16 12',
)
export const Wind = glyph(
  'M2 8H14C20 8 17 1 13 4M2 12H20L22 10M4 16H12C17 16 15 23 11 20',
)
export const Clock3 = glyph('M21 12A9 9 0 1 1 12 3M12 7V12L16 15M17 3L21 7')
export const Mic = glyph(
  'M9 6Q9 2 12 2T15 6V11Q15 15 12 15T9 11ZM5 10A7 7 0 0 0 19 10M12 17V22M9 22H15',
)
export const MicOff = glyph(
  'M4 3L21 20M9 4Q15 0 15 6V10M5 10A7 7 0 0 0 16 16M12 17V22M9 22H15',
)
export const GitBranch = glyph('M5 3V21M5 16L17 8V4M14 4H20V8H14Z')
export const Shield = glyph(
  'M3 6L12 2 21 6V11L18 18 12 22 6 18 3 11ZM12 7V16L16 12',
)
export const ScanText = glyph(
  'M3 8V3H8M16 3H21V8M3 16V21H8M16 21H21V16M7 9H17M7 13H14M7 16H11',
)
export const Network = glyph(
  'M12 2L16 6 12 10 8 6ZM5 14L9 18 5 22 1 18ZM19 14L23 18 19 22 15 18ZM10 8L6 15M14 8L18 15M9 18H15',
)
