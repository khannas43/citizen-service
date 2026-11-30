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
  const t = k && te[k]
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
  const t = te[key(v)]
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
