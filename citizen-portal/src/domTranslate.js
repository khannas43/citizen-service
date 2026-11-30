import i18n from './i18n'
import en from './locales/en.json'
import te from './locales/te.json'
import { isLocal } from './lang'

// Some text reaches the screen in English from the server or from older code (a card title, a scheme name, a sort option).
// When Telugu is on, any text that equals an English line in the locale files, or one of the extras below, is swapped for its Telugu line.
// Text with a name or number inside is left as it is. Switching language restores the English.
const flat = (o, p = '', out = {}) => { Object.entries(o).forEach(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`, out) : (out[`${p}${k}`] = v))); return out }
const E = flat(en); const T = flat(te)
const MAP = {}
Object.keys(E).forEach((k) => { if (typeof E[k] === 'string' && typeof T[k] === 'string' && E[k] !== T[k] && E[k].length > 2 && !E[k].includes('{{')) MAP[E[k]] = T[k] })
Object.assign(MAP, {
  'Your name is recorded differently by two departments': 'మీ పేరు రెండు శాఖలలో వేర్వేరుగా నమోదై ఉంది',
  'Your date of birth is recorded differently by two departments': 'మీ పుట్టిన తేదీ రెండు శాఖలలో వేర్వేరుగా నమోదై ఉంది',
  'Your address is recorded differently by two departments': 'మీ చిరునామా రెండు శాఖలలో వేర్వేరుగా నమోదై ఉంది',
  'Higher Education Scholarship (turning 18)': 'ఉన్నత విద్య స్కాలర్‌షిప్ (18 ఏళ్ళు నిండినప్పుడు)',
  'Old Age Pension (family review)': 'వృద్ధాప్య పెన్షన్ (కుటుంబ సమీక్ష)',
  'Date Filed (newest first)': 'దాఖలు చేసిన తేదీ (కొత్తవి ముందు)', 'Date Filed (oldest first)': 'దాఖలు చేసిన తేదీ (పాతవి ముందు)',
  'Priority (urgent first)': 'ప్రాధాన్యత (అత్యవసరం ముందు)', 'Priority (low first)': 'ప్రాధాన్యత (తక్కువ ముందు)',
  'Civil supplies (PDS)': 'పౌర సరఫరాలు (PDS)', 'Electricity distribution': 'విద్యుత్ పంపిణీ', 'Water supply board': 'నీటి సరఫరా బోర్డు', 'Ration (civil supplies)': 'రేషన్ (పౌర సరఫరాలు)',
  'Sample data for demonstration. Schemes, tariffs and amounts are illustrative.': 'ప్రదర్శన కోసం నమూనా డేటా. పథకాలు, టారిఫ్‌లు, మొత్తాలు ఉదాహరణాత్మకమైనవి.',
  'Chat assistant': 'చాట్ సహాయకుడు', 'Zoom out': 'చిన్నదిగా చూపు', 'Zoom in': 'పెద్దదిగా చూపు',
})
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']
const texts = new WeakMap(); const attrs = new WeakMap()
const key = (s) => s.replace(/\s+/g, ' ').trim()
const on = () => isLocal(i18n.language)

function text(node) {
  const raw = node.nodeValue; const rec = texts.get(node)
  if (!on()) { if (rec && raw === rec.te) node.nodeValue = rec.en; texts.delete(node); return }
  if (rec && raw === rec.te) return
  const t = MAP[key(raw)]
  if (!t) { texts.delete(node); return }
  const val = raw.match(/^\s*/)[0] + t + raw.match(/\s*$/)[0]
  texts.set(node, { en: raw, te: val }); node.nodeValue = val
}
function attr(el, name) {
  const v = el.getAttribute(name); if (v === null) return
  const all = attrs.get(el) || {}; const rec = all[name]
  if (!on()) { if (rec && v === rec.te) el.setAttribute(name, rec.en); delete all[name]; return }
  if (rec && v === rec.te) return
  const t = MAP[key(v)]
  if (!t) { delete all[name]; return }
  all[name] = { en: v, te: t }; attrs.set(el, all); el.setAttribute(name, t)
}
export function translateTree(root) {
  if (!root) return
  if (root.nodeType === 3) { if (!['SCRIPT', 'STYLE', 'TEXTAREA'].includes(root.parentNode?.nodeName)) text(root); return }
  if (root.nodeType !== 1 || ['SCRIPT', 'STYLE', 'TEXTAREA'].includes(root.nodeName) || root.isContentEditable) return
  ATTRS.forEach((a) => root.hasAttribute?.(a) && attr(root, a))
  root.childNodes.forEach(translateTree)
}
export function startDomTranslation() {
  if (typeof MutationObserver === 'undefined') return
  const run = () => translateTree(document.body)
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(translateTree)
      else if (m.type === 'characterData') translateTree(m.target)
      else if (m.type === 'attributes') attr(m.target, m.attributeName)
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  i18n.on('languageChanged', () => setTimeout(run, 50))
  run()
}
