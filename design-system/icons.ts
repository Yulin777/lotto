/**
 * Curated lucide set (D3): only icons the product uses, re-exported so
 * primitives and screens share one icon surface. A new icon is a deliberate
 * addition here in the PR that needs it. Render through the DS Icon wrapper
 * (primitives/Icon.tsx, DS-2 #210) for size tokens, theme-color defaults
 * and RTL flipping; import the glyphs themselves only from here.
 * At extraction (#93) lucide-react-native becomes a peer dependency.
 */
export {
  BarChart3,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Crown,
  Dices,
  Info,
  Lock,
  LogOut,
  Minus,
  Monitor,
  Moon,
  Pin,
  Plus,
  Sparkles,
  Star,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react-native';
export type { LucideIcon, LucideProps } from 'lucide-react-native';
