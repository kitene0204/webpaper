export type ThemeId = 'birthday' | 'farewell' | 'welcome' | 'graduation' | 'cheering';

export type LayoutId = 'sticky' | 'grid' | 'polaroid' | 'corkboard';

export type FontId = 'himelody' | 'gamja' | 'poorstory' | 'pretendard' | 'gaegu' | 'nanum' | 'jua' | 'gowun' | 'noto';

export interface Sticker {
  id: string;
  emoji: string;
  label: string;
}

export interface RollingTheme {
  id: ThemeId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  primaryColor: string;
  accentBg: string;
  bannerGradient: string;
  boardBg: string;
  boardPatternClass: string;
  defaultTitleTemplate: (studentName: string, isHonorific?: boolean) => string;
  stickers: Sticker[];
  suggestedPrompts: string[];
  suggestedHonorificPrompts?: string[];
  bannerIcon: string;
  titleTextColor?: string;
  badgeClass?: string;
  cardCounterClass?: string;
}

export interface Student {
  id: string;
  name: string;
  avatarSeed?: string;
  gradeClass?: string;
  messageCount: number;
  lastUpdated?: string;
  customTheme?: ThemeId;
  isHonorific?: boolean;
}

export interface Message {
  id: string;
  studentName: string;
  author: string;
  content: string;
  sticker: string;
  color: string; // e.g. 'yellow' | 'pink' | 'mint' | 'blue' | 'purple' | 'orange' | 'white'
  font: FontId;
  rotation?: number; // for realistic sticky notes: -4 to 4 degrees
  createdAt: string;
  isSecret?: boolean;
}

export interface RollingSettings {
  theme: ThemeId;
  layout: LayoutId;
  font: FontId;
  schoolClass: string;
  boardTitle: string;
  boardSubtitle?: string; // 하단 부제목/안내 문구 (자유롭게 수정 가능)
  showDate: boolean;
  showAuthorBadge: boolean;
  bgTexture: 'dots' | 'grid' | 'plain' | 'cork';
  customBannerMessage?: string;
  titleColor?: string; // Hex color for top title banner & theme sync
  targetStudentName?: string; // Recipient / hero student name (e.g. 주인공)
  honorificMode?: boolean; // 존댓말 / 경어체 모드 (선생님, 부모님, 어른께 보낼 때)
}

export interface StudentBoardConfig {
  targetStudentName?: string;
  theme: ThemeId;
  layout: LayoutId;
  font: FontId;
  schoolClass: string;
  boardTitle: string;
  boardSubtitle?: string;
  titleColor?: string;
  honorificMode?: boolean;
  showDate?: boolean;
  showAuthorBadge?: boolean;
  bgTexture?: RollingSettings['bgTexture'];
  updatedAt?: string;
}

export interface PlacedSticker {
  id: string;
  emoji: string;
  label?: string;
  x: number; // percentage from left (0 to 100)
  y: number; // percentage from top (0 to 100)
  size: 'sm' | 'md' | 'lg' | 'xl'; // sm: 32px, md: 48px, lg: 64px, xl: 84px
  rotation: number; // degrees, e.g. -25 to 25
  zIndex: number;
  isBadge?: boolean;
  badgeBg?: string;
  badgeTextColor?: string;
}
