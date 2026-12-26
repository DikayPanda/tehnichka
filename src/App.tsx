import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  ChevronRight,
  CircleGauge,
  ClipboardCheck,
  FileText,
  Fuel,
  Gauge,
  History,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Wrench,
  Wallet,
  X,
} from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import RecordModal from './components/RecordModal'
import VehicleModal from './components/VehicleModal'
import { DEFAULT_VEHICLE_IMAGE_URL } from './lib/catalog'
import { deleteServiceRecord, fetchGarage, fetchRecordHistory, getAttachmentUrl, saveServiceRecord, saveVehicle } from './lib/data'
import { createDemoData, loadDemoData, saveDemoData } from './lib/demo'
import { supabase } from './lib/supabase'
import { RECORD_KIND_LABELS, type AuditEvent, type RecordKind, type ServiceRecord, type ServiceRecordDraft, type Vehicle, type VehicleDraft } from './types'
import './App.css'

type Screen = 'overview' | 'journal' | 'garage'

const numberFormat = new Intl.NumberFormat('ru-RU')
const moneyFormat = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 })
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const APP_RENDER_DATE = new Date()

function displayDate(value: string, short = false) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`)
  return (short ? shortDateFormat : dateFormat).format(date)
}

function formatMileage(value?: number) {
  return value == null ? '—' : `${numberFormat.format(value)} км`
}

function formatMoney(value?: number) {
  return value == null || value === 0 ? '—' : moneyFormat.format(value)
}

function greeting() {
  const hour = APP_RENDER_DATE.getHours()
  if (hour < 12) return 'Доброе утро'
  if (hour < 18) return 'Добрый день'
  return 'Добрый вечер'
}

function recordIcon(kind: RecordKind) {
  if (kind === 'maintenance') return <Wrench size={17} />
  if (kind === 'tires') return <CircleGauge size={17} />
  if (kind === 'inspection') return <ClipboardCheck size={17} />
  if (kind === 'repair') return <Settings2 size={17} />
  return <Activity size={17} />
}

function RecordRow({ record, onOpen }: { record: ServiceRecord; onOpen: () => void }) {
  return (
    <button className="record-row" onClick={onOpen}>
      <span className={`record-type-icon kind-${record.kind}`}>{recordIcon(record.kind)}</span>
      <span className="record-row-main"><span className="record-row-title">{record.title}</span><span className="record-row-meta">{displayDate(record.serviceDate, true)}<i />{RECORD_KIND_LABELS[record.kind]}</span></span>
      <span className="record-row-mileage">{formatMileage(record.mileage)}</span>
      <span className="record-row-cost">{formatMoney(record.totalCost)}</span>
      <ChevronRight className="record-row-chevron" size={17} />
    </button>
  )
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabase))
  const [recoveryMode, setRecoveryMode] = useState(() => window.location.hash.includes('type=recovery'))
  const [demoMode, setDemoMode] = useState(false)
  const [screen, setScreen] = useState<Screen>('overview')
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [records, setRecords] = useState<ServiceRecord[]>([])
  const [selectedVehicleId, setSelectedVehicleId] = useState('')
  const [dataLoading, setDataLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [toast, setToast] = useState('')
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false)
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null)
  const [recordModalOpen, setRecordModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null)
  const [detailRecord, setDetailRecord] = useState<ServiceRecord | null>(null)
  const [recordHistory, setRecordHistory] = useState<AuditEvent[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [kindFilter, setKindFilter] = useState<RecordKind | 'all'>('all')
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setDataError(error.message)
      setSession(data.session)
      setSessionLoading(false)
      if (window.location.hash.includes('error_description=')) {
        const detail = new URLSearchParams(window.location.hash.slice(1)).get('error_description')
        if (detail) setDataError(detail)
      }
    }).catch((error: unknown) => {
      if (active) {
        setDataError(error instanceof Error ? error.message : 'Не удалось подключиться к Supabase.')
        setSessionLoading(false)
      }
    })
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      if (event === 'SIGNED_IN' && !window.location.hash.includes('type=recovery')) setRecoveryMode(false)
      if (event === 'USER_UPDATED') setRecoveryMode(false)
      if (event === 'SIGNED_OUT') {
        setVehicles([])
        setRecords([])
        setSelectedVehicleId('')
      }
    })
    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const refreshRemoteData = useCallback(async () => {
    if (!supabase || !session?.user.id) return
    setDataLoading(true)
    setDataError('')
    try {
      const data = await fetchGarage(supabase)
      setVehicles(data.vehicles)
      setRecords(data.records)
      setSelectedVehicleId((current) => data.vehicles.some((vehicle) => vehicle.id === current) ? current : data.vehicles[0]?.id ?? '')
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Не получилось загрузить гараж.')
    } finally {
      setDataLoading(false)
    }
  }, [session?.user.id])

  useEffect(() => {
    if (!session?.user.id || demoMode) return
    const timer = window.setTimeout(() => { void refreshRemoteData() }, 0)
    return () => window.clearTimeout(timer)
  }, [session?.user.id, demoMode, refreshRemoteData])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null
  const vehicleRecords = useMemo(() => records.filter((record) => record.vehicleId === selectedVehicleId).sort((a, b) => b.serviceDate.localeCompare(a.serviceDate)), [records, selectedVehicleId])
  const filteredRecords = useMemo(() => vehicleRecords.filter((record) => {
    const matchesKind = kindFilter === 'all' || record.kind === kindFilter
    const query = searchValue.trim().toLocaleLowerCase('ru')
    const matchesQuery = !query || [record.title, record.description, record.workshop ?? '', ...record.parts.map((part) => part.name)].some((value) => value.toLocaleLowerCase('ru').includes(query))
    return matchesKind && matchesQuery
  }), [vehicleRecords, kindFilter, searchValue])
  const latestMileageRecord = vehicleRecords.find((record) => record.mileage != null)
  const latestMileage = latestMileageRecord?.mileage ?? selectedVehicle?.currentMileage
  const totalSpend = vehicleRecords.reduce((sum, record) => sum + (record.totalCost ?? 0), 0)

  async function enterDemo() {
    const data = loadDemoData()
    if (data.vehicles.length === 0) {
      const fresh = createDemoData()
      saveDemoData(fresh)
      setVehicles(fresh.vehicles)
      setRecords(fresh.records)
      setSelectedVehicleId(fresh.vehicles[0]?.id ?? '')
    } else {
      setVehicles(data.vehicles)
      setRecords(data.records)
      setSelectedVehicleId(data.vehicles[0]?.id ?? '')
    }
    setDemoMode(true)
    setDataError('')
    setScreen('overview')
  }

  function exitDemo() {
    setDemoMode(false)
    setVehicles([])
    setRecords([])
    setSelectedVehicleId('')
    setScreen('overview')
  }

  async function handleSignOut() {
    setAccountMenuOpen(false)
    if (demoMode) {
      exitDemo()
      return
    }
    if (supabase) await supabase.auth.signOut()
  }

  async function handleSaveVehicle(draft: VehicleDraft, id?: string) {
    if (demoMode) {
      const photoUrl = draft.photoFile ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Не удалось прочитать фотографию.'))
        reader.readAsDataURL(draft.photoFile!)
      }) : vehicles.find((vehicle) => vehicle.id === id)?.photoUrl
      const nextVehicle: Vehicle = {
        id: id ?? crypto.randomUUID(),
        make: draft.make,
        model: draft.model,
        generation: draft.generation,
        modelYear: draft.modelYear,
        vin: draft.vin,
        currentMileage: draft.currentMileage,
        photoUrl,
        createdAt: id ? vehicles.find((vehicle) => vehicle.id === id)?.createdAt ?? new Date().toISOString() : new Date().toISOString(),
      }
      const nextVehicles = id ? vehicles.map((vehicle) => vehicle.id === id ? nextVehicle : vehicle) : [...vehicles, nextVehicle]
      const nextData = { vehicles: nextVehicles, records }
      saveDemoData(nextData)
      setVehicles(nextVehicles)
      setSelectedVehicleId(nextVehicle.id)
      setToast(id ? 'Данные автомобиля обновлены' : 'Автомобиль добавлен в гараж')
      return
    }
    if (!supabase || !session) throw new Error('Войдите в аккаунт, чтобы сохранить автомобиль.')
    const savedVehicle = await saveVehicle(supabase, session.user.id, draft, id)
    await refreshRemoteData()
    setSelectedVehicleId(savedVehicle.id)
    setToast(id ? 'Данные автомобиля обновлены' : 'Автомобиль добавлен в гараж')
  }

  async function handleSaveRecord(draft: ServiceRecordDraft, files: File[]) {
    if (demoMode) {
      const now = new Date().toISOString()
      const nextRecord: ServiceRecord = {
        id: draft.id ?? crypto.randomUUID(),
        vehicleId: draft.vehicleId,
        kind: draft.kind,
        title: draft.title,
        serviceDate: draft.serviceDate,
        mileage: draft.mileage,
        description: draft.description,
        workshop: draft.workshop,
        totalCost: draft.totalCost,
        notes: draft.notes,
        parts: draft.parts.map((part) => ({ ...part, id: crypto.randomUUID() })),
        attachments: [
          ...(draft.id ? records.find((record) => record.id === draft.id)?.attachments ?? [] : []),
          ...files.map((file) => ({ id: crypto.randomUUID(), fileName: file.name, mimeType: file.type || 'application/octet-stream', sizeBytes: file.size, createdAt: now })),
        ],
        createdAt: draft.id ? records.find((record) => record.id === draft.id)?.createdAt ?? now : now,
        updatedAt: now,
      }
      const nextRecords = draft.id ? records.map((record) => record.id === draft.id ? nextRecord : record) : [nextRecord, ...records]
      const nextVehicles = vehicles.map((vehicle) => vehicle.id === draft.vehicleId && draft.mileage != null
        ? { ...vehicle, currentMileage: Math.max(vehicle.currentMileage ?? 0, draft.mileage) }
        : vehicle)
      saveDemoData({ vehicles: nextVehicles, records: nextRecords })
      setVehicles(nextVehicles)
      setRecords(nextRecords)
      setToast(files.length ? 'Запись сохранена. Файлы в демо доступны только в этом окне.' : 'Запись сохранена на этом устройстве')
      return
    }
    if (!supabase || !session) throw new Error('Войдите в аккаунт, чтобы сохранить запись.')
    const result = await saveServiceRecord(supabase, session.user.id, draft, files)
    await refreshRemoteData()
    setToast(result.attachmentErrors.length
      ? `Запись сохранена. Не загрузилось файлов: ${result.attachmentErrors.length}. ${result.attachmentErrors[0]}`
      : draft.id ? 'Изменения сохранены в облаке' : 'Запись добавлена в историю')
  }

  async function handleDeleteRecord(record: ServiceRecord) {
    if (!window.confirm(`Удалить запись «${record.title}»? Она исчезнет из журнала.`)) return
    try {
      if (demoMode) {
        const nextRecords = records.filter((item) => item.id !== record.id)
        saveDemoData({ vehicles, records: nextRecords })
        setRecords(nextRecords)
      } else if (supabase) {
        await deleteServiceRecord(supabase, record.id)
        await refreshRemoteData()
      }
      setDetailRecord(null)
      setToast('Запись удалена из журнала')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не получилось удалить запись')
    }
  }

  async function openRecord(record: ServiceRecord) {
    setDetailRecord(record)
    setRecordHistory([])
    setHistoryLoading(true)
    if (demoMode) {
      const demoHistory: AuditEvent[] = [
        { id: `${record.id}-created`, serviceRecordId: record.id, action: 'created', occurredAt: record.createdAt },
        ...(record.updatedAt !== record.createdAt ? [{ id: `${record.id}-updated`, serviceRecordId: record.id, action: 'updated', occurredAt: record.updatedAt }] : []),
      ]
      setRecordHistory(demoHistory)
      setHistoryLoading(false)
      return
    }
    if (supabase) {
      try {
        setRecordHistory(await fetchRecordHistory(supabase, record.id))
      } catch {
        setRecordHistory([])
      } finally {
        setHistoryLoading(false)
      }
    } else setHistoryLoading(false)
  }

  async function openAttachment(attachment: ServiceRecord['attachments'][number]) {
    if (demoMode || !supabase || !attachment.storagePath) {
      setToast('В демо-режиме файлы показываются как примеры. Подключите Supabase для загрузки документов.')
      return
    }
    try {
      const url = await getAttachmentUrl(supabase, attachment)
      if (url) window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не получилось открыть документ')
    }
  }

  function startEditRecord(record: ServiceRecord) {
    setDetailRecord(null)
    setEditingRecord(record)
    setRecordModalOpen(true)
  }

  if (sessionLoading) {
    return <main className="boot-screen"><div className="boot-mark"><Wrench size={20} /></div><span>Загружаем ваш гараж…</span></main>
  }
  if ((!session && !demoMode) || recoveryMode) return <AuthScreen key={recoveryMode ? 'password-recovery' : 'auth'} recoveryMode={recoveryMode} onDemo={() => void enterDemo()} />

  const userEmail = demoMode ? 'Демо-профиль' : session?.user.email ?? 'Ваш аккаунт'
  const accountInitial = demoMode ? 'Д' : (session?.user.email?.slice(0, 1) ?? 'А').toLocaleUpperCase('ru')
  const recentRecords = vehicleRecords.slice(0, 4)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand-lockup sidebar-brand" href="#overview" onClick={(event) => { event.preventDefault(); setScreen('overview') }}>
          <span className="brand-mark"><Wrench size={19} strokeWidth={2.25} /></span><span>ТЕХНИЧКА</span>
        </a>
        <div className="sidebar-section-label">ВАШ ГАРАЖ <span>{vehicles.length.toString().padStart(2, '0')}</span></div>
        <div className="sidebar-car-select">
          <span className="sidebar-car-icon"><CarFront size={17} /></span>
          <select aria-label="Выбрать автомобиль" value={selectedVehicleId} onChange={(event) => setSelectedVehicleId(event.target.value)}>
            {vehicles.length === 0 && <option value="">Автомобилей пока нет</option>}
            {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model}</option>)}
          </select>
          <ChevronDown size={14} />
        </div>
        <nav className="main-nav" aria-label="Основная навигация">
          <button className={screen === 'overview' ? 'active' : ''} onClick={() => setScreen('overview')}><LayoutDashboard size={17} /><span>Обзор</span>{screen === 'overview' && <i />}</button>
          <button className={screen === 'journal' ? 'active' : ''} onClick={() => setScreen('journal')}><History size={17} /><span>Журнал работ</span>{screen === 'journal' && <i />}</button>
          <button className={screen === 'garage' ? 'active' : ''} onClick={() => setScreen('garage')}><CarFront size={17} /><span>Автомобили</span>{screen === 'garage' && <i />}</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><Sparkles size={16} /><div><strong>История под рукой</strong><span>Добавляйте работы сразу после сервиса</span></div></div>
          <div className="sidebar-account-wrap">
            {accountMenuOpen && <div className="account-menu"><span className="account-menu-email">{userEmail}</span><button onClick={() => void handleSignOut()}><LogOut size={15} />{demoMode ? 'Выйти из демо' : 'Выйти из аккаунта'}</button></div>}
            <button className="sidebar-account" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen}>
              <span className="avatar">{accountInitial}</span><span className="account-copy"><strong>{demoMode ? 'Демо-профиль' : 'Мой аккаунт'}</strong><small>{demoMode ? 'данные на этом устройстве' : userEmail}</small></span><MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>МОЙ ГАРАЖ</span><span className="breadcrumb-slash">/</span><strong>{screen === 'overview' ? 'Обзор' : screen === 'journal' ? 'Журнал работ' : 'Автомобили'}</strong></div>
          <div className="topbar-actions">
            <span className="sync-state"><span className={demoMode ? 'sync-dot demo' : dataError ? 'sync-dot error' : 'sync-dot'} />{demoMode ? 'Демо-режим' : dataError ? 'Нет связи с облаком' : dataLoading ? 'Синхронизируем' : 'Синхронизировано'}</span>
            {screen !== 'garage' && selectedVehicle && <button className="button button-primary top-add-button" onClick={() => { setEditingRecord(null); setRecordModalOpen(true) }}><Plus size={17} /> Новая запись</button>}
          </div>
        </header>

        {demoMode && <div className="demo-banner"><span><Sparkles size={15} /><strong>Вы в демо-режиме.</strong> Данные сохраняются только в этом браузере.</span><button onClick={exitDemo}>Вернуться к входу <ArrowRight size={14} /></button></div>}
        {dataError && <div className="inline-alert" role="alert"><span>{dataError}</span><button className="icon-button" onClick={() => setDataError('')} aria-label="Закрыть"><X size={16} /></button></div>}

        <div className="page-body">
          {dataLoading && <div className="loading-strip"><span className="mini-spinner" /> Обновляем данные из облака…</div>}

          {screen === 'overview' && (selectedVehicle ? (
            <>
              <section className="page-heading">
                <div><p className="eyebrow"><span className="live-dot" /> ВАША ТЕХНИЧЕСКАЯ ИСТОРИЯ</p><h1>{greeting()}<span className="heading-period">.</span></h1><p className="page-subtitle">Вот что происходит с вашим автомобилем.</p></div>
                <div className="heading-date"><CalendarDays size={15} />{new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(APP_RENDER_DATE)}</div>
              </section>

              <section className="overview-grid">
                <article className="vehicle-showcase panel-card">
                  <div className="showcase-topline"><span className="showcase-tag"><span /> В ГАРАЖЕ</span><button className="icon-button subtle" aria-label="Изменить автомобиль" onClick={() => { setEditingVehicle(selectedVehicle); setVehicleModalOpen(true) }}><Settings2 size={17} /></button></div>
                  <div className="showcase-copy"><span className="vehicle-year">{selectedVehicle.modelYear ?? 'ГОД НЕ УКАЗАН'} {selectedVehicle.generation && <span>· {selectedVehicle.generation.split(' · ')[0]}</span>}</span><h2>{selectedVehicle.make}<br /><em>{selectedVehicle.model}</em></h2></div>
                  <div className="showcase-art"><img className={selectedVehicle.photoUrl ? 'uploaded-photo' : 'default-vehicle-art'} src={selectedVehicle.photoUrl || DEFAULT_VEHICLE_IMAGE_URL} alt={`Автомобиль ${selectedVehicle.make} ${selectedVehicle.model}`} /></div>
                  <div className="showcase-footer"><span><span className="footer-icon"><Gauge size={15} /></span><span><small>ПРОБЕГ</small><strong>{formatMileage(latestMileage)}</strong></span></span><span><span className="footer-icon"><History size={15} /></span><span><small>ЗАПИСЕЙ В ЖУРНАЛЕ</small><strong>{vehicleRecords.length.toString().padStart(2, '0')}</strong></span></span><button onClick={() => setScreen('journal')}>Открыть журнал <ArrowRight size={15} /></button></div>
                </article>
                <div className="summary-column">
                  <article className="stat-card mileage-stat"><div className="stat-card-top"><span className="stat-icon"><Gauge size={17} /></span><span className="stat-overline">ПОСЛЕДНИЙ ПРОБЕГ</span><span className="stat-trend"><ArrowUpRight size={13} /></span></div><strong>{latestMileage == null ? '—' : numberFormat.format(latestMileage)}</strong><span className="stat-unit">километров</span><div className="stat-bottom-line"><span>{latestMileageRecord ? 'по последней записи' : 'в карточке автомобиля'}</span><span>{latestMileageRecord ? displayDate(latestMileageRecord.serviceDate, true) : 'Добавьте запись'}</span></div></article>
                  <article className="stat-card spend-stat"><div className="stat-card-top"><span className="stat-icon warm"><Wallet size={17} /></span><span className="stat-overline">ЗАПИСАННЫЕ РАСХОДЫ</span><span className="stat-trend muted"><ArrowDownRight size={13} /></span></div><strong>{moneyFormat.format(totalSpend)}</strong><span className="stat-unit">по этому автомобилю</span><div className="stat-bottom-line"><span>{vehicleRecords.filter((record) => record.totalCost != null).length} записей с ценой</span><span>всего</span></div></article>
                  <button className="quick-add-card" onClick={() => { setEditingRecord(null); setRecordModalOpen(true) }}><span className="quick-add-icon"><Plus size={19} /></span><span><strong>Добавить событие</strong><small>ТО, ремонт или другая работа</small></span><ChevronRight size={17} /></button>
                </div>
              </section>

              <section className="records-section">
                <div className="section-heading"><div><p className="eyebrow">ПОСЛЕДНИЕ ОБНОВЛЕНИЯ</p><h2>История обслуживания</h2></div><button className="text-button view-all-button" onClick={() => setScreen('journal')}>Весь журнал <ArrowRight size={15} /></button></div>
                {recentRecords.length ? <div className="records-table"><div className="records-table-head"><span>ЗАПИСЬ</span><span>ПРОБЕГ</span><span>СТОИМОСТЬ</span><span /></div>{recentRecords.map((record) => <RecordRow key={record.id} record={record} onOpen={() => void openRecord(record)} />)}</div> : <EmptyState title="Журнал пока пуст" body="Добавьте первую запись — ТО, ремонт или замену расходников." buttonLabel="Добавить запись" onAction={() => { setEditingRecord(null); setRecordModalOpen(true) }} />}
              </section>
            </>
          ) : <EmptyState title="Добавьте первый автомобиль" body="Создайте карточку машины, чтобы вести для неё отдельную историю обслуживания." buttonLabel="Добавить автомобиль" onAction={() => { setEditingVehicle(null); setVehicleModalOpen(true) }} />)}

          {screen === 'journal' && <section className="journal-page">
            <div className="page-heading journal-heading"><div><p className="eyebrow"><span className="live-dot" /> ИСТОРИЯ АВТОМОБИЛЯ</p><h1>Журнал работ<span className="heading-period">.</span></h1><p className="page-subtitle">Все события и документы, связанные с обслуживанием.</p></div>{selectedVehicle && <button className="button button-primary mobile-inline-add" onClick={() => { setEditingRecord(null); setRecordModalOpen(true) }}><Plus size={17} /> Новая запись</button>}</div>
            {!selectedVehicle ? <EmptyState title="Сначала добавьте автомобиль" body="Записи обслуживания будут привязаны к выбранной машине." buttonLabel="Добавить автомобиль" onAction={() => { setEditingVehicle(null); setVehicleModalOpen(true) }} /> : <>
              <div className="journal-toolbar"><div className="journal-car-pill"><span><CarFront size={15} /></span><strong>{selectedVehicle.make} {selectedVehicle.model}</strong><small>{selectedVehicle.modelYear ?? '—'}</small><ChevronDown size={14} /></div><div className="journal-filters"><label className="search-box"><Search size={16} /><input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Поиск по журналу" /><kbd>⌘ K</kbd></label><select className="filter-select" value={kindFilter} onChange={(event) => setKindFilter(event.target.value as RecordKind | 'all')}><option value="all">Все типы</option>{Object.entries(RECORD_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
              <div className="journal-list-head"><span>{filteredRecords.length} {filteredRecords.length === 1 ? 'ЗАПИСЬ' : 'ЗАПИСЕЙ'}</span><span>ПО ДАТЕ СОБЫТИЯ</span></div>
              {filteredRecords.length ? <div className="records-table journal-table">{filteredRecords.map((record) => <RecordRow key={record.id} record={record} onOpen={() => void openRecord(record)} />)}</div> : <EmptyState title={vehicleRecords.length ? 'Ничего не найдено' : 'Записей пока нет'} body={vehicleRecords.length ? 'Измените поисковый запрос или фильтр.' : 'Первое ТО можно добавить за пару минут.'} buttonLabel={vehicleRecords.length ? 'Сбросить фильтры' : 'Добавить запись'} onAction={() => vehicleRecords.length ? (setSearchValue(''), setKindFilter('all')) : (setEditingRecord(null), setRecordModalOpen(true))} />}
            </>}
          </section>}

          {screen === 'garage' && <section className="garage-page">
            <div className="page-heading"><div><p className="eyebrow"><span className="live-dot" /> ВАШИ АВТОМОБИЛИ</p><h1>Гараж<span className="heading-period">.</span></h1><p className="page-subtitle">У каждой машины — своя история и документы.</p></div><button className="button button-primary" onClick={() => { setEditingVehicle(null); setVehicleModalOpen(true) }}><Plus size={17} /> Добавить автомобиль</button></div>
            {vehicles.length ? <div className="garage-grid">{vehicles.map((vehicle) => {
              const count = records.filter((record) => record.vehicleId === vehicle.id).length
              const latestRecordMileage = records.filter((record) => record.vehicleId === vehicle.id && record.mileage != null).sort((a, b) => b.serviceDate.localeCompare(a.serviceDate))[0]?.mileage
              const mileage = latestRecordMileage ?? vehicle.currentMileage
              return <article className={`garage-card ${vehicle.id === selectedVehicleId ? 'selected' : ''}`} key={vehicle.id}>
                <div className="garage-card-top"><span className="garage-card-icon"><CarFront size={19} /></span><button className="icon-button subtle" aria-label={`Изменить ${vehicle.make} ${vehicle.model}`} onClick={() => { setEditingVehicle(vehicle); setVehicleModalOpen(true) }}><MoreHorizontal size={18} /></button></div>
                <span className="vehicle-year">{vehicle.modelYear ?? 'ГОД НЕ УКАЗАН'}{vehicle.generation ? ` · ${vehicle.generation.split(' · ')[0]}` : ''}</span><h3>{vehicle.make} <em>{vehicle.model}</em></h3>
                <div className="garage-card-metrics"><span><Gauge size={14} />{formatMileage(mileage)}</span><span><History size={14} />{count} записей</span></div>
                <div className="garage-card-actions"><button onClick={() => { setSelectedVehicleId(vehicle.id); setScreen('overview') }}>Открыть историю <ArrowRight size={15} /></button>{vehicle.id === selectedVehicleId && <span><Check size={13} /> Выбран</span>}</div>
              </article>
            })}<button className="garage-add-card" onClick={() => { setEditingVehicle(null); setVehicleModalOpen(true) }}><span><Plus size={20} /></span><strong>Добавить автомобиль</strong><small>Новая карточка в вашем гараже</small></button></div> : <EmptyState title="Гараж ждёт свою первую машину" body="Добавьте автомобиль, чтобы начать собирать его историю." buttonLabel="Добавить автомобиль" onAction={() => { setEditingVehicle(null); setVehicleModalOpen(true) }} />}
          </section>}
        </div>
        <footer className="main-footer"><span>ТЕХКНИЖКА <i /> ВАША ИСТОРИЯ ОБСЛУЖИВАНИЯ</span><span><ShieldCheck size={13} /> Данные доступны только вам</span></footer>
      </main>

      <nav className="mobile-nav" aria-label="Мобильная навигация"><button className={screen === 'overview' ? 'active' : ''} onClick={() => setScreen('overview')}><LayoutDashboard size={19} /><span>Обзор</span></button><button className={screen === 'journal' ? 'active' : ''} onClick={() => setScreen('journal')}><History size={19} /><span>Журнал</span></button><button className={screen === 'garage' ? 'active' : ''} onClick={() => setScreen('garage')}><CarFront size={19} /><span>Гараж</span></button><button onClick={() => void handleSignOut()}><LogOut size={19} /><span>Выход</span></button></nav>

      {vehicleModalOpen && <VehicleModal vehicle={editingVehicle} onClose={() => { setVehicleModalOpen(false); setEditingVehicle(null) }} onSave={handleSaveVehicle} />}
      {recordModalOpen && selectedVehicle && <RecordModal vehicle={selectedVehicle} record={editingRecord} onClose={() => { setRecordModalOpen(false); setEditingRecord(null) }} onSave={handleSaveRecord} />}
      {detailRecord && <RecordDetailModal record={detailRecord} history={recordHistory} historyLoading={historyLoading} demoMode={demoMode} onClose={() => setDetailRecord(null)} onEdit={() => startEditRecord(detailRecord)} onDelete={() => void handleDeleteRecord(detailRecord)} onOpenAttachment={(attachment) => void openAttachment(attachment)} />}
      {toast && <div className="toast" role="status"><span><Check size={16} /></span>{toast}<button className="icon-button" onClick={() => setToast('')} aria-label="Закрыть"><X size={14} /></button></div>}
    </div>
  )
}

function EmptyState({ title, body, buttonLabel, onAction }: { title: string; body: string; buttonLabel: string; onAction: () => void }) {
  return <div className="empty-state"><span className="empty-icon"><CarFront size={23} /></span><h3>{title}</h3><p>{body}</p><button className="button button-primary" onClick={onAction}>{buttonLabel}<ArrowRight size={16} /></button></div>
}

function RecordDetailModal({ record, history, historyLoading, demoMode, onClose, onEdit, onDelete, onOpenAttachment }: {
  record: ServiceRecord
  history: AuditEvent[]
  historyLoading: boolean
  demoMode: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onOpenAttachment: (attachment: ServiceRecord['attachments'][number]) => void
}) {
  const actionText = (event: AuditEvent) => {
    const before = event.beforeData ?? {}
    const after = event.afterData ?? {}
    if (event.action === 'created') return 'Запись создана владельцем'
    if (event.action === 'deleted') return 'Запись удалена владельцем'
    if (event.action === 'part_added') return `Добавлена деталь: ${String(after.name ?? 'без названия')}`
    if (event.action === 'part_removed') return `Удалена деталь: ${String(before.name ?? 'без названия')}`
    if (event.action === 'part_updated') return `Изменена деталь: ${String(after.name ?? before.name ?? 'без названия')}`
    if (event.action === 'document_added') return `Добавлен документ: ${String(after.file_name ?? 'файл')}`
    if (event.action === 'document_removed') return `Удалён документ: ${String(before.file_name ?? 'файл')}`
    const fieldLabels: Record<string, string> = {
      kind: 'тип события', title: 'название', service_date: 'дата', mileage: 'пробег',
      description: 'работы', workshop: 'сервис', total_cost: 'стоимость', notes: 'заметка',
    }
    const changed = Object.entries(fieldLabels).filter(([field]) => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map(([, label]) => label)
    return changed.length ? `Изменены: ${changed.join(', ')}` : 'Запись обновлена владельцем'
  }
  return (
    <div className="modal-backdrop detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="record-detail-title">
        <div className="modal-head detail-modal-head"><span className={`record-type-icon kind-${record.kind}`}>{recordIcon(record.kind)}</span><div><span className="eyebrow">{RECORD_KIND_LABELS[record.kind]} · {displayDate(record.serviceDate)}</span><h2 id="record-detail-title">{record.title}</h2></div><button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X size={20} /></button></div>
        <div className="detail-summary"><span><Gauge size={16} /><small>ПРОБЕГ</small><strong>{formatMileage(record.mileage)}</strong></span><span><Fuel size={16} /><small>СТОИМОСТЬ</small><strong>{formatMoney(record.totalCost)}</strong></span><span><Settings2 size={16} /><small>СЕРВИС</small><strong>{record.workshop || 'Не указан'}</strong></span></div>
        <div className="detail-content"><section className="detail-section"><span className="eyebrow">ВЫПОЛНЕННЫЕ РАБОТЫ</span><p className="detail-description">{record.description}</p></section>
          {record.parts.length > 0 && <section className="detail-section"><span className="eyebrow">ДЕТАЛИ И МАТЕРИАЛЫ</span><div className="detail-parts">{record.parts.map((part) => <div className="detail-part" key={part.id}><span className="part-dot" /><span><strong>{part.name}</strong><small>{[part.manufacturer, part.partNumber].filter(Boolean).join(' · ') || 'Данные о производителе не указаны'}</small></span><span className="part-quantity">{part.quantity ? `×${part.quantity}` : ''}</span></div>)}</div></section>}
          {record.notes && <section className="detail-section"><span className="eyebrow">ЗАМЕТКА</span><p className="detail-note">{record.notes}</p></section>}
          <section className="detail-section"><div className="detail-section-title"><span className="eyebrow">ДОКУМЕНТЫ</span><span>{record.attachments.length.toString().padStart(2, '0')}</span></div>{record.attachments.length ? <div className="attachment-list">{record.attachments.map((attachment) => <button className="attachment-row" key={attachment.id} onClick={() => onOpenAttachment(attachment)}><span className="attachment-icon"><FileText size={17} /></span><span><strong>{attachment.fileName}</strong><small>{attachment.mimeType === 'application/pdf' ? 'PDF' : 'Изображение'} · {(attachment.sizeBytes / 1024 / 1024).toFixed(1)} МБ</small></span><ChevronRight size={16} /></button>)}</div> : <p className="no-attachments">К этой записи документы не добавлены.</p>}</section>
          <section className="detail-section history-section"><div className="detail-section-title"><span className="eyebrow">ИСТОРИЯ ИЗМЕНЕНИЙ</span><span><ShieldCheck size={14} /> ВНЕСЕНО ВЛАДЕЛЬЦЕМ</span></div>{historyLoading ? <p className="no-attachments">Загружаем историю…</p> : history.length ? <div className="history-list">{history.map((event) => <div className="history-entry" key={event.id}><span className="history-line-dot" /><span><strong>{actionText(event)}</strong><small>{displayDate(event.occurredAt.slice(0, 10))} · {new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(event.occurredAt))}</small></span></div>)}</div> : <p className="no-attachments">События истории пока не найдены.</p>}{demoMode && <small className="history-demo-hint">Демо-профиль · эта отметка не является независимым подтверждением обслуживания</small>}</section>
        </div>
        <div className="detail-actions"><button className="button button-danger-ghost" onClick={onDelete}>Удалить</button><button className="button button-secondary" onClick={onClose}>Закрыть</button><button className="button button-primary" onClick={onEdit}><Settings2 size={16} /> Редактировать</button></div>
      </section>
    </div>
  )
}

export default App
