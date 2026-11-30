import te from './te'
import { getLang, subscribeLang } from './lang'
import { placeTe } from './places.te'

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

const MONTH = { Sept: 'సెప్టెంబర్', Jan: 'జనవరి', Feb: 'ఫిబ్రవరి', Mar: 'మార్చి', Apr: 'ఏప్రిల్', May: 'మే', Jun: 'జూన్', Jul: 'జూలై', Aug: 'ఆగస్టు', Sep: 'సెప్టెంబర్', Oct: 'అక్టోబర్', Nov: 'నవంబర్', Dec: 'డిసెంబర్',
  January: 'జనవరి', February: 'ఫిబ్రవరి', March: 'మార్చి', April: 'ఏప్రిల్', June: 'జూన్', July: 'జూలై', August: 'ఆగస్టు', September: 'సెప్టెంబర్', October: 'అక్టోబర్', November: 'నవంబర్', December: 'డిసెంబర్' }
const DAY = { Monday: 'సోమవారం', Tuesday: 'మంగళవారం', Wednesday: 'బుధవారం', Thursday: 'గురువారం', Friday: 'శుక్రవారం', Saturday: 'శనివారం', Sunday: 'ఆదివారం' }
const fld = (s) => te[s] || ({ dob: 'పుట్టిన తేదీ', gender: 'లింగం', district: 'జిల్లా', address: 'చిరునామా', birth_year: 'పుట్టిన సంవత్సరం', age: 'వయస్సు', ration_card: 'రేషన్ కార్డు సంఖ్య', 'date of birth': 'పుట్టిన తేదీ', 'ration card number': 'రేషన్ కార్డు సంఖ్య', 'year of birth': 'పుట్టిన సంవత్సరం', name: 'పేరు' }[s]) || s
const DATEP = /^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec) (\d{4})(?:, (\d{1,2}:\d{2}) (am|pm))?/
const tdate = (s) => s.replace(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec) (\d{4})(?:, (\d{1,2}:\d{2}) (am|pm))?/g, (m, d, mo, y, t, ap) => `${d} ${MONTH[mo]} ${y}${t ? `, ${t} ${ap === 'am' ? 'ఉ.' : 'సా.'}` : ''}`)
const MORE = [
  [/^(?:\d{1,2} \w{3,4} \d{4}.*)$/, (m) => (DATEP.test(m[0]) ? tdate(m[0]).replace(/ · loader$/, ' · లోడర్').replace(/ · ([\d.]+s)$/, ' · $1') : null)],
  [/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\d{1,2}) (\w+) (\d{4})$/, (m) => `${DAY[m[1]]}, ${m[2]} ${MONTH[m[3]] || m[3]} ${m[4]}`],
  [/^Death registered \(on ([\d-]+)\) but the member is still ACTIVE on ration card (.+)$/, (m) => `మరణం నమోదైంది (${m[1]}), కానీ సభ్యుడు రేషన్ కార్డు ${m[2]} పై ఇంకా క్రియాశీలంగా ఉన్నారు`],
  [/^Death registered \(on ([\d-]+)\) but the pension is still ACTIVE$/, (m) => `మరణం నమోదైంది (${m[1]}), కానీ పెన్షన్ ఇంకా క్రియాశీలంగా ఉంది`],
  [/^Registered marriage on ([\d-]+) at age (\d+) \(minimum (\d+)\)$/, (m) => `వివాహం ${m[1]} న ${m[2]} ఏళ్ళ వయస్సులో నమోదైంది (కనిష్ఠం ${m[3]})`],
  [/^At least ([\dN]+%?) of records should carry (.+)$/, (m) => `కనీసం ${m[1]} రికార్డులలో ${fld(m[2])} ఉండాలి`],
  [/^At least ([\dN]+%?) of records should have a name$/, (m) => `కనీసం ${m[1]} రికార్డులకు పేరు ఉండాలి`],
  [/^Field filled in: (.+)$/, (m) => `నింపిన ఫీల్డ్: ${fld(m[1])}`],
  [/^What the rules allow \((.+)\)$/, (m) => `నియమాలు అనుమతించినది (${m[1]})`],
  [/^(.+) \(simulating (.+)\)(?: \(([\d,]+)\))?$/, (m) => `${m[1]} (అనుకరణ: ${te[m[2]] || m[2]})${m[3] ? ` (${m[3]})` : ''}`],
  [/^((?:[a-z]+ ?)+: \d+)(?:, (?:[a-z]+ ?)+: \d+)*$/, (m) => m[0].replace(/([a-z]+(?: [a-z]+)*): (\d+)/g, (_, k, n) => `${te[k] || k}: ${n}`)],
  [/^([\d,]+) actors · ([\d,]+) kinds of action$/, (m) => `${m[1]} చర్య చేసినవారు · ${m[2]} రకాల చర్యలు`],
  [/^built from ([\d,]+) department records$/, (m) => `${m[1]} శాఖ రికార్డుల నుండి నిర్మించబడింది`],
  [/^(\d+)% of people$/, (m) => `${m[1]}% మంది వ్యక్తులు`],
  [/^across (\d+) kinds of issue$/, (m) => `${m[1]} రకాల సమస్యలలో`],
  [/^([\d,]+) entries · chain intact · filter by who, what and when$/, (m) => `${m[1]} ఎంట్రీలు · గొలుసు చెక్కుచెదరలేదు · ఎవరు, ఏమి, ఎప్పుడు అని ఫిల్టర్ చేయండి`],
  [/^Link at ([\d.]+) or above · steward from ([\d.]+) · tie margin ([\d.]+) · evidence needed ([\d.]+)$/, (m) => `${m[1]} లేదా అంతకంటే ఎక్కువైతే అనుసంధానం · ${m[2]} నుండి స్టీవార్డ్ · సమాన అంతరం ${m[3]} · కావలసిన సాక్ష్యం ${m[4]}`],
  [/^(\d+) fields, each with a visible rule$/, (m) => `${m[1]} ఫీల్డ్‌లు, ప్రతిదానికి కనిపించే నియమం`],
  [/^(\d+) versions? · version (\d+) in use$/, (m) => `${m[1]} వెర్షన్ · వెర్షన్ ${m[2]} వాడుకలో ఉంది`],
  [/^One set for every feed · version (\d+) · set by (.+), (.+)$/, (m) => `ప్రతి ఫీడ్‌కు ఒకే సమితి · వెర్షన్ ${m[1]} · ${m[2]} సెట్ చేశారు, ${tdate(m[3])}`],
  [/^One contact per feed, shown in “What to do” when a check fails · (\d+) still placeholders$/, (m) => `ప్రతి ఫీడ్‌కు ఒక సంప్రదింపు, తనిఖీ విఫలమైనప్పుడు “ఏమి చేయాలి” లో చూపబడుతుంది · ${m[1]} ఇంకా నమూనాలు`],
  [/^Inject: (.+)$/, (m) => `ప్రవేశపెట్టు: ${te[m[1]] || m[1]}`],
  [/^Reason to revoke (.+)$/, (m) => `${m[1]} ను రద్దు చేయడానికి కారణం`],
  [/^(Status of|Where is|Owner of|Save) (.+)$/, (m) => `${te[m[2]] || m[2]}: ${{ 'Status of': 'స్థితి', 'Where is': 'ఎక్కడ ఉంది', 'Owner of': 'యజమాని', Save: 'సేవ్' }[m[1]]}`],
  [/^Step (\d+): (.+)$/, (m) => `దశ ${m[1]}: ${te[m[2]] || m[2]}`],
  [/^(\d+) (\w{3}): ([\d.,%]+)\. Select to see only this day$/, (m) => `${m[1]} ${MONTH[m[2]] || m[2]}: ${m[3]}. ఈ రోజును మాత్రమే చూడటానికి ఎంచుకోండి`],
  [/^Open (.+)$/, (m) => `${m[1]} ను తెరువు`],
]
PATTERNS.push(...MORE)

