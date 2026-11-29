import { describe, it, expect } from 'vitest'
import { plainExplanation } from './BeneficiaryDashboard'

describe('plainExplanation', () => {
  it('explains an identified student from the record and never claims she qualifies', () => {
    const t = plainExplanation({ personName: 'Harika Reddy', schemeName: 'Higher Education Scholarship (turning 18)', status: 'IDENTIFIED', eligibilityReason: 'Income certificate expired. The student is asked to renew it with Revenue.', age: 17, caste: 'OBC' })
    expect(t).toContain('Harika Reddy is identified for Higher Education Scholarship (turning 18)')
    expect(t).toContain('Income certificate expired.')
    expect(t).toContain('Recorded details: age 17, OBC category.')
    expect(t).toContain('Nobody is enrolled automatically')
    expect(t).not.toMatch(/qualifies/i)
  })
  it('says a removed person has been removed, with the reason', () => {
    const t = plainExplanation({ personName: 'Kavya Muthyala', schemeName: 'Scholarship', status: 'REMOVED', removalReason: 'Withdrawn by the applicant' })
    expect(t).toContain('Kavya Muthyala has been removed from Scholarship.')
    expect(t).toContain('Withdrawn by the applicant.')
  })
  it('copes with a record that has almost nothing', () => {
    expect(plainExplanation({ status: 'ACTIVE' })).toBe('This person is receiving the scheme.')
  })
})
