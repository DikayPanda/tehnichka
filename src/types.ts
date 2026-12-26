export type RecordKind = 'maintenance' | 'repair' | 'tires' | 'inspection' | 'other'

export interface Vehicle {
  id: string
  ownerId?: string
  make: string
  model: string
  generation?: string
  modelYear?: number
  vin?: string
  currentMileage?: number
  photoPath?: string
  photoUrl?: string
  createdAt: string
}

export interface Part {
  id: string
  name: string
  manufacturer?: string
  partNumber?: string
  quantity?: number
  unitCost?: number
}

export interface Attachment {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  storagePath?: string
  createdAt: string
}

export interface ServiceRecord {
  id: string
  vehicleId: string
  ownerId?: string
  kind: RecordKind
  title: string
  serviceDate: string
  mileage?: number
  description: string
  workshop?: string
  totalCost?: number
  notes?: string
  parts: Part[]
  attachments: Attachment[]
  createdAt: string
  updatedAt: string
}

export interface AuditEvent {
  id: string
  serviceRecordId: string
  action: string
  beforeData?: Record<string, unknown> | null
  afterData?: Record<string, unknown> | null
  occurredAt: string
}

export interface VehicleDraft {
  make: string
  model: string
  generation?: string
  modelYear?: number
  vin?: string
  currentMileage?: number
  photoFile?: File
}

export interface ServiceRecordDraft {
  id?: string
  vehicleId: string
  kind: RecordKind
  title: string
  serviceDate: string
  mileage?: number
  description: string
  workshop?: string
  totalCost?: number
  notes?: string
  parts: Array<Omit<Part, 'id'>>
}

export const RECORD_KIND_LABELS: Record<RecordKind, string> = {
  maintenance: 'ТО',
  repair: 'Ремонт',
  tires: 'Шины',
  inspection: 'Диагностика',
  other: 'Другое',
}
