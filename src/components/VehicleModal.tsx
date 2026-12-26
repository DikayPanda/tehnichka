import { useMemo, useState } from 'react'
import { CarFront, ChevronDown, ImagePlus, X } from 'lucide-react'
import { DEFAULT_VEHICLE_IMAGE_URL } from '../lib/catalog'
import { getGenerations, getModels, VEHICLE_MAKES } from '../lib/catalog'
import type { Vehicle, VehicleDraft } from '../types'

const MAX_VEHICLE_YEAR = new Date().getFullYear() + 1

interface VehicleModalProps {
  vehicle?: Vehicle | null
  onClose: () => void
  onSave: (draft: VehicleDraft, id?: string) => Promise<void>
}

export default function VehicleModal({ vehicle, onClose, onSave }: VehicleModalProps) {
  const isCustomMake = vehicle ? !VEHICLE_MAKES.includes(vehicle.make) : false
  const [makeChoice, setMakeChoice] = useState(isCustomMake ? 'Другая марка' : vehicle?.make ?? '')
  const [customMake, setCustomMake] = useState(isCustomMake ? vehicle?.make ?? '' : '')
  const [model, setModel] = useState(vehicle?.model ?? '')
  const [customModel, setCustomModel] = useState('')
  const [generation, setGeneration] = useState(vehicle?.generation ?? '')
  const [year, setYear] = useState(vehicle?.modelYear?.toString() ?? '')
  const [vin, setVin] = useState(vehicle?.vin ?? '')
  const [mileage, setMileage] = useState(vehicle?.currentMileage?.toString() ?? '')
  const [photoFile, setPhotoFile] = useState<File>()
  const [photoPreview, setPhotoPreview] = useState(vehicle?.photoUrl ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const models = useMemo(() => getModels(makeChoice), [makeChoice])
  const generations = useMemo(() => getGenerations(makeChoice, model), [makeChoice, model])
  const isCustomModel = model === '__custom__'

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const make = makeChoice === 'Другая марка' ? customMake.trim() : makeChoice
    const resolvedModel = isCustomModel ? customModel.trim() : model
    if (!make || !resolvedModel) {
      setError('Укажите марку и модель автомобиля.')
      return
    }
    setLoading(true)
    try {
      await onSave({
        make,
        model: resolvedModel,
        generation: generation || undefined,
        modelYear: year ? Number(year) : undefined,
        vin: vin.trim() || undefined,
        currentMileage: mileage ? Number(mileage) : undefined,
        photoFile,
      }, vehicle?.id)
      onClose()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не получилось сохранить автомобиль.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal vehicle-modal" role="dialog" aria-modal="true" aria-labelledby="vehicle-modal-title">
        <div className="modal-head">
          <div className="modal-title-icon"><CarFront size={19} /></div>
          <div><span className="eyebrow">ВАШ ГАРАЖ</span><h2 id="vehicle-modal-title">{vehicle ? 'Изменить автомобиль' : 'Добавить автомобиль'}</h2></div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X size={20} /></button>
        </div>
        <p className="modal-intro">Основные данные помогут собрать историю обслуживания в одном месте.</p>

        <form className="modal-form" onSubmit={submit}>
          <label className="vehicle-photo-picker">
            <img src={photoPreview || DEFAULT_VEHICLE_IMAGE_URL} alt="Предпросмотр автомобиля" />
            <span className="vehicle-photo-action"><ImagePlus size={16} />{photoFile ? 'Заменить фото' : vehicle?.photoUrl ? 'Изменить фото' : 'Добавить фото автомобиля'}<small>Можно выбрать камеру или галерею · до 10 МБ</small></span>
            <input type="file" accept="image/*" capture="environment" onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              setPhotoFile(file)
              const reader = new FileReader()
              reader.onload = () => setPhotoPreview(String(reader.result))
              reader.readAsDataURL(file)
            }} />
          </label>
          <div className="form-grid two-col">
            <label className="form-field"><span>Марка <b>*</b></span><span className="select-wrap"><select value={makeChoice} onChange={(event) => { const nextMake = event.target.value; setMakeChoice(nextMake); if (nextMake !== makeChoice) { setModel(''); setCustomModel(''); setCustomMake(''); setGeneration('') } }} required><option value="" disabled>Выберите марку</option>{VEHICLE_MAKES.map((make) => <option value={make} key={make}>{make}</option>)}</select><ChevronDown size={16} /></span></label>
            {makeChoice === 'Другая марка' && <label className="form-field"><span>Название марки <b>*</b></span><input value={customMake} onChange={(event) => setCustomMake(event.target.value)} placeholder="Например, Exeed" required /></label>}
            <label className="form-field"><span>Модель <b>*</b></span>{models.length > 0 ? <span className="select-wrap"><select value={model} onChange={(event) => { setModel(event.target.value); setGeneration('') }} required><option value="" disabled>Выберите модель</option>{models.map((item) => <option value={item} key={item}>{item}</option>)}<option value="__custom__">Другой вариант</option></select><ChevronDown size={16} /></span> : <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Например, X5" required />}</label>
            {isCustomModel && <label className="form-field"><span>Название модели <b>*</b></span><input value={customModel} onChange={(event) => setCustomModel(event.target.value)} placeholder="Введите модель" required /></label>}
            {generations.length > 0 && !isCustomModel && <label className="form-field"><span>Поколение <small>необязательно</small></span><span className="select-wrap"><select value={generation} onChange={(event) => setGeneration(event.target.value)}><option value="">Не выбрано</option>{generations.map((item) => <option value={item} key={item}>{item}</option>)}</select><ChevronDown size={16} /></span></label>}
            <label className="form-field"><span>Год выпуска <small>необязательно</small></span><input type="number" min="1950" max={MAX_VEHICLE_YEAR} inputMode="numeric" value={year} onChange={(event) => setYear(event.target.value)} placeholder="2020" /></label>
            <label className="form-field"><span>Текущий пробег <small>необязательно</small></span><div className="unit-input"><input type="number" min="0" inputMode="numeric" value={mileage} onChange={(event) => setMileage(event.target.value)} placeholder="87 420" /><span>км</span></div></label>
            <label className="form-field full-span"><span>VIN <small>необязательно</small></span><input className="vin-input" value={vin} onChange={(event) => setVin(event.target.value.toUpperCase())} placeholder="17 символов, например YV1..." maxLength={17} /></label>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Отмена</button><button type="submit" className="button button-primary" disabled={loading}>{loading ? 'Сохраняем…' : vehicle ? 'Сохранить изменения' : 'Добавить в гараж'}</button></div>
        </form>
      </section>
    </div>
  )
}
