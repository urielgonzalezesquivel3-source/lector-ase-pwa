import type {
  CardSessionResult,
  HighlightItem,
  MdBlock,
  ParsedReading,
  SpacedCard,
} from '../types/ase';

/**
 * Exact behavioral port of Lector ASE's parser and RECUERDOS_ASE generator.
 * IMPORTANT: Do NOT alter mdBlocks splitting/stripping rules — saved highlights
 * in LECTOR_ASE_APP_DATA depend on exact block indices (b) and character offsets (s, e).
 */

export function cleanDoc(t: string): string {
  return String(t || '')
    .replace(/\r/g, '')
    .replace(
      /\$\$([^$]+)\$\$|\$([^$\n]*(?:\\|=|→)[^$\n]*)\$/g,
      (_m, a, b) =>
        String(a || b)
          .replace(/\\text\{([^}]*)\}/g, '$1')
          .replace(/\\+(?:rightarrow|to)\b/g, '→')
          .trim()
    )
    .replace(/\\([=*_#\-[\]().>!|`~+])/g, '$1')
    .replace(/\u00a0/g, ' ')
    .replace(/\\+rightarrow/g, '→')
    .replace(/<!--[\s\S]*?-->/g, '');
}

export function norm(s: string): string {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function stripInline(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
    .replace(/\*+/g, '')
    .trim();
}

export function isCapsHead(t: string): boolean {
  return (
    !!t &&
    t.length >= 10 &&
    t.length <= 220 &&
    t === t.toUpperCase() &&
    /[A-ZÁÉÍÓÚÑ]{3}/.test(t) &&
    !/^[=\-_*#\s]+$/.test(t)
  );
}

export function capsTitle(t: string): string {
  const x = t
    .toLowerCase()
    .replace(/(^|[\s(·:—-])([a-záéíóúñ])/g, (_m, p, c) => p + c.toUpperCase());
  return x.replace(
    /([a-záéíóúñ0-9)] )(De|Del|La|El|Los|Las|Y|A|En|Con|Por|Que|Un|Una|O|Al|Su|Tu|Sus|Sin|Para|Qué) /g,
    (_m, p, w) => p + w.toLowerCase() + ' '
  );
}

export function mdBlocks(text: string): MdBlock[] {
  const out: MdBlock[] = [];
  let para: string[] = [];
  let tbl: string[][] = [];

  function flushT() {
    if (!tbl.length) return;
    const rows = tbl
      .filter((r) => !r.every((c) => !c || /^:?-+:?$/.test(c)))
      .map((r) => r.map((c) => stripInline(c)));
    tbl = [];
    if (rows.length) {
      out.push({
        t: 'tbl',
        rows,
        text: rows.map((r) => r.join(' · ')).join(' / '),
      });
    }
  }

  function flushP() {
    if (para.length) {
      out.push({ t: 'p', text: stripInline(para.join(' ')) });
      para = [];
    }
  }

  function flush() {
    flushP();
    flushT();
  }

  const LN = String(text || '').split('\n');
  LN.forEach((line, ix) => {
    const l = line.replace(/\s+$/, '');
    let m: RegExpMatchArray | null;
    if (!l.trim()) {
      if (tbl.length) {
        let j = ix + 1;
        while (j < LN.length && !LN[j].trim()) j++;
        if (j < LN.length && /^\s*\|.*\|\s*$/.test(LN[j])) return;
      }
      flush();
      return;
    }
    if (/^\s*<!--.*-->\s*$/.test(l)) return;
    if (/^\s*\|.*\|\s*$/.test(l)) {
      flushP();
      tbl.push(
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim())
      );
      return;
    }
    if (/^\s*([-*_]\s*){3,}$/.test(l)) {
      flush();
      return;
    }
    if (!/^\s*#/.test(l) && isCapsHead(l.trim())) {
      flush();
      out.push({ t: 'h', l: 2, text: capsTitle(l.trim()) });
      return;
    }
    if (!/^\s*#/.test(l) && /^\d+\.\d+\.\s/.test(l.trim()) && l.trim().length < 170) {
      flush();
      out.push({ t: 'h', l: 3, text: stripInline(l.trim()) });
      return;
    }
    if (!/^\s*#/.test(l) && /^[A-ZÁÉÍÓÚÑ¿¡][^.!?¿¡«»"]{2,58}:$/.test(l.trim())) {
      flush();
      out.push({ t: 'h', l: 4, text: l.trim().replace(/:$/, '') });
      return;
    }
    if (/^[«“"].*[»”"]$/.test(l.trim())) {
      flush();
      out.push({ t: 'q', text: stripInline(l.trim()) });
      return;
    }
    if ((m = l.match(/^\s*(#{1,6})\s+(.*)$/))) {
      flush();
      let ht = stripInline(m[2]);
      let hl = m[1].length;
      if (isCapsHead(ht)) {
        hl = 1;
        ht = capsTitle(ht);
      } else if (/^\d+\.\d+\./.test(ht)) {
        hl = Math.min(hl, 2);
      }
      out.push({ t: 'h', l: hl, text: ht });
      return;
    }
    if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) {
      flush();
      out.push({ t: 'li', m: '•', text: stripInline(m[1]) });
      return;
    }
    if ((m = l.match(/^\s*(\d+)[.)]\s+(.*)$/))) {
      flush();
      out.push({ t: 'li', m: m[1] + '.', text: stripInline(m[2]) });
      return;
    }
    if ((m = l.match(/^\s*>\s?(.*)$/))) {
      flush();
      out.push({ t: 'q', text: stripInline(m[1]) });
      return;
    }
    if ((m = l.match(/^\s*\*\*([^*]{2,80})\*\*\s*:?\s*$/))) {
      flush();
      out.push({ t: 'h', l: 3, text: m[1].replace(/:$/, '') });
      return;
    }
    para.push(l.trim());
  });
  flush();
  return out.filter((b) => b.text);
}

interface RawParsed {
  puente?: boolean;
  found: string[];
  pid: string;
  title: string;
  sub: string;
  cuerpo: string;
  pistas: string;
  resumen?: string;
  escenarios: string;
  tarjetas: string;
  retro: string;
  preguntas: string;
}

export function parseLectura(raw: string): RawParsed {
  const text = cleanDoc(raw);
  const lines = text.split('\n');
  const keys: Record<string, keyof typeof out> = {
    CUERPO: 'cuerpo',
    PISTAS: 'pistas',
    ESCENARIO: 'escenarios',
    TARJETA: 'tarjetas',
    PREGUNTA: 'preguntas',
    RETROALIM: 'preguntas',
  };
  const out = {
    pre: [] as string[],
    cuerpo: [] as string[],
    pistas: [] as string[],
    escenarios: [] as string[],
    tarjetas: [] as string[],
    preguntas: [] as string[],
  };
  let cur: keyof typeof out = 'pre';
  const found: string[] = [];
  const hdr = /^\s*[#*_\s]*={2,}\s*(.+?)\s*={2,}[#*_\s]*$/;

  lines.forEach((line) => {
    const m = line.match(hdr);
    if (m) {
      const n = norm(m[1]);
      let k: keyof typeof out | null = null;
      (Object.keys(keys) as Array<keyof typeof keys>).forEach((w) => {
        if (!k && n.indexOf(w) >= 0) k = keys[w];
      });
      if (k) {
        cur = k;
        if (found.indexOf(k) < 0) found.push(k);
        return;
      }
    }
    out[cur].push(line);
  });

  const sections: Record<string, string> = {};
  (Object.keys(out) as Array<keyof typeof out>).forEach((k) => {
    let t = out[k].join('\n').trim();
    if (k === 'cuerpo' || k === 'pistas' || k === 'preguntas') {
      const ls = t.split('\n');
      const blank = ls.filter((x) => !x.trim()).length;
      if (ls.length > 4 && blank / Math.max(1, ls.length - blank) < 0.25) {
        t = t.replace(/\n(?!\n)/g, '\n\n');
      }
    }
    sections[k] = t;
  });

  const pre = out.pre
    .map((l) => l.replace(/^[#*_\s]+|[*_\s]+$/g, ''))
    .filter(Boolean);
  const meta: Record<string, string> = {};
  const rest: string[] = [];
  pre.forEach((l) => {
    const m = l.match(/^(ID|T[ÍI]TULO|FECHA|PALACIO[^:]{0,40})\s*:\s*(.+)$/i);
    const key = m ? norm(m[1]).split(/[\s/]/)[0] : '';
    if (m && !meta[key]) meta[key] = stripInline(m[2]);
    else rest.push(l);
  });

  const pid = (meta.ID || '').trim().toUpperCase();
  const sub = meta.FECHA || '';
  const title = meta.TITULO || rest[0] || meta.ID || '';
  let pistas = sections.pistas || '';
  if (meta.PALACIO && pistas) pistas = 'Recorrido: ' + meta.PALACIO + '\n\n' + pistas;

  return {
    found,
    pid,
    title,
    sub,
    cuerpo: sections.cuerpo || '',
    pistas,
    escenarios: sections.escenarios || '',
    tarjetas: sections.tarjetas || '',
    preguntas: sections.preguntas || '',
    retro: '',
  };
}

export function parsePuente(raw: string): RawParsed | null {
  const text = cleanDoc(raw);
  const lines = text.split('\n');
  const secs: Record<string, string[]> = {};
  let cur: string | null = null;
  let count = 0;
  let hdrId = '';
  let sec2Id = '';
  const re = /^[^A-Za-z0-9]{0,24}SECCI[ÓO]N\s+(\d)\b/i;

  function idOf(t: string): string {
    const x = String(t).match(/ASE[-_ ]?L\s*(\d{1,4})/i);
    if (!x) return '';
    const n = parseInt(x[1], 10);
    return 'ASE-L' + (n < 100 ? ('00' + n).slice(-3) : String(n));
  }

  lines.forEach((l) => {
    const m = l.match(re);
    if (m && !secs[m[1]]) {
      cur = m[1];
      secs[cur] = [];
      count++;
      if (cur === '2') sec2Id = idOf(l);
      return;
    }
    if (cur !== null) secs[cur].push(l);
    else if (!hdrId) hdrId = idOf(l);
  });

  if (count < 2 || !secs['2']) return null;

  const plain = (l: string) =>
    l
      .trim()
      .replace(/^>\s?/, '')
      .replace(/^#{1,6}\s*/, '')
      .replace(/^(?:[-•]|\d+[.)])\s+/, '')
      .replace(/\*\*|__/g, '')
      .trim();

  const sec2 = secs['2'];
  const meta: Record<string, string> = {};
  let body = sec2;
  let k = 0;
  while (k < sec2.length && !sec2[k].trim()) k++;
  let mi = k;
  const blk: string[] = [];
  while (mi < sec2.length && sec2[mi].trim()) {
    blk.push(sec2[mi]);
    mi++;
  }

  const flat = blk.map(plain).join(' ') + ' ';
  const keyRe =
    /(?:^|\s)(ID|T[ÍI]TULO|FECHA|TIEMPO DE ESTUDIO|PALACIO[^:]{0,40}|ORDEN EXACTO[^:]{0,60}):\s/g;
  const idxs: Array<{ key: string; start: number; at: number }> = [];
  let mm: RegExpExecArray | null;
  while ((mm = keyRe.exec(flat))) {
    idxs.push({ key: mm[1], start: mm.index + mm[0].length, at: mm.index });
  }

  if (idxs.length >= 2 && /^(ID|T[ÍI]TULO)/i.test(idxs[0].key)) {
    idxs.forEach((x, n) => {
      const end = n + 1 < idxs.length ? idxs[n + 1].at : flat.length;
      meta[norm(x.key).split(/[\s/]/)[0]] = stripInline(flat.slice(x.start, end).trim());
    });
    body = sec2.slice(mi);
  } else {
    body = [];
    let seen = 0;
    sec2.forEach((l) => {
      const t = plain(l);
      if (!body.length) {
        if (!t) return;
        const m = t.match(
          /^(ID|T[ÍI]TULO|FECHA|TIEMPO(?: DE ESTUDIO)?|PALACIO[^:]{0,40}|ORDEN EXACTO[^:]{0,60})\s*:\s*(.+)$/i
        );
        if (m && seen < 10) {
          seen++;
          meta[norm(m[1]).split(/[\s/]/)[0]] = stripInline(m[2]);
          return;
        }
      }
      body.push(l);
    });
  }

  const isH = (t: string) => {
    const p = plain(t);
    return isCapsHead(p) || /^\d+\.\d+\.\s/.test(p) || /^Pista en tu Mente/i.test(p);
  };

  const pist: string[] = [];
  let resumen: string[] = [];
  let ri = -1;
  for (let i = 0; i < body.length; i++) {
    if (/^RESUMEN DE BOLSILLO/i.test(plain(body[i]))) {
      ri = i;
      break;
    }
  }
  if (ri >= 0) {
    resumen = body
      .slice(ri + 1)
      .map((x) => x.trim().replace(/\*\*/g, ''))
      .filter(Boolean);
  }

  for (let i = 0; i < body.length; i++) {
    const m2 = plain(body[i]).match(/^Pista en tu Mente\b\s*(.*)$/i);
    if (!m2) continue;
    const rest = m2[1].trim();
    let label = '';
    let first = '';
    const pm = rest.match(/^\(([^)]*)\)\s*:?\s*(.*)$/);
    if (pm) {
      label = pm[1];
      first = pm[2];
    } else {
      const cm = rest.match(/^[·\-–—:\s]*(.*?)\s*:\s*(.*)$/);
      if (cm) {
        label = cm[1];
        first = cm[2];
      } else {
        label = rest.replace(/^[·\-–—:\s]+/, '');
      }
    }
    first = first.trim();
    if (first) {
      pist.push('- ' + (label || 'Pista') + ': ' + stripInline(first));
      continue;
    }
    const buf: string[] = [];
    let bul = 0;
    for (let j = i + 1; j < body.length; j++) {
      const t2 = body[j].trim();
      if (!t2) {
        if (!buf.length) continue;
        let nx = j + 1;
        while (nx < body.length && !body[nx].trim()) nx++;
        if (nx < body.length && /^\s*[-*•]\s/.test(body[nx]) && !isH(body[nx])) continue;
        break;
      }
      if (isH(t2)) break;
      if (/^[-*•]\s/.test(t2)) bul++;
      buf.push(plain(t2));
    }
    if (buf.length) {
      if (bul >= 1) {
        if (label) pist.push('### ' + stripInline(label));
        buf.forEach((x) => pist.push('- ' + stripInline(x)));
      } else {
        pist.push('- ' + (label || 'Pista') + ': ' + stripInline(buf.join(' ')));
      }
    }
  }

  if (meta.PALACIO || meta.ORDEN) {
    pist.unshift('- Recorrido: ' + (meta.PALACIO || meta.ORDEN));
  }
  if (meta.TITULO) {
    const tm = meta.TITULO.match(/^(.*?)\s*Tiempo estimado[^:]*:\s*(.*)$/i);
    if (tm && tm[1]) {
      meta.TITULO = tm[1].trim();
      if (!meta.TIEMPO) {
        meta.TIEMPO = tm[2].replace(/\s*[·|]?\s*P[áa]rrafos\s*:.*$/i, '').trim();
      }
    }
  }

  const subBits: string[] = [];
  if (meta.FECHA) subBits.push(meta.FECHA);
  if (meta.TIEMPO) subBits.push(meta.TIEMPO);

  return {
    puente: true,
    found: ['cuerpo', 'pistas', 'escenarios', 'tarjetas'],
    pid: (meta.ID || '').trim().toUpperCase() || sec2Id || hdrId,
    title: meta.TITULO || meta.ID || '',
    sub: subBits.join(' · '),
    cuerpo: body.join('\n').trim(),
    pistas: pist.join('\n'),
    resumen: resumen.join('\n').slice(0, 6000),
    escenarios: (secs['4'] || []).join('\n').trim(),
    tarjetas: (secs['3'] || []).join('\n').trim(),
    retro: (secs['1'] || []).join('\n').trim(),
    preguntas: '',
  };
}

export function buildParsedReading(
  raw: string,
  fallbackId = 'ASE-L023',
  fallbackTitle = '',
  url = '',
  mod = ''
): ParsedReading {
  let textToParse = raw;
  let parsed = parsePuente(textToParse) || parseLectura(textToParse);
  if (!parsed.puente && !parsed.found.length && textToParse.trim()) {
    textToParse = '=== CUERPO ===\n' + textToParse;
    parsed = parseLectura(textToParse);
  }
  const id = (parsed.pid || fallbackId || 'ASE-L023').trim().toUpperCase();
  const title = parsed.title || fallbackTitle || id;
  return {
    ...parsed,
    id,
    title,
    raw,
    url,
    mod,
    md: mdBlocks(parsed.cuerpo),
  };
}

/* ---------- Block Codes [P01]..[P52] & Author/Hint Extraction ---------- */

export function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/**
 * Computes margin badge codes for each block while preserving exact mdBlocks array indices.
 * If the paragraph itself starts with `[P12]`, surfaces `P12` directly; otherwise numbers sequentially.
 */
export function computeBlockCodes(blocks: MdBlock[]): string[] {
  let cp = 0;
  let ch = 0;
  return blocks.map((b) => {
    if (b.t === 'tbl') return '';
    if (b.t === 'h') {
      ch++;
      return 'H' + pad2(ch);
    }
    const explicit = b.text.match(/^\[([PR]\d{1,3})\]/i);
    cp++;
    if (explicit) {
      const n = parseInt(explicit[1].slice(1), 10);
      if (!Number.isNaN(n) && explicit[1][0].toUpperCase() === 'P') cp = n;
      return explicit[1].toUpperCase();
    }
    return 'P' + pad2(cp);
  });
}

export interface ExtractedAuthorRef {
  name: string;
  year: string;
  blockIndex: number;
  pCode: string;
  snippet: string;
}

const STOP_AUTHOR_WORDS = new Set([
  'Estación',
  'Estacion',
  'Sección',
  'Seccion',
  'Lectura',
  'Párrafo',
  'Parrafo',
  'Tarjeta',
  'Semana',
  'Fase',
  'Paso',
  'Regla',
  'Efecto',
  'Teoría',
  'Teoria',
  'Modelo',
  'Sistema',
  'Capítulo',
  'Capitulo',
  'Parte',
  'Bloque',
  'Ancla',
  'Pista',
  'Tiempo',
  'Orden',
  'Fecha',
]);

/**
 * Extracts Author + Year references (e.g. "Solomon E. Asch (1946)", "Willis & Todorov 2006")
 * from the active reading for instant filtering in the Pistas & Autores tab.
 */
export function extractAuthorsFromBlocks(blocks: MdBlock[], codes: string[]): ExtractedAuthorRef[] {
  const found: ExtractedAuthorRef[] = [];
  const seen = new Set<string>();
  const re =
    /\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+(?:[A-Z]\.|de|del|van|von))?(?:\s+(?:&|y|and)\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+|\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})\s*(?:\(\s*((?:19|20)\d{2})\b[^)]*\)|[—–-]?\s+\b((?:19|20)\d{2})\b)/g;

  blocks.forEach((b, idx) => {
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(b.text))) {
      const rawName = m[1].trim();
      const firstWord = rawName.split(/\s+/)[0];
      if (STOP_AUTHOR_WORDS.has(firstWord)) continue;
      if (rawName.length < 3 || rawName.length > 48) continue;
      const year = m[2] || m[3] || '';
      const key = `${norm(rawName)}|${year}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const start = Math.max(0, m.index - 25);
      const end = Math.min(b.text.length, m.index + m[0].length + 75);
      found.push({
        name: rawName,
        year,
        blockIndex: idx,
        pCode: codes[idx] || `B${idx + 1}`,
        snippet: (start > 0 ? '…' : '') + b.text.slice(start, end).trim() + (end < b.text.length ? '…' : ''),
      });
    }
  });

  return found;
}

/* ---------- Flashcards & Spaced Repetition ---------- */

export function hashCardId(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export function parseCardsGem(text: string): Array<{ front: string; back: string; label?: string }> {
  const lines = cleanDoc(text).split('\n');
  const cards: Array<{ label: string; front: string[]; back: string[] }> = [];
  let cur: { label: string; front: string[]; back: string[] } | null = null;
  let mode: 'front' | 'back' | null = null;

  lines.forEach((raw) => {
    const l = raw
      .trim()
      .replace(/^#{1,6}\s*/, '')
      .replace(/^(?:[-•]|\d+[.)])\s+/, '')
      .replace(/\*\*|__/g, '')
      .replace(/^\*+|\*+$/g, '')
      .trim();
    if (/^TARJETA\s+\d+/i.test(l)) {
      cur = { label: l.replace(/:\s*$/, ''), front: [], back: [] };
      cards.push(cur);
      mode = null;
      return;
    }
    if (!cur) return;
    const m = l.match(/^(Frente|Reverso)\s*:\s*(.*)$/i);
    if (m) {
      mode = m[1].toLowerCase() === 'frente' ? 'front' : 'back';
      if (m[2]) cur[mode].push(m[2]);
      return;
    }
    if (!l) return;
    if (mode) cur[mode].push(l);
  });

  return cards
    .map((c) => ({
      front: stripInline(c.front.join(' ')),
      back: stripInline(c.back.join(' ')),
      label: c.label,
    }))
    .filter((c) => c.front);
}

function splitSides(c: string): { front: string; back: string } {
  let m = c.match(
    /(?:^|\n)\s*(?:p|pregunta|frente|anverso|q)\s*[:.\-–]\s*([\s\S]*?)\n\s*(?:r|respuesta|reverso|a)\s*[:.\-–]\s*([\s\S]*)$/i
  );
  if (m) return { front: m[1].trim(), back: m[2].trim() };
  const i = c.indexOf('\n');
  if (i > 0) return { front: c.slice(0, i).trim(), back: c.slice(i + 1).trim() };
  m = c.match(/^(.+?)\s(?:→|=>|—|–|::)\s(.+)$/);
  if (m) return { front: m[1].trim(), back: m[2].trim() };
  const q = c.indexOf('?');
  if (q > 0 && q < c.length - 1) return { front: c.slice(0, q + 1).trim(), back: c.slice(q + 1).trim() };
  return { front: c.trim(), back: '' };
}

export function parseCards(text: string): Array<{ front: string; back: string; label?: string }> {
  const g = parseCardsGem(text);
  if (g.length) return g;
  const t = cleanDoc(text);
  const lines = t.split('\n');
  const bullet = /^\s*(?:[-*•]|\d+[.)])\s+/;
  let chunks = t
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (chunks.length <= 2 && lines.filter((l) => bullet.test(l)).length >= 3) {
    chunks = [];
    let cur: string[] = [];
    lines.forEach((l) => {
      if (bullet.test(l) && cur.length) {
        chunks.push(cur.join('\n'));
        cur = [];
      }
      cur.push(l);
    });
    if (cur.length) chunks.push(cur.join('\n'));
    chunks = chunks.map((c) => c.trim()).filter(Boolean);
  }

  const cards: Array<{ front: string; back: string; label?: string }> = [];
  chunks.forEach((c) => {
    let cl = c
      .split('\n')
      .filter((l) => !/^\s*#{1,4}\s/.test(l) || c.split('\n').length === 1)
      .join('\n')
      .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '');
    cl = cl.replace(/^\s*\**\s*tarjeta\s*\d+\s*[:.\-–]?\s*\**\s*\n?/i, '').trim();
    if (!cl) return;
    const s = splitSides(cl);
    const front = stripInline(s.front);
    const back = stripInline(s.back);
    if (front) cards.push({ front, back });
  });
  return cards;
}

export function dstr(d: Date): string {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function addDays(s: string, n: number): string {
  const p = s.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2] + n);
  return dstr(d);
}

const INTERVALS = [0, 1, 3, 7, 14, 30, 60];

export function srUpdate(
  card: SpacedCard,
  rating: 'again' | 'hard' | 'good',
  today: string
): SpacedCard {
  const c = { ...card };
  let box = c.box || 0;
  if (rating === 'again') {
    box = 0;
    c.lapses = (c.lapses || 0) + 1;
  } else if (rating === 'hard') {
    box = Math.max(1, box);
  } else if (rating === 'good') {
    box = Math.min(INTERVALS.length - 1, box + 1);
  } else {
    box = Math.min(INTERVALS.length - 1, box + 2);
  }
  c.box = box;
  c.seen = true;
  c.due = rating === 'again' ? today : addDays(today, rating === 'hard' ? 1 : INTERVALS[box]);
  c.u = Date.now();
  return c;
}

export function parseNodes(text: string): string[] {
  const t = cleanDoc(text).trim();
  const list: string[] = [];
  try {
    const idx = t.search(/[[{]/);
    if (idx >= 0) {
      const j = JSON.parse(t.slice(idx));
      const arr = Array.isArray(j)
        ? j
        : j.nodes || j.nodos || Object.keys(j).map((k) => j[k]);
      arr.forEach((n: unknown) => {
        if (typeof n === 'string') list.push(n);
        else if (n && typeof n === 'object') {
          const rec = n as Record<string, unknown>;
          list.push(
            String(
              rec.titulo ||
                rec.title ||
                rec.nombre ||
                rec.name ||
                rec.label ||
                rec.id ||
                JSON.stringify(n)
            )
          );
        }
      });
      if (list.length) return list.slice(0, 60);
    }
  } catch {
    // fallback to line parsing
  }
  t.split('\n').forEach((l) => {
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (m) list.push(stripInline(m[1]));
  });
  if (!list.length) {
    t.split(/→|->/).forEach((p) => {
      const cleaned = stripInline(p.replace(/\n/g, ' '));
      if (cleaned && cleaned.length < 80) list.push(cleaned);
    });
  }
  return list.slice(0, 60);
}

/* ---------- Exact RECUERDOS_ASE Session Report Formatter ---------- */

export function buildEntry(o: {
  entryId: string;
  date: string;
  id: string;
  hl: HighlightItem[];
  recall: string;
  cards: CardSessionResult[];
  blockCodes?: string[];
}): string {
  const sortedHl = [...o.hl].sort((a, b) => a.b - b.b || a.s - b.s);
  const codeFor = (h: HighlightItem) => {
    const c = h.pCode || (o.blockCodes && o.blockCodes[h.b]) || '';
    if (!c) return '';
    // Avoid duplicating [P09] if the highlighted text already starts with [P09] or P09]
    if (new RegExp(`^\\[?${c}\\]`, 'i').test(h.text.trim())) return '';
    return `[${c}] `;
  };

  const L: string[] = [];
  L.push('');
  L.push('=== REPORTE DE SESIÓN ENVIADO POR CLAUDE PARA GEMINI ===');
  L.push('[entrada:' + o.entryId + ']');
  L.push('FECHA DE SESIÓN: ' + o.date);
  L.push('LECTURA TRABAJADA: ' + o.id);
  L.push('');
  L.push('1. [SUBRAYADOS DE URIEL EN EL LECTOR]:');
  if (!sortedHl.length) L.push('- (sin subrayados)');
  sortedHl.forEach((h) => {
    L.push('- ' + codeFor(h) + '"' + h.text + '"');
  });
  L.push('');
  L.push('2. [ANOTACIONES AL MARGEN DE URIEL]:');
  const notes = sortedHl.filter((h) => h.note && h.note.trim());
  if (!notes.length) L.push('- (sin anotaciones)');
  notes.forEach((h) => {
    L.push('- ' + codeFor(h) + 'Sobre "' + h.text + '": ' + h.note.trim());
  });
  L.push('');
  L.push('3. [RECUERDO LIBRE DE URIEL]:');
  L.push(o.recall.trim() || '(vacío)');
  L.push('');
  L.push('4. [TRANSCRIPCIÓN DEL DEBATE EN VIVO (URIEL vs. CHICA/CLAUDE)]:');
  L.push('- (la app no incluye simulador; el debate se hace con Gemini)');
  L.push('');
  L.push('5. [RESULTADO DE TARJETAS ANKI]:');
  const by: Record<'good' | 'hard' | 'again', CardSessionResult[]> = {
    good: [],
    hard: [],
    again: [],
  };
  (o.cards || []).forEach((c) => {
    (by[c.rating] || by.again).push(c);
  });
  const fmtCard = (c: CardSessionResult) => {
    const t = c.front.length > 90 ? c.front.slice(0, 90) + '…' : c.front;
    return t + (c.ans && c.rating !== 'good' ? ' (mi respuesta: ' + c.ans + ')' : '');
  };
  L.push('- Dominadas (' + by.good.length + '): ' + (by.good.map(fmtCard).join(' | ') || 'ninguna'));
  L.push(
    '- Con duda / Dudé (' + by.hard.length + '): ' + (by.hard.map(fmtCard).join(' | ') || 'ninguna')
  );
  L.push('- Repetir (' + by.again.length + '): ' + (by.again.map(fmtCard).join(' | ') || 'ninguna'));
  L.push('');
  return L.join('\n');
}

export function buildRecuerdosTitle(readingId: string, d = new Date()): string {
  return (
    'RECUERDOS_ASE · ' +
    readingId +
    ' · ' +
    dstr(d) +
    ' ' +
    pad2(d.getHours()) +
    '-' +
    pad2(d.getMinutes())
  );
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
