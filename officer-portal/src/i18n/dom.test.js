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

describe('text with numbers is swapped by shape', () => {
  it('translates the repeated shapes', () => {
    document.body.innerHTML = '<p id="a">Age 42 ≥ 18 (minimum) — SON</p><p id="b">granted 26 · expired 383</p><p id="c">consent granted (1,088)</p>'
    setLang('te'); translateTree(document.body)
    expect(document.getElementById('a').textContent).toContain('వయస్సు 42')
    expect(document.getElementById('b').textContent).toContain('మంజూరైనవి 26')
    expect(document.getElementById('c').textContent).toContain('(1,088)')
    expect(document.getElementById('c').textContent).not.toContain('consent')
    setLang('en')
  })
})

describe('dates and data sentences', () => {
  it('translates dates, death-on-card sentences and rule descriptions', () => {
    document.body.innerHTML = '<p id="a">05 Nov 2026, 07:54 pm</p><p id="b">Death registered (on 2026-05-07) but the member is still ACTIVE on ration card TG-RC-1</p><p id="c">At least 80% of records should carry dob</p><p id="d">Open Approval Child 23ead6F</p>'
    setLang('te'); translateTree(document.body)
    expect(document.getElementById('a').textContent).toContain('నవంబర్')
    expect(document.getElementById('b').textContent).toContain('రేషన్ కార్డు TG-RC-1')
    expect(document.getElementById('c').textContent).toContain('పుట్టిన తేదీ')
    expect(document.getElementById('d').textContent).toContain('తెరువు')
    setLang('en')
  })
})
