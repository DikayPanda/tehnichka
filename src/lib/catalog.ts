import vehicleSilhouette from '../assets/vehicle-silhouette.png'

export interface ModelEntry {
  name: string
  generations: string[]
}

export const DEFAULT_VEHICLE_IMAGE_URL = vehicleSilhouette

export const VEHICLE_CATALOG: Record<string, ModelEntry[]> = {
  Audi: [
    { name: 'A3', generations: ['8V · 2012–2020', '8Y · 2020–н.в.'] },
    { name: 'A4', generations: ['B8 · 2007–2015', 'B9 · 2015–н.в.'] },
    { name: 'Q5', generations: ['8R · 2008–2017', 'FY · 2017–н.в.'] },
  ],
  BMW: [
    { name: '3 серии', generations: ['F30 · 2011–2019', 'G20 · 2018–н.в.'] },
    { name: '5 серии', generations: ['F10 · 2009–2017', 'G30 · 2016–н.в.'] },
    { name: 'X3', generations: ['F25 · 2010–2017', 'G01 · 2017–н.в.'] },
  ],
  Chery: [
    { name: 'Tiggo 4', generations: ['I · 2017–н.в.'] },
    { name: 'Tiggo 7 Pro', generations: ['I · 2020–н.в.'] },
    { name: 'Tiggo 8 Pro', generations: ['I · 2021–н.в.'] },
  ],
  Ford: [
    { name: 'Focus', generations: ['II · 2004–2011', 'III · 2010–2019'] },
    { name: 'Kuga', generations: ['II · 2012–2020', 'III · 2019–н.в.'] },
  ],
  Geely: [
    { name: 'Coolray', generations: ['I · 2018–н.в.'] },
    { name: 'Monjaro', generations: ['I · 2021–н.в.'] },
    { name: 'Atlas', generations: ['I · 2016–2022', 'Pro · 2019–н.в.'] },
  ],
  Honda: [
    { name: 'Civic', generations: ['VIII · 2005–2012', 'IX · 2011–2016', 'X · 2015–2021'] },
    { name: 'CR-V', generations: ['IV · 2011–2018', 'V · 2016–2022'] },
  ],
  Hyundai: [
    { name: 'Creta', generations: ['I · 2014–2020', 'II · 2019–н.в.'] },
    { name: 'Solaris', generations: ['I · 2010–2017', 'II · 2017–н.в.'] },
    { name: 'Tucson', generations: ['III · 2015–2020', 'IV · 2020–н.в.'] },
  ],
  Kia: [
    { name: 'Rio', generations: ['III · 2011–2017', 'IV · 2017–н.в.'] },
    { name: 'Sportage', generations: ['IV · 2015–2021', 'V · 2021–н.в.'] },
    { name: 'Ceed', generations: ['II · 2012–2018', 'III · 2018–н.в.'] },
  ],
  Lada: [
    { name: 'Granta', generations: ['I · 2011–н.в.'] },
    { name: 'Vesta', generations: ['I · 2015–н.в.'] },
    { name: 'Niva Legend', generations: ['I · 1977–н.в.'] },
  ],
  Mazda: [
    { name: '3', generations: ['BM · 2013–2019', 'BP · 2018–н.в.'] },
    { name: 'CX-5', generations: ['I · 2011–2017', 'II · 2017–н.в.'] },
  ],
  'Mercedes-Benz': [
    { name: 'C-класс', generations: ['W205 · 2014–2021', 'W206 · 2021–н.в.'] },
    { name: 'E-класс', generations: ['W213 · 2016–2023', 'W214 · 2023–н.в.'] },
    { name: 'GLC', generations: ['X253 · 2015–2022', 'X254 · 2022–н.в.'] },
  ],
  Mitsubishi: [
    { name: 'Outlander', generations: ['III · 2012–2021', 'IV · 2021–н.в.'] },
    { name: 'Pajero Sport', generations: ['III · 2015–н.в.'] },
  ],
  Nissan: [
    { name: 'Qashqai', generations: ['J11 · 2013–2021', 'J12 · 2021–н.в.'] },
    { name: 'X-Trail', generations: ['T32 · 2013–2022', 'T33 · 2021–н.в.'] },
  ],
  Renault: [
    { name: 'Duster', generations: ['I · 2009–2017', 'II · 2017–н.в.'] },
    { name: 'Logan', generations: ['II · 2012–н.в.'] },
  ],
  Skoda: [
    { name: 'Octavia', generations: ['A7 · 2012–2020', 'A8 · 2019–н.в.'] },
    { name: 'Kodiaq', generations: ['I · 2016–н.в.'] },
  ],
  Toyota: [
    { name: 'Camry', generations: ['XV70 · 2017–2023', 'XV80 · 2023–н.в.'] },
    { name: 'Corolla', generations: ['E180 · 2012–2019', 'E210 · 2018–н.в.'] },
    { name: 'RAV4', generations: ['XA40 · 2012–2018', 'XA50 · 2018–н.в.'] },
  ],
  Volkswagen: [
    { name: 'Golf', generations: ['VII · 2012–2021', 'VIII · 2019–н.в.'] },
    { name: 'Polo', generations: ['V · 2009–2020', 'VI · 2017–н.в.'] },
    { name: 'Tiguan', generations: ['II · 2016–н.в.'] },
  ],
  Volvo: [
    { name: 'XC60', generations: ['I · 2008–2017', 'II · 2017–н.в.'] },
    { name: 'XC90', generations: ['II · 2014–н.в.'] },
  ],
  'Другая марка': [],
}

export const VEHICLE_MAKES = Object.keys(VEHICLE_CATALOG).sort((a, b) => {
  if (a === 'Другая марка') return 1
  if (b === 'Другая марка') return -1
  return a.localeCompare(b, 'ru')
})

export function getModels(make: string): string[] {
  return VEHICLE_CATALOG[make]?.map((entry) => entry.name) ?? []
}

export function getGenerations(make: string, model: string): string[] {
  return VEHICLE_CATALOG[make]?.find((entry) => entry.name === model)?.generations ?? []
}
