import {
  serializeReportForModerator,
  serializeReportForReporter,
  serializeReportForSupplier,
  SerializableReportRecord,
} from './report-serializers'

const SAMPLE_REPORT: SerializableReportRecord = {
  id: '00000000-0000-0000-0000-000000000101',
  reporterId: '00000000-0000-0000-0000-000000000001',
  supplierId: '00000000-0000-0000-0000-000000000201',
  reason: 'FALSE_OR_MISLEADING_INFO',
  description: 'Descrição sensível escrita pelo denunciante com detalhes privados.',
  severity: 'HIGH',
  status: 'AWAITING_RESPONSE',
  assignedToId: '00000000-0000-0000-0000-000000000901',
  dedupeKey: 'deadbeef',
  cooldownUntil: new Date('2026-12-17T12:00:00Z'),
  duplicateOfId: null,
  moderatorSummary: 'Solicitamos esclarecimento sobre origem do lote declarado.',
  resolutionSummary: 'Medida aplicada após verificação externa.',
  supplierNotifiedAt: new Date('2026-12-16T12:00:00Z'),
  submittedAt: new Date('2026-12-16T10:00:00Z'),
  triagedAt: new Date('2026-12-16T11:00:00Z'),
  resolvedAt: null,
  closedAt: null,
  createdAt: new Date('2026-12-16T10:00:00Z'),
  updatedAt: new Date('2026-12-16T12:00:00Z'),
  reporter: {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'reporter@example.com',
    fullName: 'Denunciante Secreto',
  },
  supplier: {
    id: '00000000-0000-0000-0000-000000000201',
    displayName: 'Fornecedor Exemplo Lda',
    status: 'APPROVED',
  },
  evidence: [
    {
      id: '00000000-0000-0000-0000-000000000301',
      description: 'Factura anexa',
      createdAt: new Date('2026-12-16T10:05:00Z'),
      storedFile: {
        id: '00000000-0000-0000-0000-000000000401',
        storageKey: 'secret-uuid-key',
        originalName: 'factura.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        checksumSha256: 'abc123',
      },
    },
  ],
  investigations: [
    {
      id: '00000000-0000-0000-0000-000000000501',
      status: 'OPEN',
      isActive: true,
      summary: 'Nota interna confidencial da moderação.',
      outcome: null,
      openedAt: new Date('2026-12-16T11:30:00Z'),
      pausedAt: null,
      concludedAt: null,
    },
  ],
  responses: [
    {
      id: '00000000-0000-0000-0000-000000000601',
      authorUserId: '00000000-0000-0000-0000-000000000901',
      authorType: 'MODERATOR',
      responseType: 'CLARIFICATION_REQUEST',
      body: 'Esclarecer comprovativo do lote.',
      createdAt: new Date('2026-12-16T12:00:00Z'),
    },
    {
      id: '00000000-0000-0000-0000-000000000602',
      authorUserId: '00000000-0000-0000-0000-000000000901',
      authorType: 'MODERATOR',
      responseType: 'MODERATOR_NOTE',
      body: 'Suspeita interna forte.',
      createdAt: new Date('2026-12-16T12:01:00Z'),
    },
    {
      id: '00000000-0000-0000-0000-000000000603',
      authorUserId: '00000000-0000-0000-0000-000000000701',
      authorType: 'SUPPLIER',
      responseType: 'SUPPLIER_RESPONSE',
      body: 'Resposta comercial do fornecedor.',
      createdAt: new Date('2026-12-16T12:05:00Z'),
    },
  ],
  moderationActions: [
    {
      id: '00000000-0000-0000-0000-000000000801',
      actedById: '00000000-0000-0000-0000-000000000901',
      actionType: 'REQUEST_RESPONSE',
      fromReportStatus: 'UNDER_INVESTIGATION',
      toReportStatus: 'AWAITING_RESPONSE',
      fromSupplierStatus: null,
      toSupplierStatus: null,
      reason: 'Justificação interna confidencial da moderação.',
      createdAt: new Date('2026-12-16T12:00:00Z'),
    },
  ],
}

describe('report-serializers', () => {
  it('sanitizes supplier projection so reporter identity, raw description, evidence, internal action reasons, and internal notes are never leaked', () => {
    const view = serializeReportForSupplier(SAMPLE_REPORT) as Record<string, unknown>
    const serialized = JSON.stringify(view)

    expect(view.reason).toBe('FALSE_OR_MISLEADING_INFO')
    expect(view.moderatorSummary).toBe(
      'Solicitamos esclarecimento sobre origem do lote declarado.',
    )
    expect(view.resolutionSummary).toBe('Medida aplicada após verificação externa.')
    expect(view.hasEvidence).toBe(true)
    expect(view.evidenceCount).toBe(1)
    expect(view.canRespond).toBe(true)
    expect(serialized).not.toContain('reporter@example.com')
    expect(serialized).not.toContain('Denunciante Secreto')
    expect(serialized).not.toContain('00000000-0000-0000-0000-000000000001')
    expect(serialized).not.toContain('Descrição sensível')
    expect(serialized).not.toContain('secret-uuid-key')
    expect(serialized).not.toContain('factura.pdf')
    expect(serialized).not.toContain('Nota interna confidencial')
    expect(serialized).not.toContain('Suspeita interna forte')
    expect(serialized).not.toContain('Justificação interna confidencial')
    expect(serialized).not.toContain('00000000-0000-0000-0000-000000000901')
  })

  it('sanitizes reporter projection to hide internal notes, supplier-directed summaries, internal action reasons, moderator identity, storageKey, and raw supplier replies', () => {
    const view = serializeReportForReporter(SAMPLE_REPORT) as Record<string, unknown>
    const serialized = JSON.stringify(view)

    expect(view.description).toContain('Descrição sensível')
    expect(view.resolutionSummary).toBe('Medida aplicada após verificação externa.')
    expect(view).not.toHaveProperty('moderatorSummary')
    expect(serialized).not.toContain('Solicitamos esclarecimento sobre origem do lote declarado.')
    expect(serialized).not.toContain('Esclarecer comprovativo do lote.')
    expect(serialized).not.toContain('Justificação interna confidencial')
    expect(serialized).not.toContain('secret-uuid-key')
    expect(serialized).not.toContain('Nota interna confidencial')
    expect(serialized).not.toContain('Suspeita interna forte')
    expect(serialized).not.toContain('Resposta comercial do fornecedor')
    expect(serialized).not.toContain('00000000-0000-0000-0000-000000000901')
  })

  it('includes evidence reuse metadata in moderator projection without leaking storageKey', () => {
    const view = serializeReportForModerator(SAMPLE_REPORT, { abc123: 2 })
    expect(view.evidence[0].reusedInOtherReportsCount).toBe(2)
    expect(JSON.stringify(view)).not.toContain('secret-uuid-key')
  })
})
