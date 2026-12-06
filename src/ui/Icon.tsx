// Ícones em pixel art desenhados como grades de caracteres (sem imagens nem dependências).
// Cada letra é uma cor do tema; '.' é transparente. Pixels vizinhos da mesma cor viram um único <rect>.
import { memo } from 'react';

const PALETTE: Record<string, string> = {
  k: 'var(--px-outline)',
  w: 'var(--px-light)',
  a: 'var(--accent)',
  g: 'var(--ok)',
  r: 'var(--danger)',
  o: 'var(--wood)',
  b: 'var(--sky)',
  m: 'var(--px-mid)',
};

const ICONS: Record<string, string[]> = {
  castle: ['k.k.k.k.k', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwkkkwwk', 'kwwkakwwk', 'kwwkakwwk', 'kkkkkkkkk'],
  sun: ['....a....', '.a..a..a.', '..aaaaa..', '..aaaaa..', 'aaaaaaaaa', '..aaaaa..', '..aaaaa..', '.a..a..a.', '....a....'],
  scroll: ['.kkkkkkk.', 'kwwwwwwwk', '.kwmmmwk.', '.kwwwwwk.', '.kwmmmwk.', '.kwwwwwk.', '.kwmmwwk.', 'kwwwwwwwk', '.kkkkkkk.'],
  flag: ['kaaaaa...', 'kaaaaaaa.', 'kaaaaaaa.', 'kaaaaa...', 'k........', 'k........', 'k........', 'k........', 'kk.......'],
  map: ['kkkkkkkkk', 'kwwgwwbbk', 'kwgggwbbk', 'kwwgwwwbk', 'kwwwwrwwk', 'kbwwwwrwk', 'kbbwwwwrk', 'kkkkkkkkk'],
  hero: ['..kkkkk..', '.kwwwwwk.', '.kwkwkwk.', '.kwwwwwk.', '..kwwwk..', '.kaaaaak.', 'kaaaaaaak', 'kaaaaaaak'],
  chart: ['k........', 'k......a.', 'k....a.a.', 'k..a.a.a.', 'k..a.a.a.', 'k..a.a.a.', 'kkkkkkkkk'],
  gear: ['...k.k...', '..kwkwk..', '.kwwwwwk.', 'kwwkkkwwk', '.wwk.kww.', 'kwwkkkwwk', '.kwwwwwk.', '..kwkwk..', '...k.k...'],
  star: ['....a....', '....a....', '...aaa...', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '..aa.aa..', '.aa...aa.'],
  check: ['........g', '.......gg', 'g.....gg.', 'gg...gg..', '.gg.gg...', '..ggg....', '...g.....'],
  lock: ['..kkkkk..', '.k.....k.', '.k.....k.', 'kkkkkkkkk', 'kmmmmmmmk', 'kmmmkmmmk', 'kmmmkmmmk', 'kmmmmmmmk', 'kkkkkkkkk'],
  chest: ['.kkkkkkk.', 'koooooook', 'kkkkkkkkk', 'kooakaook', 'koooooook', 'kkkkkkkkk'],
  flame: ['....r....', '...rr....', '...rro...', '..rroor..', '.rrooaor.', '.roaaaor.', '.roaawor.', '..roaar..'],
  trophy: ['kaaaaaaak', 'kaaaaaaak', '.kaaaaak.', '..kaaak..', '...kak...', '....a....', '...kak...', '..kaaak..'],
  medal: ['.b.....b.', '..b...b..', '...b.b...', '...kak...', '..kaaak..', '.kaaaaak.', '.kaawaak.', '..kaaak..', '...kkk...'],
  boot: ['...kkk...', '...kmk...', '...kmk...', '...kmk...', '...kmmkk.', '..kmmmmk.', '.kkkkkkk.'],
  globe: ['..kkkkk..', '.kbgbbbk.', 'kbggbbbbk', 'kbbgggbbk', 'kbbbggbbk', 'kbbbbgbbk', '.kbbbgbk.', '..kkkkk..'],
  compass: ['..kkkkk..', '.kwwawwk.', 'kwwwawwwk', 'kwwaaawwk', 'kwwwrwwwk', 'kwwwrwwwk', '.kwwwwwk.', '..kkkkk..'],
  hourglass: ['kkkkkkk', '.kaaak.', '..kak..', '...k...', '..kwk..', '.kwwwk.', 'kkkkkkk'],
  chip: ['.k.k.k.', 'kkkkkkk', '.kgggk.', 'kkgggkk', '.kgggk.', 'kkkkkkk', '.k.k.k.'],
  spark: ['....a....', '...aaa...', '..aawaa..', 'aaawwwaaa', '..aawaa..', '...aaa...', '....a....'],
  quill: ['.......wk', '......wwk', '.....wwk.', '....wwk..', '...wwk...', '..wwk....', '..kk.....', '.k.......', 'k........'],
  heart: ['.rr...rr.', 'rrrr.rrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'],
  book: ['kkkkkkkkk', 'kbbbkwwwk', 'kbbbkwmwk', 'kbbbkwwwk', 'kbbbkwmwk', 'kbbbkwwwk', 'kkkkkkkkk'],
  plus: ['...g...', '...g...', 'ggggggg', '...g...', '...g...'],
  pause: ['kk.kk', 'kk.kk', 'kk.kk', 'kk.kk', 'kk.kk'],
  moon: ['..www..', '.ww....', 'ww.....', 'ww.....', 'ww.....', '.ww....', '..www..'],
  arrowL: ['...k', '..kk', '.kkk', 'kkkk', '.kkk', '..kk', '...k'],
  arrowR: ['k...', 'kk..', 'kkk.', 'kkkk', 'kkk.', 'kk..', 'k...'],
};

export type IconName = keyof typeof ICONS;

export const TRACK_ICON: Record<string, IconName> = {
  ia: 'spark',
  esp32: 'chip',
  tailandes: 'globe',
  ingles: 'globe',
  site: 'quill',
  p3: 'heart',
  livro: 'book',
  guitarra: 'heart',
  pos: 'scroll',
  revisao: 'hourglass',
  buffer: 'hourglass',
  carnaval: 'star',
  livre: 'moon',
  prova: 'book',
  nota: 'scroll',
  outros: 'scroll',
};

function runs(rows: string[]) {
  const rects: { x: number; y: number; w: number; c: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x]!;
      if (c === '.') {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === c) w++;
      rects.push({ x, y, w, c });
      x += w;
    }
  });
  return rects;
}

const CACHE = new Map<string, ReturnType<typeof runs>>();

export const Icon = memo(function Icon({ name, size = 18, title }: { name: IconName | string; size?: number; title?: string }) {
  const rows = ICONS[name] ?? ICONS.scroll!;
  let rects = CACHE.get(name);
  if (!rects) {
    rects = runs(rows);
    CACHE.set(name, rects);
  }
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const scale = size / Math.max(w, h);
  return (
    <svg
      className="px-icon"
      width={Math.round(w * scale)}
      height={Math.round(h * scale)}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={PALETTE[r.c] ?? 'currentColor'} />
      ))}
    </svg>
  );
});
