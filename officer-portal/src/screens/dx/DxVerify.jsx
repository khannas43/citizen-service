import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mdm } from '../../mdmApi'
import { useMdm } from '../mdm/shared'
import { Tag, OUTCOME, PersonPicker, fmtTime } from './dxShared'
import { PageHeader, Card, DataTable, Banner, Facts, Segmented } from './dxKit'
import { tr, tObj } from '../../i18n/lang'

const PARAM = { limit: ['Income limit (rupees a year)', '200000'], category: ['Category', 'OBC'], years: ['Age in years', '18'] }

const MEANING = tObj({
  ANSWERED: 'The department gets a simple answer: yes or no, or a range such as up to 1 lakh. The answer is valid only for a short time.',
  NO_RECORD: 'Nothing is held about this person. It is not a "no", and for a death it does not mean the person is alive.',
  DENIED_NO_CONSENT: 'The person has not agreed to this purpose. Nothing was looked up.',
  DENIED_POLICY: 'Policy does not allow this department to ask this question for this purpose.',
  CONFLICT: 'Two departments hold different values, so no answer is given.',
  EXPIRED_SOURCE: 'The source certificate is too old for the policy.',
})

const VERDICT = tObj({
  NO_RECORD: 'We hold nothing about this person, so we cannot say yes or no.',
  DENIED_NO_CONSENT: 'We did not look. The person has not agreed to this purpose.',
  DENIED_POLICY: 'We did not look. Policy does not allow this question here.',
  CONFLICT: 'We found two different values, so we give no answer.',
  EXPIRED_SOURCE: 'We found the record, but it is too old to rely on.',
})
const NEXT = tObj({
  ANSWERED: 'Use this answer only for the stated purpose. Nothing else about the person is shared.',
  NO_RECORD: 'Do not treat this as a "no". Ask the person for the record, or check another source.',
  DENIED_NO_CONSENT: 'Ask the person to consent to this purpose, then ask again.',
  DENIED_POLICY: 'Ask for the purpose that fits this department, or ask the administrator.',
  CONFLICT: 'A steward settles the difference. Ask again afterwards.',
  EXPIRED_SOURCE: 'Ask the person to renew the certificate, then ask again.',
})
const GLYPH = { ok: '✓', info: 'i', warn: '!', bad: '✕' }

/** The answer to one question, in plain words: the verdict, what was asked, what was found, what it means and what to do next. */
export function Explain({ r, ctx }) {
  const tone = { ANSWERED: 'ok', CONFLICT: 'bad', NO_RECORD: 'info', EXPIRED_SOURCE: 'warn', DENIED_NO_CONSENT: 'warn', DENIED_POLICY: 'warn' }[r.outcome] ?? 'info'
  const policies = Object.entries(r.policy_versions || {}).filter(([, v]) => v > 1).map(([k, v]) => `${k} v${v}`).join(', ')
  return (
    <Card title={tr('Result')} tone={tone} actions={<Tag map={OUTCOME} value={r.outcome} />} className="dx-result-card">
      <div aria-live="polite">
        <div className={`dxv-verdict tone-${tone}`}>
          <span className="dxv-verdict-icon" aria-hidden="true">{GLYPH[tone]}</span>
          <div>
            {r.outcome === 'ANSWERED'
              ? <p className="dx-big">{String(r.answer).replace(/_/g, ' ')}</p>
              : <strong className="dxv-verdict-t">{VERDICT[r.outcome]}</strong>}
          </div>
        </div>
        {r.outcome === 'ANSWERED' && (
          <Facts items={[['Income band', r.band], ['Valid until', r.valid_until], ['Source', r.source], ['Identity basis', r.identity_basis]]} />
        )}
        {ctx && (
          <>
            <h4 className="dxv-h">{tr('The question asked')}</h4>
            <Facts items={[['Asked by', ctx.dept], ['Purpose', ctx.purpose], ['Question', ctx.question], ['About', ctx.about]]} />
          </>
        )}
        {r.message && <><h4 className="dxv-h">{tr('What we found')}</h4><p className="dxv-text">{r.message}</p></>}
        {MEANING[r.outcome] && <><h4 className="dxv-h">{tr('What this means')}</h4><p className="dxv-meaning">{MEANING[r.outcome]}</p></>}
        {NEXT[r.outcome] && <><h4 className="dxv-h">{tr('What to do next')}</h4><p className="dxv-text">{NEXT[r.outcome]}</p></>}
        <p className="mdm-sub dxv-foot">{tr('Only the outcome is returned. No amount, certificate or document leaves the department.')} {tr('Recorded in the clearing house as entry {ledger_id}{v}.', { ledger_id: r.ledger_id, v: r.consent_id ? `, under consent ${r.consent_id}` : '' })}</p>
        <details className="dxv-details"><summary>{tr('Policy versions used')}</summary><p className="mdm-sub">{policies || 'All at version 1'}</p></details>
      </div>
    </Card>
  )
}

