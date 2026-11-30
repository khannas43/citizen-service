import te from './te'
import { getLang, subscribeLang } from './lang'

// Screens that were written before the Telugu work show plain English text. When Telugu is on, this swaps any piece of text that matches
// a line in the Telugu file exactly (the whole text of an element, ignoring extra spaces). Text with numbers or names inside it is left in English.
// Screens that already call tr() are untouched: their text is Telugu before it gets here. Switching back to English restores the original.
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE'])
const texts = new WeakMap()   // text node -> { en, te }
const attrs = new WeakMap()   // element -> { attr: { en, te } }

const key = (s) => s.replace(/\s+/g, ' ').trim()

// Text with a number or name inside is swapped by shape, for the few shapes that repeat all over the screens.
const REL = { SON: 'కొడుకు', DAUGHTER: 'కూతురు', WIFE: 'భార్య', HUSBAND: 'భర్త', FATHER: 'తండ్రి', MOTHER: 'తల్లి', SELF: 'స్వయంగా' }
const COUNT = { granted: 'మంజూరైనవి', expired: 'గడువు ముగిసినవి', refused: 'తిరస్కరించినవి', withdrawn: 'ఉపసంహరించినవి', ended: 'ముగిసినవి' }
const PATTERNS = [
  [/^(.+?) \(([\d,]+)\)$/, (m) => (te[m[1]] ? `${te[m[1]]} (${m[2]})` : null)],
  [/^Age (\d+) ≥ (\d+) \(minimum\)(?: — (\w+))?$/, (m) => `వయస్సు ${m[1]} ≥ ${m[2]} (కనిష్ఠం)${m[3] ? ` — ${REL[m[3]] || m[3]}` : ''}`],
  [/^Age (\d+) ≤ (\d+) \(maximum\)(?: — (\w+))?$/, (m) => `వయస్సు ${m[1]} ≤ ${m[2]} (గరిష్ఠం)${m[3] ? ` — ${REL[m[3]] || m[3]}` : ''}`],
  [/^Income (.+) < (.+) \(ceiling\)$/, (m) => `ఆదాయం ${m[1]} < ${m[2]} (పరిమితి)`],
  [/^Caste (\w+) in eligible list$/, (m) => `కులం ${m[1]} అర్హుల జాబితాలో ఉంది`],
  [/^(\d+) must-hold failed$/, (m) => `${m[1]} తప్పనిసరి నియమాలు విఫలమయ్యాయి`],
  [/^((?:granted|expired|refused|withdrawn|ended) \d+)(?: · (?:granted|expired|refused|withdrawn|ended) \d+)*$/, (m) => m[0].replace(/(granted|expired|refused|withdrawn|ended)/g, (w) => COUNT[w])],
  [/^Departments report different dates of birth: (.+)$/, (m) => `శాఖలు వేర్వేరు పుట్టిన తేదీలు నమోదు చేశాయి: ${m[1]}`],
  [/^Open the trail of event (.+)$/, (m) => `ఈవెంట్ ${m[1]} చరిత్రను తెరువు`],
  [/^(.+): follow this source$/, (m) => `${te[m[1]] || m[1]}: ఈ మూలాన్ని అనుసరించండి`],
  [/^(.+): (\d+) data elements\. Select to show them$/, (m) => `${te[m[1]] || m[1]}: ${m[2]} డేటా అంశాలు. చూపడానికి ఎంచుకోండి`],
  [/^Details of (.+)$/, (m) => `${te[m[1]] || m[1]} వివరాలు`],
  [/^(.+) (?:ఉత్తీర్ణత రేటు), last (\d+) runs$/, (m) => `${m[1]} ఉత్తీర్ణత రేటు, చివరి ${m[2]} రన్‌లు`],
  [/^(.+): (\d+) of (\d+) passed$/, (m) => `${te[m[1]] || m[1]}: ${m[3]} లో ${m[2]} ఉత్తీర్ణం`],
]
function shape(k) {
  if (k.includes('|')) {
    const parts = k.split('|').map((s) => s.trim())
    const done = parts.map((s) => te[s] || shape(s))
    return done.some(Boolean) ? parts.map((s, i) => done[i] || s).join(' | ') : null
  }
  for (const [re, fn] of PATTERNS) { const m = k.match(re); if (m) { const v = fn(m); if (v) return v } }
  return null
}

function text(node) {
  const raw = node.nodeValue
  const rec = texts.get(node)
  if (getLang() !== 'te') {
    if (rec && raw === rec.te) { node.nodeValue = rec.en }
    texts.delete(node)
    return
  }
  if (rec && raw === rec.te) return
  const k = key(raw)
  const t = k && (te[k] || shape(k))
  if (!t) { texts.delete(node); return }
  const val = raw.match(/^\s*/)[0] + t + raw.match(/\s*$/)[0]
  texts.set(node, { en: raw, te: val })
  node.nodeValue = val
}

function attr(el, name) {
  const v = el.getAttribute(name)
  if (v === null) return
  const all = attrs.get(el) || {}
  const rec = all[name]
  if (getLang() !== 'te') {
    if (rec && v === rec.te) el.setAttribute(name, rec.en)
    if (rec) { delete all[name] }
    return
  }
  if (rec && v === rec.te) return
  const t = te[key(v)] || shape(key(v))
  if (!t) { if (rec) delete all[name]; return }
  all[name] = { en: v, te: t }
  attrs.set(el, all)
  el.setAttribute(name, t)
}

export function translateTree(root) {
  if (!root) return
  if (root.nodeType === 3) { if (!SKIP.has(root.parentNode?.nodeName)) text(root); return }
  if (root.nodeType !== 1 || SKIP.has(root.nodeName) || root.isContentEditable) return
  ATTRS.forEach((a) => root.hasAttribute?.(a) && attr(root, a))
  root.childNodes.forEach(translateTree)
}

let obs = null
export function startDomTranslation(doc = document) {
  if (obs || typeof MutationObserver === 'undefined') return
  const run = () => translateTree(doc.body)
  obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(translateTree)
      else if (m.type === 'characterData') translateTree(m.target)
      else if (m.type === 'attributes') attr(m.target, m.attributeName)
    }
  })
  obs.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  subscribeLang(run)
  run()
}
