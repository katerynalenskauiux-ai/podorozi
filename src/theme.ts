// Дизайн-токени з Figma-файлу poDorozi (кадри 01–10)
export const colors = {
  bg: '#17181B',
  surface: '#1B1C1F',
  text: '#F2F2F0',
  textSoft: '#D6D7D9',
  muted: '#A3A5AA',
  icon: '#C9CACD',
  yellow: '#E6C04F',
  yellowSoft: 'rgba(230,192,79,0.16)',
  onYellow: '#1B1A14',
  red: '#FF5D52',
  redSoft: 'rgba(255,93,82,0.18)',
  blue: '#5B8CFF',
  glass07: 'rgba(255,255,255,0.07)',
  glass09: 'rgba(255,255,255,0.09)',
  glass10: 'rgba(255,255,255,0.10)',
  glass12: 'rgba(255,255,255,0.12)',
  glass16: 'rgba(255,255,255,0.16)',
  stroke: 'rgba(255,255,255,0.14)',
  rimTop: 'rgba(255,255,255,0.30)',
  divider: 'rgba(255,255,255,0.08)',
  scrim: 'rgba(0,0,0,0.45)',
  overlay: 'rgba(20,21,24,0.70)',
} as const;

export const fonts = {
  regular: 'KT-Regular',
  medium: 'KT-Medium',
  bold: 'KT-Bold',
} as const;

export const radius = {
  sheet: 46,
  card: 30,
  field: 30,
  button: 27,
  chip: 18,
  avatar: 18,
} as const;

// Відступ плаваючих панелей від країв екрана
export const inset = 10;

export const avatarColors = ['#5C6A7A', '#7A6A5C', '#5C7A6A', '#6A5C7A', '#7A5C62', '#5C727A'];

export function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return avatarColors[Math.abs(h) % avatarColors.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