/** Ask a department-style question about a person. The platform answers with an outcome and never hands over the record. */
export default function DxVerify() {
  const nav = useNavigate()
  const { data: purposes } = useMdm('/x/purposes', undefined, [])
  const { data: questions } = useMdm('/x/questions', undefined, [])
  const [tick, setTick] = useState(0)
  const { data: recent } = useMdm('/x/ledger', { kind: 'VERIFY', limit: 25 }, [tick])
  const [requester, setRequester] = useState('education')
  const [purpose, setPurpose] = useState('SCHOLARSHIP_ELIGIBILITY')
  const [question, setQuestion] = useState('INCOME_AT_MOST')
  const [value, setValue] = useState('200000')
  const [person, setPerson] = useState(null)
  const [tokenText, setTokenText] = useState('')
  const [by, setBy] = useState('person')
  const [res, setRes] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState(null)
  const [ctx, setCtx] = useState(null)

  const depts = [...new Map((purposes || []).map((p) => [p.system, p.system_name])).entries()]
  const forDept = (purposes || []).filter((p) => p.system === requester)
  const q = (questions || []).find((x) => x.code === question)
  const paramKey = q?.param

  const pick = async (p) => {
    setPerson(p); setRes(null); setInfo(null)
    try { const x = await mdm(`/x/persons/${p.id}/exchange`); setInfo(x.identity) } catch { setInfo(null) }
  }
  const ask = async () => {
    setBusy(true); setErr(null); setRes(null)
    try {
      const params = paramKey ? { [paramKey]: paramKey === 'category' ? value : Number(value) } : {}
      setCtx({ dept: depts.find(([k]) => k === requester)?.[1] || requester, purpose: forDept.find((p) => p.code === purpose)?.name || purpose, question: q?.label || question, about: by === 'token' ? `Identity reference ${tokenText.trim()}` : `${person?.name} (${person?.mdm_id})` })
      setRes(await mdm('/x/verify', { method: 'POST', body: { requester, purpose, question, params, ...(by === 'token' ? { reference_token: tokenText.trim() } : { person_id: person?.id }) } }))
      setTick((n) => n + 1)
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  const ready = by === 'token' ? tokenText.trim() : person
  const clearAnswer = () => { setRes(null); setErr(null); setCtx(null) }
  const exampleNoRecord = () => {            // UC3 step 10: a death question about someone nobody holds
    setRequester('pension'); setPurpose('PENSION_ELIGIBILITY'); setQuestion('DEATH_REGISTERED')
    setBy('token'); setTokenText('IDR-4F8A2C91D7B3'); setPerson(null); setInfo(null); clearAnswer()
  }
  const resetForm = () => {
    setRequester('education'); setPurpose('SCHOLARSHIP_ELIGIBILITY'); setQuestion('INCOME_AT_MOST'); setValue('200000')
    setBy('person'); setTokenText(''); setPerson(null); setInfo(null); clearAnswer()
  }
  return (
    <div className="mdm-hub">
      <PageHeader icon="🔎" title={tr('Verification queries')} fullSubtitle
        subtitle={tr('A department asks a yes/no or banded question about a person, for a stated purpose. The answer is an outcome with its validity, never the underlying record. The person\'s consent for that purpose is checked first, and every question is logged.')}/>
      <div className="dxv-steps">
        <div className="dxv-step"><span className="dxv-badge" aria-hidden="true">1</span><div><strong>{tr('A department asks')}</strong><span className="dxv-t">{tr('Choose who is asking, for what purpose, and the question.')}</span></div></div>
        <div className="dxv-step"><span className="dxv-badge" aria-hidden="true">2</span><div><strong>{tr('The platform checks')}</strong><span className="dxv-t">{tr('It checks the person\'s consent for that purpose, then the policy, and logs the question.')}</span></div></div>
        <div className="dxv-step"><span className="dxv-badge" aria-hidden="true">3</span><div><strong>{tr('Only an outcome comes back')}</strong><span className="dxv-t">{tr('A yes or no, a band, "No record" or a refusal. Never the underlying record.')}</span></div></div>
      </div>
      <div className="dxk-split">
        <Card title={tr('Ask a question')}>
          <div className="dxk-stackform">
            <div className="dxv-examples">
              <strong>{tr('Try an example')}</strong>
              <button type="button" className="btn-secondary small" onClick={exampleNoRecord}>{tr('A death with no record (UC3 step 10)')}</button>
              <button type="button" className="btn-secondary small" onClick={resetForm}>{tr('Clear the form')}</button>
            </div>
            <h3 className="dxv-section"><span className="dxv-badge" aria-hidden="true">1</span>{tr('Who is asking, and why')}</h3>
            <div className="dxk-form">
              <label className="dxk-field"><span>{tr('Requesting department')}</span>
                <select value={requester} onChange={(e) => { setRequester(e.target.value); const f = (purposes || []).find((p) => p.system === e.target.value); if (f) setPurpose(f.code); setRes(null) }}>
                  {depts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
              <label className="dxk-field"><span>{tr('Purpose')}</span>
                <select value={purpose} onChange={(e) => { setPurpose(e.target.value); setRes(null) }}>
                  {forDept.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select></label>
            </div>
            <hr className="dxk-rule" />
            <h3 className="dxv-section"><span className="dxv-badge" aria-hidden="true">2</span>{tr('What is asked')}</h3>
            <div className="dxk-form">
              <label className="dxk-field wide"><span>{tr('Question')}</span>
                <select value={question} onChange={(e) => { setQuestion(e.target.value); setRes(null) }}>
                  {(questions || []).map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}</select></label>
              {paramKey && <label className="dxk-field"><span>{PARAM[paramKey]?.[0]}</span><input value={value} onChange={(e) => setValue(e.target.value)} /></label>}
            </div>
            <hr className="dxk-rule" />
            <h3 className="dxv-section"><span className="dxv-badge" aria-hidden="true">3</span>{tr('About whom')}</h3>
            <div className="dxk-field">
              <div role="radiogroup" aria-label={tr('How to identify the person')} className="dxk-checks">
                <label className="dxk-check"><input type="radio" checked={by === 'person'} onChange={() => setBy('person')} /> {tr('Pick a person')}</label>
                <label className="dxk-check"><input type="radio" checked={by === 'token'} onChange={() => setBy('token')} /> {tr('Use an identity reference token')}</label>
              </div></div>
            {by === 'person' ? (
              <>
                <PersonPicker onPick={pick} />
                {person && (
                  <Banner><strong>{person.name}</strong> <span className="mdm-sub">{person.mdm_id}</span>
                    {info?.linked ? <> {tr('· identity reference')} <code>{info.tokens[0].token}</code></> : ' · no identity reference linked'}</Banner>
                )}
              </>
            ) : (
              <>
                <label className="dxk-field"><span>{tr('Identity reference token')}</span><input value={tokenText} onChange={(e) => setTokenText(e.target.value)} placeholder={tr('IDR-…')} /></label>
                <p className="dxv-note">{tr('A token that nobody holds, such as IDR-4F8A2C91D7B3, gives the answer "No record".')}</p>
              </>
            )}
            <div className="dxk-actions">
              <button type="button" className="btn-primary" disabled={busy || !ready} onClick={ask}>{tr('Ask')}</button>
              {err && <span className="mdm-error" role="alert">{err}</span>}
            </div>
          </div>
        </Card>
        <div className="mdm-stack">
          {!res && <Card><div className="dxk-empty"><span className="dxk-empty-icon" aria-hidden="true">🔎</span><strong>{tr('No answer yet')}</strong><span>{tr('Fill in the question and press Ask. Only the outcome comes back.')}</span></div></Card>}
          {res && <Explain r={res} ctx={ctx} />}
          {res?.outcome === 'DENIED_NO_CONSENT' && person && (
            <Banner tone="warn">{tr('Nothing was looked up. To continue, the person must consent to this purpose.')}{' '}
              <button type="button" className="btn-secondary small" onClick={() => nav(`/dx/consent?person=${person.id}&purpose=${purpose}`)}>{tr('Record their consent')}</button></Banner>
          )}
          <Card title={tr('What the answers mean')}>
            <ul className="dxv-legend">
              {['ANSWERED', 'NO_RECORD', 'DENIED_NO_CONSENT', 'DENIED_POLICY', 'CONFLICT', 'EXPIRED_SOURCE'].map((k) => (
                <li key={k}><span><Tag map={OUTCOME} value={k} /></span><span>{MEANING[k]}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <Card title={tr('Recent questions')} flush>
        <DataTable rows={recent?.items || []} pageSize={8} pageSizes={[8, 25]} empty={tr('No questions asked yet')}
          search={{ placeholder: 'Search recent questions', text: (r) => `${r.requester} ${r.person_name || ''} ${r.question} ${r.outcome}` }}
          columns={[
            { key: 'ts', label: 'When', sort: true, render: (r) => <span className="dxk-muted">{fmtTime(r.ts)}</span> },
            { key: 'requester', label: 'Department', sort: true },
            { key: 'question', label: 'Question', render: (r) => (questions || []).find((x) => x.code === r.question)?.label || r.question },
            { key: 'person_name', label: 'About', sort: true, render: (r) => r.person_name || '—' },
            { key: 'outcome', label: 'Outcome', render: (r) => <Tag map={OUTCOME} value={r.outcome} /> },
          ]} />
      </Card>
    </div>
  )
}
