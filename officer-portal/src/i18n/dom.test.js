import { describe, it, expect, beforeEach } from 'vitest'
import { translateTree } from './dom'
import { setLang } from './lang'
import te from './te'

describe('plain English text is swapped for Telugu when Telugu is on', () => {
  beforeEach(() => { document.body.innerHTML = ''; setLang('en') })
  it('translates exact text and attributes, keeps the rest, and restores English', () => {
    const k = Object.keys(te).find((s) => /^[A-Z][a-z]+$/.test(s) && s.length > 5)
    document.body.innerHTML = `<p id="a"> ${k} </p><p id="b">${k} 12 left</p><input id="c" placeholder="${k}">`
    setLang('te'); translateTree(document.body)
    expect(document.getElementById('a').textContent.trim()).toBe(te[k])
    expect(document.getElementById('b').textContent).toBe(`${k} 12 left`)
    expect(document.getElementById('c').getAttribute('placeholder')).toBe(te[k])
    setLang('en'); translateTree(document.body)
    expect(document.getElementById('a').textContent.trim()).toBe(k)
    expect(document.getElementById('c').getAttribute('placeholder')).toBe(k)
  })
})
