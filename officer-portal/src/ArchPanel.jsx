import { useState } from 'react'
import ArchDataFlow from './ArchDataFlow'
import './ArchPanel.css'

function ArchCard({ className, title, subtitle, rows, badges, live }) {
  return (
    <div className={`arch-card ${className}`}>
      <div className="arch-card-title">{title}</div>
      {subtitle && <div className="arch-card-sub">{subtitle}</div>}
      {live != null && (
        <div className="arch-card-row arch-card-live">
          <span className="arch-live-dot" />
          {live}
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="arch-card-rows">
          {rows.map((row) => (
            <div key={row} className="arch-card-row">
              <span className="arch-row-bullet">•</span>
              {row}
            </div>
          ))}
        </div>
      )}
      {badges && badges.length > 0 && (
        <div className="arch-badge-row">
          {badges.map((b) => (
            <span key={b} className="arch-badge">{b}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function ArchConnector({ label }) {
  return (
    <div className="arch-connector">
      <span>{label}</span>
    </div>
  )
}

export default function ArchPanel({ open, onClose }) {
  const [tab, setTab] = useState('arch')

  if (!open) return null

  return (
    <>
      <div className="arch-backdrop" onClick={onClose} aria-hidden="true" />

      <aside className={`arch-panel arch-panel-overlay dg-slide-right${tab === 'flow' ? ' wide' : ''}`}>
        <div className="arch-panel-header">
          <span className="arch-panel-title">Citizen Services Platform Architecture</span>
          <button type="button" className="arch-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="arch-tabs" role="tablist" aria-label="Architecture views">
          <button type="button" role="tab" aria-selected={tab === 'arch'} className={`arch-tab${tab === 'arch' ? ' active' : ''}`} onClick={() => setTab('arch')}>Architecture</button>
          <button type="button" role="tab" aria-selected={tab === 'flow'} className={`arch-tab${tab === 'flow' ? ' active' : ''}`} onClick={() => setTab('flow')}>Data flow</button>
        </div>

        {tab === 'flow' && <div className="arch-panel-body"><ArchDataFlow /></div>}
        {tab === 'arch' && <div className="arch-panel-body">
          <div className="arch-tier">
            <div className="arch-tier-label">Screens</div>
            <div className="arch-tier-cards arch-tier-cards-3">
              <ArchCard
                className="arch-card-citizen"
                title="📱 Citizen Portal"
                rows={['React 19 · Nginx', 'English and Telugu (about 1,280 text lines)', 'NodePort 31174']}
              />
              <ArchCard
                className="arch-card-officer"
                title="🖥 Officer Portal"
                rows={['React 19 · Nginx', 'English and Telugu', 'NodePort 31173', '🗺 Leaflet 1.9 — state choropleth map']}
              />
              <ArchCard
                className="arch-card-citizen"
                title="👪 Family Portal"
                rows={['React · Nginx', 'NodePort 31175']}
              />
            </div>
          </div>

          <ArchConnector label="HTTPS / NodePort" />

          <div className="arch-tier">
            <div className="arch-tier-label">Sign-in and access</div>
            <div className="arch-tier-cards">
              <ArchCard
                className="arch-card-officer"
                title="🔐 Keycloak 24"
                rows={['10 roles: senior management, department admin, scheme department, data entry, IT admin, PDS, health, revenue, talati and more', 'JWT tokens checked by every service']}
              />
              <ArchCard
                className="arch-card-citizen"
                title="📲 Auth service"
                rows={['Citizen sign-in with an Aadhaar reference and a one-time code', 'Looks the person up in the family registry']}
              />
            </div>
          </div>

          <div className="arch-tier">
            <div className="arch-tier-label">Data Exchange and master data (the core of this demo)</div>
            <div className="arch-tier-cards">
              <ArchCard
                className="arch-card-scheme"
                title="🧭 Master data service (mdm-service)"
                subtitle="Python 3.12 · FastAPI · port 8100 · behind the portal proxy"
                rows={[
                  '11 department feeds checked on arrival (Great Expectations) and matched to one person (RapidFuzz)',
                  'Chosen value per field with its rule; lineage; people, households, relationships',
                  'Life events, proposals, consent, delivery, notices, discrepancies',
                  'Verification answers, policy, retention, clearing-house ledger, hash-chained audit',
                  'Scenario runner and evidence pack',
                ]}
                badges={['UC1 Know the person', 'UC2 Birth', 'UC3 Death', 'UC4 Eligibility', 'UC5 Household', 'UC6 Marriage']}
              />
              <ArchCard
                className="arch-card-ai"
                title="🌐 Translation service"
                subtitle="Python · port 8200"
                rows={['Telugu for free text from departments', 'Reviewed lines are shown plainly; machine lines are marked']}
              />
            </div>
          </div>

          <ArchConnector label="REST · JSON" />

          <div className="arch-tier">
            <div className="arch-tier-label">Citizen and scheme services</div>
            <div className="arch-tier-cards arch-tier-cards-3">
              <ArchCard className="arch-card-flowable" title="👪 Family registry" rows={['family-registry-service', 'About 1,000 demo families', 'About 4,500 people']} />
              <ArchCard className="arch-card-flowable" title="🧾 Family member change" rows={['family-member-service']} />
              <ArchCard className="arch-card-scheme" title="🎯 Scheme engine" rows={['scheme-engine-service', 'Rules-based eligibility', 'About 5,400 beneficiaries identified']} />
              <ArchCard className="arch-card-scheme" title="📄 Scheme applications" rows={['scheme-application-service']} />
              <ArchCard className="arch-card-digit" title="📣 Grievances" rows={['grievance-service']} />
              <ArchCard className="arch-card-digit" title="🔔 Notifications" rows={['notifications-service']} />
              <ArchCard className="arch-card-superset" title="💰 Expenditure integrity" rows={['expenditure-integrity-service', 'Port 8092']} />
              <ArchCard className="arch-card-ai" title="💬 Chat assistant" rows={['chatbot-service', 'NodePort 31188']} />
            </div>
          </div>

          <ArchConnector label="psycopg · JDBC" />

          <div className="arch-tier">
            <div className="arch-tier-label">Data layer</div>
            <div className="arch-tier-cards">
              <ArchCard
                className="arch-card-postgres"
                title="🗄 PostgreSQL 16"
                subtitle="Database citizen_db · image includes pgvector"
                rows={[
                  '16 schemas, one per service, including mdm',
                  'Master data: about 6,300 people built from about 17,600 department records',
                  'Row-level security policies on the shared tables',
                  'The pgvector extension is not switched on in this database',
                ]}
              />
            </div>
          </div>

          <div className="arch-tier">
            <div className="arch-tier-label">Wider platform (runs separately in the egov namespace)</div>
            <div className="arch-tier-cards arch-tier-cards-3">
              <ArchCard className="arch-card-flowable" title="⚙ Flowable BPM" rows={['Caste certificate, pension, family member change, marriage']} badges={['Not used by the Data Exchange screens']} />
              <ArchCard className="arch-card-digit" title="⚙ DIGIT workflow" rows={['egov-workflow-v2', 'Marriage certificate']} badges={['Not used by the Data Exchange screens']} />
              <ArchCard className="arch-card-valkey" title="⚡ Kafka and Redis" rows={['Kafka event bus', 'Redis for rate limiting and sessions']} badges={['Not used by the Data Exchange screens']} />
              <ArchCard className="arch-card-ai" title="🤖 AI intelligence service" rows={['FastAPI · Gemma 4 (8B) explanations', 'Semantic search, LightGBM and SHAP SLA prediction']} />
              <ArchCard className="arch-card-superset" title="📊 Apache Superset 3.1" rows={['Welfare Pulse and Scheme Performance dashboards']} />
            </div>
          </div>

          <div className="arch-footer">
            K3s (arm64) in Rancher Desktop on one laptop · the demo stack runs in the citizen namespace; an older full stack runs beside it in the egov namespace
          </div>
        </div>}
      </aside>
    </>
  )
}