const UNIT = { minutes: 'నిమిషాలు', hours: 'గంటలు', days: 'రోజులు', 'calendar days': 'క్యాలెండర్ రోజులు', 'working days': 'పని దినాలు', cases: 'కేసులు', percent: 'శాతం' }
PATTERNS.push(
  [/^(\d+) (minutes|hours|days|calendar days|working days|cases|percent)$/, (m) => `${m[1]} ${UNIT[m[2]]}`],
  [/^within (\d+) hours$/, (m) => `${m[1]} గంటలలోపు`],
  [/^Last (\d+) days$/, (m) => `గత ${m[1]} రోజులు`],
  [/^(\d+) to chase$/, (m) => `${m[1]} అనుసరించాలి`],
  [/^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)$/, (m) => `${m[1]} ${MONTH[m[2]]}`],
  [/^([\d,]+) entries$/, (m) => `${m[1]} ఎంట్రీలు`],
  [/^Operator (\d+)$/, (m) => `ఆపరేటర్ ${m[1]}`],
  [/^Demo: (.+)$/, (m) => `డెమో: ${te[m[1]] || m[1]}`],
  [/^Average wait: (.+) Cases at this stage: (.+)$/, (m) => `సగటు నిరీక్షణ: ${shape(m[1]) || m[1]} ఈ దశలో కేసులు: ${m[2]}`],
  [/^UC(\d) (.+)$/, (m) => `UC${m[1]} ${te[m[2]] || ({ 'A death': 'ఒక మరణం', Eligibility: 'అర్హత', Household: 'కుటుంబం', Marriage: 'వివాహం' }[m[2]]) || m[2]}`],
  [/^UC(\d) scenarios$/, (m) => `UC${m[1]} సన్నివేశాలు`],
  [/^Confirm your (district|year of birth|name|address|date of birth) (.+)$/, (m) => `మీ ${({ district: 'జిల్లా', 'year of birth': 'పుట్టిన సంవత్సరం', name: 'పేరు', address: 'చిరునామా', 'date of birth': 'పుట్టిన తేదీ' })[m[1]]} ను నిర్ధారించండి ${m[2]}`],
  [/^The household of (.+) already has housing assistance or another application: check before any benefit is granted$/, (m) => `${m[1]} కుటుంబానికి ఇప్పటికే గృహనిర్మాణ సహాయం లేదా మరొక దరఖాస్తు ఉంది: ఏ ప్రయోజనం మంజూరు చేసే ముందు తనిఖీ చేయండి`],
  [/^The income certificates of (.+) disagree: ask the issuing office to re-check$/, (m) => `${m[1]} ఆదాయ ధృవపత్రాలు విభేదిస్తున్నాయి: జారీ చేసిన కార్యాలయాన్ని మళ్ళీ తనిఖీ చేయమని అడగండి`],
  [/^(.+) is an applicant from another state: route the check by hand$/, (m) => `${m[1]} మరో రాష్ట్రం నుండి వచ్చిన దరఖాస్తుదారు: తనిఖీని చేతితో మళ్ళించండి`],
  [/^(\d+) (?:look-ups); the hourly limit \((\d+)\) was not reached\.$/, (m) => `${m[1]} వెతుకులు; గంటవారీ పరిమితి (${m[2]}) చేరలేదు.`],
)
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
  const t = k && (te[k] || placeTe(k) || shape(k))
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
  const t = te[key(v)] || placeTe(key(v)) || shape(key(v))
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
