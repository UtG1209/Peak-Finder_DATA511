// The facts under the cost controls when "Drive" is chosen: how far, how long, and the average speed those two imply (distance ÷ hours, no new
// data field), plus the fuel inputs. All from travel.json and cost.json; the sources are named by the caller from meta.cost_sources.
import type { CostRow, Travel } from '../data/schema'
import { MI_TO_KM } from './units'

export interface DriveFacts {
  miles: number
  km: number
  hours: number
  mph: number
  kmh: number
  gasPerGal: number
  mpg: number
}

export function driveFacts(travel: Travel, row: CostRow): DriveFacts {
  const mph = travel.drive_hr > 0 ? travel.drive_mi / travel.drive_hr : 0
  return {
    miles: travel.drive_mi, km: travel.drive_mi * MI_TO_KM, hours: travel.drive_hr,
    mph, kmh: mph * MI_TO_KM, gasPerGal: row.gas_per_gal, mpg: row.mpg,
  }
}

const n0 = (n: number) => Math.round(n).toLocaleString('en-US')

/** "1,060 mi (1,706 km), 15.6 h each way" in the user's units first. */
export function distanceLine(f: DriveFacts, metric: boolean): string {
  const d = metric ? `${n0(f.km)} km (${n0(f.miles)} mi)` : `${n0(f.miles)} mi (${n0(f.km)} km)`
  return `${d}, ${f.hours.toFixed(1)} h each way`
}

/** "68 mph (109 km/h) on average, from the distance and the hours". */
export function speedLine(f: DriveFacts, metric: boolean): string {
  const s = metric ? `${n0(f.kmh)} km/h (${n0(f.mph)} mph)` : `${n0(f.mph)} mph (${n0(f.kmh)} km/h)`
  return `${s} on average, from the distance and the hours`
}
