import { batteryKwh, chargeEtaMin, chargeTargetPct } from '../lib/store'
import { fmtEta, fmtNum } from '../lib/format'
import { t } from '../lib/i18n'
import { IconBolt, IconPlug } from './icons'
import type { StatusResponse } from '../lib/types'
import { chargingPhase } from '../lib/charging'
import './charging.css'

/**
 * Charging card built from BYD's own DiLink 5 charge screen (ChargingStatus.qml):
 * the SUV body, the 20-cell battery frame picked by floor(soc / 5), and the
 * charge sweep sprite sheet while current flows. Art lives in public/di5-charge/,
 * untouched. Layout is the original's 956x572 car space, expressed in percent.
 *
 * Every value is live: SOC and power from /status, time-to-full from the
 * launcher summary (only polled while plugged in).
 */
const BASE = `${import.meta.env.BASE_URL}di5-charge/`

/**
 * Clock time the charge is expected to finish.
 *
 * Deliberately recomputed on every render from the live ETA rather than stored:
 * a remembered timestamp would keep counting down against a stale estimate, and
 * the car revises this figure as the rate changes.
 */
/*
 * Fallback time-to-full, for the window before the car produces its own.
 *
 * OverDrive's etaMin is latched from the vehicle's rest-time reading and from a
 * recorded charging session, so early in a charge — or when the car reports the
 * 255 "unavailable" sentinel — it stays null and the row showed only dashes
 * while a perfectly good power reading sat next to it.
 *
 * kWh remaining / kW = hours. Deliberately NOT corrected for charging losses or
 * the taper near full: this is a placeholder that the real figure replaces as
 * soon as it arrives, and inventing a correction factor would make it look more
 * authoritative than it is. It is always rendered with a "~" for that reason.
 */
function estimateEtaMin(pct: number, kw: number, kwh: number, targetPct: number | null): number | null {
  const target = targetPct != null && targetPct > pct ? targetPct : 100
  const remaining = ((target - pct) / 100) * kwh
  if (remaining <= 0 || kw <= 0.1) return null
  const min = Math.round((remaining / kw) * 60)
  // beyond a day it is noise, not an estimate
  return min > 0 && min < 24 * 60 ? min : null
}

function fullAt(etaMin: number): string {
  const d = new Date(Date.now() + etaMin * 60_000)
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export function ChargingCard({ s, atTop = false }: { s: StatusResponse; atTop?: boolean }) {
  const phase = chargingPhase(s)
  if (!phase) return null // not plugged in — the card has nothing to say

  const soc = s.soc?.percent
  const pct = typeof soc === 'number' ? Math.max(0, Math.min(100, Math.round(soc))) : null
  const power = s.charging?.chargingPowerKW ?? s.charging?.powerKw
  const charging = phase === 'charging'
  const digits = pct != null ? String(pct) : '--'
  // The summary keeps reporting an estimate for as long as the cable is in, but
  // it only means anything while current is actually flowing — a full or faulted
  // pack has no "time to full".
  const reportedEta = charging ? chargeEtaMin.value : null
  const target = charging ? chargeTargetPct.value : null
  // Fall back to our own arithmetic only while the car has not given us one.
  const estimated =
    reportedEta == null && charging && pct != null && power != null && batteryKwh.value != null
      ? estimateEtaMin(pct, power, batteryKwh.value, target)
      : null
  const eta = reportedEta ?? estimated
  const etaIsEstimate = reportedEta == null && estimated != null
  // At 100% both readouts are meaningless — nothing is flowing and there is no
  // time remaining — so the whole row goes rather than showing a pair of
  // dashes. The car can still report charging:true at 100%, so this keys off
  // the SOC as well as the phase.
  const complete = phase === 'full' || pct === 100


  const label =
    phase === 'charging' ? t('chg.charging')
    : phase === 'full' ? t('chg.full')
    : phase === 'fault' ? t('chg.fault')
    : t('chg.plugged')

  return (
    <div
      class={
        'card chg-card' +
        (atTop ? ' at-top' : '') +
        (charging ? ' charging' : '') +
        (phase === 'fault' ? ' fault' : '')
      }
    >
      <div class="chg-status">
        <IconPlug size={16} />
        <span>{label}</span>
      </div>

      <div class="chg-stage" role="img" aria-label={`${label}${pct != null ? ` ${pct}%` : ''}`}>
        <div class="chg-scene">
        <img class="chg-car chg-car-dark" src={`${BASE}car_SUV_dark.webp`} alt="" />
        <img class="chg-car chg-car-light" src={`${BASE}car_SUV_light.webp`} alt="" />
        <img
          class="chg-battery"
          src={`${BASE}battery/${String(Math.floor((pct ?? 0) / 5)).padStart(3, '0')}.webp`}
          alt=""
        />
        {charging && <div class="chg-sweep" />}
        <div class="chg-pct">
          <span class="chg-num">{digits}</span>
          <span class="chg-unit">%</span>
        </div>
        </div>
      </div>

      {/* Three columns, two lines: label row then value row. The finish time
          gets a column of its own rather than trailing the countdown, which was
          cramming two separate readings into one cell. */}
      {!complete && (
        <div class="chg-stats">
          <div class="chg-stat">
            <div class="chg-stat-head">
              <IconBolt size={13} /> {t('chg.power')}
            </div>
            <div class="chg-stat-value mono">
              {power != null ? fmtNum(power, 1) : '--'}
              <small> kW</small>
            </div>
          </div>
          <div class="chg-stat mid">
            <div class="chg-stat-head">
              {t('chg.eta_short')}
              {target != null && target > 0 && target < 100 ? ` · ${target}%` : ''}
            </div>
            <div class="chg-stat-value mono">
              {eta != null && eta > 0 ? (
                <>
                  {/* "~" marks our own arithmetic, so an estimate is never
                      mistaken for the car's own figure. */}
                  {etaIsEstimate && <span class="chg-approx">~</span>}
                  {fmtEta(eta)}
                </>
              ) : (
                <span class="chg-dash">--</span>
              )}
            </div>
          </div>
          <div class="chg-stat right">
            <div class="chg-stat-head">{t('chg.full_at')}</div>
            <div class="chg-stat-value mono">
              {eta != null && eta > 0 ? fullAt(eta) : <span class="chg-dash">--</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
