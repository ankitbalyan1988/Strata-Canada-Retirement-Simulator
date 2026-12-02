export type PdfThemeId =
  | 'strata_green'
  | 'wealthsimple_gold'
  | 'minimalist_slate'
  | 'high_contrast'
  | 'royal_navy'
  | 'maple_crimson';

export type RgbTuple = [number, number, number];

export interface PdfThemePalette {
  /** Top banner & running header background */
  bannerBg: RgbTuple;
  /** Accent stripe beneath header, narrative callout bar, bullet dots, primary chart curve */
  bannerAccent: RgbTuple;
  /** Primary brand title text on banner */
  bannerTitle: RgbTuple;
  /** Separator pipe on running header */
  bannerDivider: RgbTuple;
  /** Subtitle / page title text on banner */
  bannerSubtitle: RgbTuple;
  /** Uppercase right-aligned tag on banner */
  bannerMeta: RgbTuple;
  /** Cover "CANADA" badge background & text */
  badgeBg: RgbTuple;
  badgeText: RgbTuple;
  /** Soft background tint for chart & highlight accents */
  accentTint: RgbTuple;

  /** Core structural ink & table colors */
  darkSlate: RgbTuple;
  slate800: RgbTuple;
  slate700: RgbTuple;
  slate600: RgbTuple;
  slate500: RgbTuple;
  slate400: RgbTuple;
  slate300: RgbTuple;
  slate200: RgbTuple;
  slate100: RgbTuple;
  slate50: RgbTuple;

  /** Semantic financial data series colors */
  mapleRed: RgbTuple;
  emerald: RgbTuple;
  indigo: RgbTuple;
  amber: RgbTuple;
  white: RgbTuple;
}

export interface PdfThemeDefinition {
  id: PdfThemeId;
  name: string;
  tagline: string;
  /** Visual preview tokens for UI swatch rendering (Tailwind classes — no inline styles) */
  previewBannerClass: string;
  previewAccentClass: string;
  previewSurfaceClass: string;
  previewDotClass: string;
  previewIsLightHeader?: boolean;
  palette: PdfThemePalette;
}

export const DEFAULT_PDF_THEME_ID: PdfThemeId = 'strata_green';
export const PDF_THEME_STORAGE_KEY = 'strata_pdf_theme_id';

