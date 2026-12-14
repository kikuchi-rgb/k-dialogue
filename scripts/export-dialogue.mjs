// index.html のデータ配列から、会社ドメイン版（digital-plus-org/k-dialogue）が読み込む
// export/dialogue.json を作る。形式は "k-dialogue/v1"。公開済みの情報だけを扱う。
// 使い方: node scripts/export-dialogue.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// `const NAME=` の直後の [ ... ] / { ... } を括弧の対応で切り出し、データとして評価する
function grab(name) {
  const i = html.indexOf('const ' + name + '=');
  if (i < 0) throw new Error('not found: ' + name);
  let j = i + ('const ' + name + '=').length;
  const open = html[j], close = open === '[' ? ']' : '}';
  let depth = 0, q = null;
  for (let k = j; k < html.length; k++) {
    const c = html[k];
    if (q) { if (c === '\\') { k++; continue; } if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return Function('"use strict";return (' + html.slice(j, k + 1) + ')')();
  }
  throw new Error('unterminated: ' + name);
}

const now = new Date(Date.now() + 9 * 3600e3); // 日本時間
const Y = now.getUTCFullYear(), M = now.getUTCMonth() + 1;
// 'MM/DD' に年を補う（今月より後の月は前年）
const ymd = (md, y) => {
  const [m, d] = md.split('/').map(Number);
  const yy = y ?? (m > M ? Y - 1 : Y);
  return `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
const relDate = id => `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`;

const QA = grab('QA'), XP = grab('XP'), BLOG = grab('BLOG'), TAB = grab('TAB'), VID = grab('VID');
const PR = grab('PR'), OTH = grab('OTH'), LOGO = grab('LOGO'), BC = grab('BC'), TC = grab('TC');

const seen = new Set();
const qa = QA.filter(q => !seen.has(q[1]) && seen.add(q[1]))
  .map(q => ({ date: ymd(q[0]), x_id: q[1], category: q[2], question: q[3], answer: q[4] }));
const x_posts = XP.map(q => ({ date: ymd(q[0]), x_id: q[1], summary: q[2], category: q[3] }));
const blog = BLOG.map(b => ({ date: ymd(b[0]), entry_id: b[1], title: b[2], category: BC[b[1]] || '事業・戦略' }));
const tabula = TAB.map(t => ({ date: ymd(t[0]), slug: t[1], title: t[2], summary: t[3], category: TC[t[1]] || '株価・市場' }));
const videos = VID.map(v => ({ date: ymd(v[1], v[0]), youtube_id: v[2], title: v[3], kind: v[4], category: v[5] }));
const pr_yutai = PR.map(p => ({ date: relDate(p[2]), company: p[1], release_id: p[2], market: p[3], code: p[4], share_type: !!p[5] }));
const pr_other = OTH.map(o => ({ date: relDate(o[1]), release_id: o[1], company: o[2], title: o[3], tag: o[4] }));

// IRスケジュール表（table.irs）
const irs = html.slice(html.indexOf('<table class="irs">'), html.indexOf('</table>', html.indexOf('<table class="irs">')));
const ir_schedule = [...irs.matchAll(/<tr( class="done")?><td([^>]*)>([^<]*)<\/td><td>(.*?)<\/td><\/tr>/g)].map(m => {
  const e = { label: m[4].replace(/<span[^>]*>.*?<\/span>/g, '').trim() };
  const d = m[3].match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (d) e.date = `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`;
  if (m[1]) e.status = 'done'; else if (/class="st nx"/.test(m[4])) e.status = 'next';
  return e;
});

const out = {
  format: 'k-dialogue/v1',
  updated_at: now.toISOString().slice(0, 19) + '+09:00',
  qa, x_posts, blog, tabula, videos, pr_yutai, pr_other, ir_schedule, logos: LOGO,
};
mkdirSync(new URL('../export/', import.meta.url), { recursive: true });
writeFileSync(new URL('../export/dialogue.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(Object.entries(out).map(([k, v]) => k + ':' + (Array.isArray(v) ? v.length : typeof v === 'object' ? Object.keys(v).length : v)).join(' '));
