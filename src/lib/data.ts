import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuditEvent, Attachment, Part, ServiceRecord, ServiceRecordDraft, Vehicle, VehicleDraft } from '../types'

const BUCKET = 'service-documents'

function mapVehicle(row: Record<string, unknown>): Vehicle {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    make: String(row.make),
    model: String(row.model),
    generation: (row.generation as string | null) ?? undefined,
    modelYear: (row.model_year as number | null) ?? undefined,
    vin: (row.vin as string | null) ?? undefined,
    currentMileage: (row.current_mileage as number | null) ?? undefined,
    photoPath: (row.photo_path as string | null) ?? undefined,
    createdAt: String(row.created_at),
  }
}

function mapPart(row: Record<string, unknown>): Part {
  return {
    id: String(row.id),
    name: String(row.name),
    manufacturer: (row.manufacturer as string | null) ?? undefined,
    partNumber: (row.part_number as string | null) ?? undefined,
    quantity: (row.quantity as number | null) ?? undefined,
    unitCost: (row.unit_cost as number | null) ?? undefined,
  }
}

function mapAttachment(row: Record<string, unknown>): Attachment {
  return {
    id: String(row.id),
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    storagePath: String(row.storage_path),
    createdAt: String(row.created_at),
  }
}

function mapRecord(row: Record<string, unknown>, parts: Part[], attachments: Attachment[]): ServiceRecord {
  return {
    id: String(row.id),
    vehicleId: String(row.vehicle_id),
    ownerId: String(row.owner_id),
    kind: row.kind as ServiceRecord['kind'],
    title: String(row.title),
    serviceDate: String(row.service_date),
    mileage: (row.mileage as number | null) ?? undefined,
    description: String(row.description),
    workshop: (row.workshop as string | null) ?? undefined,
    totalCost: (row.total_cost as number | null) ?? undefined,
    notes: (row.notes as string | null) ?? undefined,
    parts,
    attachments,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

function expectData<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  if (result.data === null) throw new Error('Сервис не вернул данные.')
  return result.data
}

export async function fetchGarage(client: SupabaseClient): Promise<{ vehicles: Vehicle[]; records: ServiceRecord[] }> {
  const vehicleRows = expectData(
    await client.from('vehicles').select('*').order('created_at', { ascending: false }),
  ) as Record<string, unknown>[]
  const vehicles = await Promise.all(vehicleRows.map(async (row) => {
    const vehicle = mapVehicle(row)
    if (vehicle.photoPath) {
      const signed = await client.storage.from(BUCKET).createSignedUrl(vehicle.photoPath, 60 * 60)
      if (!signed.error) vehicle.photoUrl = signed.data.signedUrl
    }
    return vehicle
  }))
  if (vehicles.length === 0) return { vehicles, records: [] }

  const recordRows = expectData(
    await client
      .from('service_records')
      .select('*')
      .in('vehicle_id', vehicles.map((vehicle) => vehicle.id))
      .is('deleted_at', null)
      .order('service_date', { ascending: false }),
  ) as Record<string, unknown>[]
  if (recordRows.length === 0) return { vehicles, records: [] }

  const recordIds = recordRows.map((row) => String(row.id))
  const [partResult, attachmentResult] = await Promise.all([
    client.from('service_parts').select('*').in('service_record_id', recordIds).order('created_at'),
    client.from('service_attachments').select('*').in('service_record_id', recordIds).order('created_at'),
  ])
  const partRows = expectData(partResult) as Record<string, unknown>[]
  const attachmentRows = expectData(attachmentResult) as Record<string, unknown>[]

  const records = recordRows.map((row) => {
    const id = String(row.id)
    return mapRecord(
      row,
      partRows.filter((part) => String(part.service_record_id) === id).map(mapPart),
      attachmentRows.filter((attachment) => String(attachment.service_record_id) === id).map(mapAttachment),
    )
  })
  return { vehicles, records }
}

export async function saveVehicle(client: SupabaseClient, ownerId: string, draft: VehicleDraft, id?: string) {
  const row = {
    owner_id: ownerId,
    make: draft.make,
    model: draft.model,
    generation: draft.generation || null,
    model_year: draft.modelYear ?? null,
    vin: draft.vin?.trim() || null,
    current_mileage: draft.currentMileage ?? null,
    updated_at: new Date().toISOString(),
  }
  const query = id
    ? client.from('vehicles').update(row).eq('id', id).select().single()
    : client.from('vehicles').insert(row).select().single()
  let saved = expectData(await query) as Record<string, unknown>
  if (draft.photoFile) {
    const file = draft.photoFile
    if (!file.type.startsWith('image/')) throw new Error('Для фото автомобиля выберите файл изображения.')
    if (file.size > 10 * 1024 * 1024) throw new Error('Фото должно быть меньше 10 МБ.')
    const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const vehicleId = String(saved.id)
    const path = `${ownerId}/${vehicleId}/profile/${crypto.randomUUID()}.${extension}`
    const upload = await client.storage.from(BUCKET).upload(path, file, { cacheControl: '3600', contentType: file.type, upsert: false })
    if (upload.error) throw new Error(upload.error.message)
    const updated = await client.from('vehicles').update({ photo_path: path }).eq('id', vehicleId).select().single()
    if (updated.error) {
      await client.storage.from(BUCKET).remove([path])
      throw new Error(updated.error.message)
    }
    saved = updated.data as Record<string, unknown>
  }
  const vehicle = mapVehicle(saved)
  if (vehicle.photoPath) {
    const signed = await client.storage.from(BUCKET).createSignedUrl(vehicle.photoPath, 60 * 60)
    if (!signed.error) vehicle.photoUrl = signed.data.signedUrl
  }
  return vehicle
}

export async function saveServiceRecord(
  client: SupabaseClient,
  ownerId: string,
  draft: ServiceRecordDraft,
  files: File[] = [],
): Promise<{ attachmentErrors: string[] }> {
  const baseRow = {
    owner_id: ownerId,
    vehicle_id: draft.vehicleId,
    kind: draft.kind,
    title: draft.title.trim(),
    service_date: draft.serviceDate,
    mileage: draft.mileage ?? null,
    description: draft.description.trim(),
    workshop: draft.workshop?.trim() || null,
    total_cost: draft.totalCost ?? null,
    notes: draft.notes?.trim() || null,
    updated_at: new Date().toISOString(),
  }
  const recordQuery = draft.id
    ? client.from('service_records').update(baseRow).eq('id', draft.id).select().single()
    : client.from('service_records').insert(baseRow).select().single()
  const record = expectData(await recordQuery) as Record<string, unknown>
  const recordId = String(record.id)

  if (draft.id) {
    const deleteResult = await client.from('service_parts').delete().eq('service_record_id', recordId)
    if (deleteResult.error) throw new Error(deleteResult.error.message)
  }
  if (draft.parts.length > 0) {
    const partRows = draft.parts
      .filter((part) => part.name.trim())
      .map((part) => ({
        owner_id: ownerId,
        service_record_id: recordId,
        name: part.name.trim(),
        manufacturer: part.manufacturer?.trim() || null,
        part_number: part.partNumber?.trim() || null,
        quantity: part.quantity ?? null,
        unit_cost: part.unitCost ?? null,
      }))
    if (partRows.length > 0) {
      const partResult = await client.from('service_parts').insert(partRows)
      if (partResult.error) throw new Error(partResult.error.message)
    }
  }

  const attachmentErrors: string[] = []
  for (const file of files) {
    const safeName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(-100) || 'document'
    const extension = file.name.split('.').pop()?.toLowerCase()
    const inferredType = extension === 'pdf' ? 'application/pdf'
      : extension === 'png' ? 'image/png'
        : extension === 'webp' ? 'image/webp'
          : extension === 'heic' ? 'image/heic'
            : extension === 'heif' ? 'image/heif'
              : 'image/jpeg'
    const contentType = file.type || inferredType
    const path = `${ownerId}/${draft.vehicleId}/${recordId}/${crypto.randomUUID()}-${safeName}`
    const uploadResult = await client.storage.from(BUCKET).upload(path, file, {
      cacheControl: '3600',
      contentType,
      upsert: false,
    })
    if (uploadResult.error) {
      attachmentErrors.push(`${file.name}: ${uploadResult.error.message}`)
      continue
    }
    const metadataResult = await client.from('service_attachments').insert({
      owner_id: ownerId,
      service_record_id: recordId,
      storage_path: path,
      file_name: file.name,
      mime_type: contentType,
      size_bytes: file.size,
    })
    if (metadataResult.error) {
      await client.storage.from(BUCKET).remove([path])
      attachmentErrors.push(`${file.name}: ${metadataResult.error.message}`)
    }
  }
  return { attachmentErrors }
}

export async function deleteServiceRecord(client: SupabaseClient, recordId: string) {
  const result = await client
    .from('service_records')
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', recordId)
  if (result.error) throw new Error(result.error.message)
}

export async function getAttachmentUrl(client: SupabaseClient, attachment: Attachment) {
  if (!attachment.storagePath) return null
  const result = await client.storage.from(BUCKET).createSignedUrl(attachment.storagePath, 60 * 10)
  if (result.error) throw new Error(result.error.message)
  return result.data.signedUrl
}

export async function fetchRecordHistory(client: SupabaseClient, recordId: string): Promise<AuditEvent[]> {
  const result = await client
    .from('audit_events')
    .select('id, service_record_id, action, before_data, after_data, occurred_at')
    .eq('service_record_id', recordId)
    .order('occurred_at', { ascending: false })
  const rows = expectData(result) as Record<string, unknown>[]
  return rows.map((row) => ({
    id: String(row.id),
    serviceRecordId: String(row.service_record_id),
    action: String(row.action),
    beforeData: (row.before_data as Record<string, unknown> | null) ?? null,
    afterData: (row.after_data as Record<string, unknown> | null) ?? null,
    occurredAt: String(row.occurred_at),
  }))
}