export const PDF_THEMES: PdfThemeDefinition[] = [
  {
    id: 'strata_green',
    name: 'Strata Green',
    tagline: 'Signature deep evergreen & emerald Canadian advisory branding',
    previewBannerClass: 'bg-[#0D2F26]',
    previewAccentClass: 'bg-[#10B981]',
    previewSurfaceClass: 'bg-[#F4FAF7]',
    previewDotClass: 'bg-emerald-600',
    palette: {
      bannerBg: [13, 47, 38],         // #0D2F26 Deep Forest Evergreen
      bannerAccent: [16, 185, 129],   // #10B981 Emerald
      bannerTitle: [255, 255, 255],
      bannerDivider: [74, 133, 114],
      bannerSubtitle: [209, 250, 229],
      bannerMeta: [167, 243, 208],
      badgeBg: [217, 119, 6],         // Warm Gold Canada pill
      badgeText: [255, 255, 255],
      accentTint: [236, 253, 245],
      darkSlate: [13, 47, 38],
      slate800: [20, 66, 54],
      slate700: [43, 74, 65],
      slate600: [67, 94, 86],
      slate500: [95, 122, 114],
      slate400: [142, 168, 159],
      slate300: [195, 214, 207],
      slate200: [218, 232, 226],
      slate100: [238, 246, 242],
      slate50: [244, 250, 247],
      mapleRed: [200, 30, 60],
      emerald: [5, 150, 105],
      indigo: [15, 118, 110],
      amber: [180, 83, 9],
      white: [255, 255, 255]
    }
  },
  {
    id: 'wealthsimple_gold',
    name: 'Wealthsimple Gold',
    tagline: 'Warm espresso charcoal & brushed gold private-client aesthetic',
    previewBannerClass: 'bg-[#23211E]',
    previewAccentClass: 'bg-[#C8922A]',
    previewSurfaceClass: 'bg-[#FAF8F4]',
    previewDotClass: 'bg-amber-600',
    palette: {
      bannerBg: [35, 33, 30],         // #23211E Warm Espresso
      bannerAccent: [200, 146, 42],   // #C8922A Brushed Gold
      bannerTitle: [255, 255, 255],
      bannerDivider: [130, 120, 105],
      bannerSubtitle: [236, 229, 216],
      bannerMeta: [224, 190, 120],
      badgeBg: [200, 146, 42],
      badgeText: [35, 33, 30],
      accentTint: [253, 248, 238],
      darkSlate: [35, 33, 30],
      slate800: [56, 52, 46],
      slate700: [78, 73, 66],
      slate600: [107, 100, 91],
      slate500: [134, 126, 115],
      slate400: [168, 160, 148],
      slate300: [212, 205, 194],
      slate200: [232, 226, 216],
      slate100: [244, 240, 233],
      slate50: [250, 248, 244],
      mapleRed: [185, 56, 44],
      emerald: [45, 122, 92],
      indigo: [154, 107, 26],
      amber: [180, 116, 22],
      white: [255, 255, 255]
    }
  },
  {
    id: 'minimalist_slate',
    name: 'Minimalist Slate',
    tagline: 'Light architectural header & ink-saving print-ready neutrality',
    previewBannerClass: 'bg-[#F1F5F9]',
    previewAccentClass: 'bg-[#334155]',
    previewSurfaceClass: 'bg-white',
    previewDotClass: 'bg-slate-500',
    previewIsLightHeader: true,
    palette: {
      bannerBg: [241, 245, 249],      // #F1F5F9 Light Architectural Slate
      bannerAccent: [51, 65, 85],     // #334155 Slate 700
      bannerTitle: [15, 23, 42],      // Dark crisp ink on light banner
      bannerDivider: [148, 163, 184],
      bannerSubtitle: [71, 85, 105],
      bannerMeta: [100, 116, 139],
      badgeBg: [30, 41, 59],
      badgeText: [255, 255, 255],
      accentTint: [248, 250, 252],
      darkSlate: [30, 41, 59],
      slate800: [51, 65, 85],
      slate700: [71, 85, 105],
      slate600: [100, 116, 139],
      slate500: [120, 134, 154],
      slate400: [148, 163, 184],
      slate300: [203, 213, 225],
      slate200: [226, 232, 240],
      slate100: [241, 245, 249],
      slate50: [250, 251, 252],
      mapleRed: [190, 42, 62],
      emerald: [21, 128, 97],
      indigo: [51, 65, 85],
      amber: [161, 98, 7],
      white: [255, 255, 255]
    }
  },
  {
    id: 'high_contrast',
    name: 'High Contrast',
    tagline: 'Pure obsidian ink & crisp cobalt optimized for accessibility & print',
    previewBannerClass: 'bg-black',
    previewAccentClass: 'bg-[#0052CC]',
    previewSurfaceClass: 'bg-white',
    previewDotClass: 'bg-blue-700',
    palette: {
      bannerBg: [0, 0, 0],            // #000000 Pure Obsidian
      bannerAccent: [0, 82, 204],     // #0052CC High-Contrast Cobalt
      bannerTitle: [255, 255, 255],
      bannerDivider: [180, 180, 180],
      bannerSubtitle: [240, 240, 240],
      bannerMeta: [220, 220, 220],
      badgeBg: [0, 82, 204],
      badgeText: [255, 255, 255],
      accentTint: [239, 246, 255],
      darkSlate: [0, 0, 0],
      slate800: [17, 24, 39],
      slate700: [17, 24, 39],
      slate600: [31, 41, 55],
      slate500: [55, 65, 81],
      slate400: [107, 114, 128],
      slate300: [156, 163, 175],
      slate200: [175, 182, 192],
      slate100: [243, 244, 246],
      slate50: [255, 255, 255],
      mapleRed: [185, 28, 28],        // #B91C1C High-Contrast Red
      emerald: [4, 120, 87],          // #047857 High-Contrast Green
      indigo: [0, 82, 204],           // #0052CC High-Contrast Cobalt
      amber: [146, 64, 14],           // #92400E High-Contrast Amber
      white: [255, 255, 255]
    }
  },
  {
    id: 'royal_navy',
    name: 'Royal Navy',
    tagline: 'Bay Street private-wealth deep navy & burnished champagne gold',
    previewBannerClass: 'bg-[#0F2544]',
    previewAccentClass: 'bg-[#C59B27]',
    previewSurfaceClass: 'bg-[#F5F8FC]',
    previewDotClass: 'bg-blue-900',
    palette: {
      bannerBg: [15, 37, 68],         // #0F2544 Institutional Navy
      bannerAccent: [197, 155, 39],   // #C59B27 Champagne Gold
      bannerTitle: [255, 255, 255],
      bannerDivider: [96, 125, 168],
      bannerSubtitle: [219, 234, 254],
      bannerMeta: [234, 212, 146],
      badgeBg: [197, 155, 39],
      badgeText: [15, 37, 68],
      accentTint: [239, 246, 255],
      darkSlate: [15, 37, 68],
      slate800: [30, 58, 95],
      slate700: [44, 67, 102],
      slate600: [71, 91, 122],
      slate500: [100, 118, 146],
      slate400: [148, 163, 188],
      slate300: [199, 210, 228],
      slate200: [219, 228, 240],
      slate100: [238, 243, 250],
      slate50: [245, 248, 252],
      mapleRed: [190, 24, 58],
      emerald: [15, 138, 102],
      indigo: [29, 78, 216],
      amber: [180, 125, 18],
      white: [255, 255, 255]
    }
  },
  {
    id: 'maple_crimson',
    name: 'Maple Crimson',
    tagline: 'Classic midnight slate header with Canadian crimson highlights',
    previewBannerClass: 'bg-[#0F172A]',
    previewAccentClass: 'bg-[#E11D48]',
    previewSurfaceClass: 'bg-[#F8FAFC]',
    previewDotClass: 'bg-rose-600',
    palette: {
      bannerBg: [15, 23, 42],         // #0F172A Midnight Slate
      bannerAccent: [225, 29, 72],    // #E11D48 Maple Red
      bannerTitle: [255, 255, 255],
      bannerDivider: [100, 116, 139],
      bannerSubtitle: [226, 232, 240],
      bannerMeta: [148, 163, 184],
      badgeBg: [16, 185, 129],
      badgeText: [255, 255, 255],
      accentTint: [254, 242, 242],
      darkSlate: [15, 23, 42],
      slate800: [30, 41, 59],
      slate700: [51, 65, 85],
      slate600: [71, 85, 105],
      slate500: [100, 116, 139],
      slate400: [148, 163, 184],
      slate300: [203, 213, 225],
      slate200: [226, 232, 240],
      slate100: [241, 245, 249],
      slate50: [248, 250, 252],
      mapleRed: [225, 29, 72],
      emerald: [16, 185, 129],
      indigo: [79, 70, 229],
      amber: [217, 119, 6],
      white: [255, 255, 255]
    }
  }
];

export function isValidPdfThemeId(value: unknown): value is PdfThemeId {
  return typeof value === 'string' && PDF_THEMES.some((t) => t.id === value);
}

export function getPdfTheme(themeId?: PdfThemeId): PdfThemeDefinition {
  const found = PDF_THEMES.find((t) => t.id === themeId);
  return found ?? PDF_THEMES[0];
}

export function getStoredPdfThemeId(): PdfThemeId {
  if (typeof window === 'undefined') return DEFAULT_PDF_THEME_ID;
  try {
    const saved = window.localStorage.getItem(PDF_THEME_STORAGE_KEY);
    if (isValidPdfThemeId(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_PDF_THEME_ID;
}

export function storePdfThemeId(themeId: PdfThemeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PDF_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage write errors
  }
}
