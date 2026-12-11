import { fmtPressure, pressureUnitLabel } from '../lib/format'
import { t } from '../lib/i18n'
import { tyreReasonKey, tyreSeverity } from '../lib/tyres'
import type { TyreSeverity } from '../lib/tyres'
import type { TyresState } from '../lib/types'

type Corner = 'fl' | 'fr' | 'rl' | 'rr'
const FRONT: Corner[] = ['fl', 'fr']

const BASE = `${import.meta.env.BASE_URL}di5-tyre/`

/*
 * BYD DiLink 5 tyre-pressure page (TirePressure.qml + PressureCell.qml), laid
 * out in the original pixel space: car 110x240 at (250,234), four 154x88 cells,
 * wheels 30x60. The stage shows window x 100..510, y 226..480; --u is one native
 * pixel at the rendered width.
 */
const POS: Record<Corner, { cx: number; cy: number; wx: number; wy: number }> = {
  fl: { cx: 106, cy: 248, wx: 253, wy: 262 },
  fr: { cx: 350, cy: 248, wx: 327, wy: 262 },
  rl: { cx: 106, cy: 368, wx: 253, wy: 382 },
  rr: { cx: 350, cy: 368, wx: 327, wy: 382 },
}

export function Tyres({ tyres, unit }: { tyres: TyresState | undefined; unit: string }) {
  const available = !!tyres?.available
  const limits = tyres?.limits

  const sev = (key: Corner): TyreSeverity =>
    tyreSeverity(tyres?.[key], FRONT.includes(key), limits)

  /** One PressureCell: value over a line over temperature, or the warning block. */
  function cell(key: Corner) {
    const c = tyres?.[key]
    const left = key === 'fl' || key === 'rl'
    const side = left ? 'left' : 'right'
    const s = sev(key)
    const signalLost = !!c && c.available !== false && c.signalState === 1
    const leak = (c?.airLeakState ?? 0) >= 1
    const blank = s === 'muted' && !signalLost
    const tone = leak || s === 'alert' ? 'red' : s === 'warn' || signalLost ? 'yellow' : 'grey'
    const isNormal = !leak && !signalLost
    const reason = isNormal ? null : t(tyreReasonKey(c, FRONT.includes(key), limits) ?? 'tyre.no_data')
    const lineSrc = `line_${tone}.webp`
    return (
      <div class={`tyre-cell ${side} ${tone}${isNormal ? '' : ' abn'}`} style={{ left: `calc(${POS[key].cx} * var(--u))`, top: `calc(${POS[key].cy} * var(--u))` }}>
        {isNormal ? (
          <div class={`tc-box${blank ? ' blank' : ''}`}>
            <div class="tc-row">
              {!blank && <span class="tc-val">{fmtPressure(c, unit)}</span>}
              {!blank && <span class="tc-unit">{pressureUnitLabel(unit)}</span>}
            </div>
            {tone === 'grey' ? (
              <>
                <img class="tc-line tc-dark" src={`${BASE}line_grey_dark.webp`} alt="" />
                <img class="tc-line tc-light" src={`${BASE}line_grey_light.webp`} alt="" />
              </>
            ) : (
              <img class="tc-line" src={`${BASE}${lineSrc}`} alt="" />
            )}
            <div class="tc-row">
              {!blank && c?.temperatureC != null && <span class="tc-val">{Math.round(c.temperatureC)}</span>}
              {!blank && c?.temperatureC != null && <span class="tc-unit">°C</span>}
            </div>
          </div>
        ) : (
          <div class="tc-warn">
            <img class="tc-warn-icon" src={`${BASE}${leak ? 'warning_red' : 'warning'}.webp`} alt="" />
            <span class="tc-warn-text">{reason}</span>
          </div>
        )}
      </div>
    )
  }

  function wheel(key: Corner) {
    const c = tyres?.[key]
    const s = sev(key)
    const signalLost = !!c && c.available !== false && c.signalState === 1
    const leak = (c?.airLeakState ?? 0) >= 1
    const tone = leak || s === 'alert' ? 'error' : s === 'warn' || signalLost ? 'yellow' : 'grey'
    const style = { left: `calc(${POS[key].wx} * var(--u))`, top: `calc(${POS[key].wy} * var(--u))` }
    return tone === 'grey' ? (
      <>
        <img class="tyre-wheel tc-dark" style={style} src={`${BASE}grey_dark.webp`} alt="" />
        <img class="tyre-wheel tc-light" style={style} src={`${BASE}grey_light.webp`} alt="" />
      </>
    ) : (
      <img class="tyre-wheel" style={style} src={`${BASE}${tone}.webp`} alt="" />
    )
  }

  return (
    <div class="card tyre-card">
      <div class="card-title">{t('tyre.title')}</div>
      {available ? (
        <div class="tyre-stage">
          <div class="tyre-scene">
            <img class="tyre-car tc-dark" src={`${BASE}car_dark.webp`} alt="" />
            <img class="tyre-car tc-light" src={`${BASE}car_light.webp`} alt="" />
            {(['fl', 'fr', 'rl', 'rr'] as Corner[]).map((k) => (
              <>
                {wheel(k)}
                {cell(k)}
              </>
            ))}
          </div>
        </div>
      ) : (
        <div class="screen-sub">{t('tyre.unavailable')}</div>
      )}
    </div>
  )
}
