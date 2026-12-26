import type { ServiceRecord, Vehicle } from '../types'

const STORAGE_KEY = 'tehknizhka-demo-v1'

export interface GarageData {
  vehicles: Vehicle[]
  records: ServiceRecord[]
}

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

export function createDemoData(): GarageData {
  const vehicleId = 'demo-volvo-xc60'
  const now = new Date().toISOString()
  const vehicle: Vehicle = {
    id: vehicleId,
    make: 'Volvo',
    model: 'XC60',
    generation: 'II · 2017–н.в.',
    modelYear: 2020,
    vin: 'YV1UZBFV0L1234567',
    currentMileage: 87420,
    createdAt: now,
  }
  const records: ServiceRecord[] = [
    {
      id: 'demo-record-1',
      vehicleId,
      kind: 'maintenance',
      title: 'Плановое ТО',
      serviceDate: daysAgo(24),
      mileage: 87420,
      description: 'Замена моторного масла и фильтров. Проверка тормозной системы и подвески.',
      workshop: 'Volvo Car Service',
      totalCost: 24800,
      notes: 'Следующее ТО ориентировочно через 10 000 км.',
      parts: [
        { id: 'demo-part-1', name: 'Моторное масло 0W-20', manufacturer: 'Castrol', quantity: 6, unitCost: 1650 },
        { id: 'demo-part-2', name: 'Масляный фильтр', manufacturer: 'MANN', partNumber: 'HU 8014 z', quantity: 1, unitCost: 1200 },
      ],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-record-2',
      vehicleId,
      kind: 'tires',
      title: 'Сезонная смена шин',
      serviceDate: daysAgo(83),
      mileage: 84210,
      description: 'Установка зимнего комплекта, балансировка колёс.',
      workshop: 'Шинный центр на Лесной',
      totalCost: 6800,
      notes: '',
      parts: [],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-record-3',
      vehicleId,
      kind: 'repair',
      title: 'Замена передних колодок',
      serviceDate: daysAgo(154),
      mileage: 79360,
      description: 'Заменены передние тормозные колодки, очищены и смазаны направляющие суппортов.',
      workshop: 'Volvo Car Service',
      totalCost: 14300,
      notes: '',
      parts: [{ id: 'demo-part-3', name: 'Комплект передних колодок', manufacturer: 'ATE', partNumber: '13.0460-7292.2', quantity: 1, unitCost: 9200 }],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
  ]
  return { vehicles: [vehicle], records }
}

export function loadDemoData(): GarageData {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as GarageData) : createDemoData()
  } catch {
    return createDemoData()
  }
}

export function saveDemoData(data: GarageData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}
