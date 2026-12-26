import { useRef, useState } from 'react'
import { FilePlus2, Plus, Trash2, Upload, X } from 'lucide-react'
import { RECORD_KIND_LABELS, type Part, type ServiceRecord, type ServiceRecordDraft, type Vehicle } from '../types'

const TODAY = new Date().toISOString().slice(0, 10)

interface RecordModalProps {
  vehicle: Vehicle
  record?: ServiceRecord | null
  onClose: () => void
  onSave: (draft: ServiceRecordDraft, files: File[]) => Promise<void>
}

type PartDraft = Omit<Part, 'id'> & { id: string }

function localId() {
  return crypto.randomUUID()
}

export default function RecordModal({ vehicle, record, onClose, onSave }: RecordModalProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<ServiceRecord['kind']>(record?.kind ?? 'maintenance')
  const [title, setTitle] = useState(record?.title ?? '')
  const [serviceDate, setServiceDate] = useState(record?.serviceDate ?? TODAY)
  const [mileage, setMileage] = useState(record?.mileage?.toString() ?? '')
  const [description, setDescription] = useState(record?.description ?? '')
  const [workshop, setWorkshop] = useState(record?.workshop ?? '')
  const [totalCost, setTotalCost] = useState(record?.totalCost?.toString() ?? '')
  const [notes, setNotes] = useState(record?.notes ?? '')
  const [parts, setParts] = useState<PartDraft[]>(record?.parts.map((part) => ({ ...part })) ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function addFiles(fileList: FileList | null) {
    if (!fileList) return
    const accepted: File[] = []
    const warnings: string[] = []
    Array.from(fileList).forEach((file) => {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
      const extension = file.name.split('.').pop()?.toLowerCase()
      const validExtension = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'pdf'].includes(extension ?? '')
      const validType = validTypes.includes(file.type.toLowerCase()) || (!file.type && validExtension)
      if (!validType) warnings.push(`${file.name}: выберите фото или PDF.`)
      else if (file.size > 10 * 1024 * 1024) warnings.push(`${file.name}: размер больше 10 МБ.`)
      else accepted.push(file)
    })
    setFiles((current) => [...current, ...accepted])
    setError(warnings.join(' '))
  }

  function updatePart(id: string, key: keyof PartDraft, value: string) {
    setParts((current) => current.map((part) => {
      if (part.id !== id) return part
      if (key === 'quantity' || key === 'unitCost') return { ...part, [key]: value ? Number(value) : undefined }
      return { ...part, [key]: value }
    }))
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await onSave({
        id: record?.id,
        vehicleId: vehicle.id,
        kind,
        title: title.trim(),
        serviceDate,
        mileage: mileage ? Number(mileage) : undefined,
        description: description.trim(),
        workshop: workshop.trim() || undefined,
        totalCost: totalCost ? Number(totalCost) : undefined,
        notes: notes.trim() || undefined,
        parts: parts.map(({ id: _id, ...part }) => part),
      }, files)
      onClose()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не получилось сохранить запись.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal record-modal" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
        <div className="modal-head">
          <div className="modal-title-icon lime"><FilePlus2 size={19} /></div>
          <div><span className="eyebrow">{vehicle.make} {vehicle.model} · {vehicle.modelYear ?? 'ГОД НЕ УКАЗАН'}</span><h2 id="record-modal-title">{record ? 'Изменить запись' : 'Новая запись'}</h2></div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X size={20} /></button>
        </div>
        <p className="modal-intro">Запишите, что сделали, и добавьте документы, пока они под рукой.</p>

        <form className="modal-form" onSubmit={submit}>
          <div className="form-grid two-col">
            <label className="form-field"><span>Тип события <b>*</b></span><select value={kind} onChange={(event) => setKind(event.target.value as ServiceRecord['kind'])}>{Object.entries(RECORD_KIND_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
            <label className="form-field"><span>Название записи <b>*</b></span><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Например, плановое ТО" required maxLength={120} /></label>
            <label className="form-field"><span>Дата работ <b>*</b></span><input type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} required /></label>
            <label className="form-field"><span>Пробег на момент работ <small>необязательно</small></span><div className="unit-input"><input type="number" min="0" inputMode="numeric" value={mileage} onChange={(event) => setMileage(event.target.value)} placeholder="87 420" /><span>км</span></div></label>
            <label className="form-field full-span"><span>Что сделано <b>*</b></span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Замена масла, масляного фильтра и проверка подвески" required maxLength={3000} /></label>
            <label className="form-field"><span>Сервис или мастер <small>необязательно</small></span><input value={workshop} onChange={(event) => setWorkshop(event.target.value)} placeholder="Название сервиса" /></label>
            <label className="form-field"><span>Стоимость <small>необязательно</small></span><div className="unit-input"><input type="number" min="0" step="0.01" inputMode="decimal" value={totalCost} onChange={(event) => setTotalCost(event.target.value)} placeholder="0" /><span>₽</span></div></label>
          </div>

          <div className="form-section-title"><div><span className="eyebrow">КОМПЛЕКТАЦИЯ</span><h3>Детали и материалы</h3></div><button type="button" className="text-button add-part-button" onClick={() => setParts((current) => [...current, { id: localId(), name: '', manufacturer: '', partNumber: '', quantity: 1 }])}><Plus size={16} /> Добавить деталь</button></div>
          {parts.length > 0 && <div className="parts-editor">{parts.map((part, index) => <div className="part-editor-row" key={part.id}>
            <span className="part-index">{String(index + 1).padStart(2, '0')}</span>
            <label className="form-field"><span>Название</span><input value={part.name} onChange={(event) => updatePart(part.id, 'name', event.target.value)} placeholder="Масляный фильтр" /></label>
            <label className="form-field"><span>Производитель</span><input value={part.manufacturer ?? ''} onChange={(event) => updatePart(part.id, 'manufacturer', event.target.value)} placeholder="MANN" /></label>
            <label className="form-field"><span>Артикул</span><input value={part.partNumber ?? ''} onChange={(event) => updatePart(part.id, 'partNumber', event.target.value)} placeholder="HU 8014 z" /></label>
            <button type="button" className="icon-button remove-part" aria-label="Удалить деталь" onClick={() => setParts((current) => current.filter((item) => item.id !== part.id))}><Trash2 size={16} /></button>
          </div>)}</div>}

          <div className="form-section-title notes-title"><div><span className="eyebrow">ДОКУМЕНТЫ</span><h3>Чеки, акты и фото</h3></div><span className="optional-hint">до 10 МБ · PDF или изображение</span></div>
          <div className="upload-zone" onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files) }} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') fileInput.current?.click() }}>
            <span className="upload-icon"><Upload size={19} /></span><span className="upload-copy"><strong>Добавить файлы</strong><small>Сделайте фото или выберите из галереи</small></span><span className="upload-action">Выбрать</span>
            <input ref={fileInput} className="visually-hidden" type="file" accept="image/*,application/pdf" multiple capture="environment" onChange={(event) => { addFiles(event.target.files); event.target.value = '' }} />
          </div>
          {(record?.attachments.length || files.length) ? <div className="file-list">{record?.attachments.map((attachment) => <span className="file-chip" key={attachment.id}><FilePlus2 size={14} />{attachment.fileName}<small>сохранён</small></span>)}{files.map((file, index) => <span className="file-chip new-file" key={`${file.name}-${index}`}><FilePlus2 size={14} />{file.name}<button type="button" aria-label={`Убрать ${file.name}`} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}><X size={13} /></button></span>)}</div> : null}

          <label className="form-field notes-field"><span>Заметка <small>необязательно</small></span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Например, что проверить в следующий раз" maxLength={2000} /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Отмена</button><button type="submit" className="button button-primary" disabled={loading}>{loading ? 'Сохраняем…' : record ? 'Сохранить изменения' : 'Сохранить запись'}</button></div>
        </form>
      </section>
    </div>
  )
}
