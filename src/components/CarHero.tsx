import { useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { carPhoto, show3d } from '../lib/settings'
import { vehicleState } from '../lib/store'
import { Car3DHeroLazy } from './Car3DHeroLazy'
import { distanceUnitLabel, fmtDistance } from '../lib/format'
import { t } from '../lib/i18n'
import { anyOpen, windowsOpenCount } from '../lib/vehicle'
import { IconBattery, IconBolt, IconFuel, IconLock, IconUnlock, IconWindow } from './icons'
import type { DoorOpenState, DoorsState, StatusResponse } from '../lib/types'

export const DEFAULT_PHOTO = `${import.meta.env.BASE_URL}car/sealion6.webp`

/**
 * One energy source under the combined range: its name, its own estimated
 * range in km (what you actually plan around, so it leads), the level as a
 * quiet percent, and a proportion bar. A null reading shows "--" and an empty
 * bar rather than a confident 0, keeping "empty" distinct from "not said".
 */
function EnergyLeg({
  icon,
  name,
  km,
  pct,
  color,
  unit,
}: {
  icon: JSX.Element
  name: string
  km: number | undefined | null
  pct: number | undefined | null
  color: string
  unit: string
}) {
  const hasPct = typeof pct === 'number'
  const w = hasPct ? Math.max(0, Math.min(100, pct as number)) : 0
  return (
    <div class="hero-leg">
      <div class="hero-leg-head">
        <span class="hero-leg-ico" style={{ color }}>{icon}</span>
        <span class="hero-leg-name">{name}</span>
        <span class="hero-leg-km mono" style={{ color }}>
          {km != null ? fmtDistance(km, unit) : '--'}<small> {distanceUnitLabel(unit)}</small>
        </span>
        <span class="hero-leg-pct mono" style={{ color }}>{hasPct ? `${Math.round(pct as number)}%` : '--'}</span>
      </div>
      <div class="hero-leg-bar"><i style={{ width: `${w}%`, background: color }} /></div>
    </div>
  )
}

/**
 * Vehicle hero: combined range, battery/fuel bars, car photo, P R N D, charging.
 *
 * Leads with the total driving range and the battery (plus fuel, on a PHEV) as
 * inline bars — the header BYD's own app leads with. The odometer is not shown:
 * on every release build it is unreachable (only the BYD SDK device serves it,
 * no HTTP endpoint does — see api.getOdometer), so it only ever fell back to
 * this same range anyway.
 */
export function CarHero({ s }: { s: StatusResponse }) {
  const [imgOk, setImgOk] = useState(true)
  const [doorSheet, setDoorSheet] = useState(false)
  // 3D model is opt-in; it quietly reverts to the photo if WebGL2 or the model
  // isn't available, so a phone that can't render it still shows the hero.
  const [threeDBroke, setThreeDBroke] = useState(false)
  const use3d = show3d.value && !threeDBroke
  const unit = s.distanceUnit || 'km'
  const charging = !!s.charging?.charging
  const photo = carPhoto.value || DEFAULT_PHOTO
  const isPhev = !!s.range?.isPhev
  const range = s.range?.totalRangeKm ?? s.range?.elecRangeKm

  // At-a-glance parked state under the car: ignition, locks, windows — the
  // three things you check before walking away, in the slot the gear pills held.
  const vs = vehicleState.value
  const powerOn = !!s.acc
  const doorsLock = vs?.doors?.overall // 1 locked, 2 unlocked, else unknown
  // An open door/lid is the thing to notice, so it takes over the pill — a locked
  // car with the trunk ajar should read "Open", not a reassuring "Locked".
  const openAjar = anyOpen(vs?.doorOpen) === true
  const locked = !openAjar && doorsLock === 1
  const unlocked = !openAjar && doorsLock === 2
  const winOpen = windowsOpenCount(vs?.windows)
  // The 3D model shows power/lock/window/door state richly, so when everything
  // is in its safe resting state — off, locked, windows up, nothing ajar — the
  // summary row below is redundant. Hide it then (only with the 3D on); show it
  // whenever something needs attention, a state is unknown, or there is no 3D.
  const hideState = use3d && !powerOn && locked && winOpen === 0

  return (
    <div class="card car-hero-card">
      <div class="veh-range">
        <span class="veh-range-num mono">{fmtDistance(range, unit)}</span>
        <span class="veh-range-unit">{distanceUnitLabel(unit)}</span>
      </div>

      {/* The estimated range broken into its legs: battery, and fuel on a PHEV.
          Each leg leads with its own km so the two visibly sum to the headline.
          The grid stacks on a phone and goes two-up once the card is wide enough
          (a foldable unfolded); a BEV has one leg and fills the row. */}
      <div class="hero-energy">
        <EnergyLeg
          icon={<IconBattery size={16} />}
          name={t('energy.battery')}
          km={s.range?.elecRangeKm}
          pct={s.soc?.percent}
          color="var(--success)"
          unit={unit}
        />
        {isPhev && (
          <EnergyLeg
            icon={<IconFuel size={15} class="ico-fuel" />}
            name={t('energy.fuel')}
            km={s.range?.fuelRangeKm}
            pct={s.range?.fuelPercent}
            color="var(--m-orange)"
            unit={unit}
          />
        )}
      </div>

      {use3d ? (
        <Car3DHeroLazy onFallback={() => setThreeDBroke(true)} />
      ) : imgOk ? (
        <img class="car-photo" src={photo} alt="" onError={() => setImgOk(false)} />
      ) : (
        <div class="car-photo">
          {/* A static file, not inline SVG: it never changes colour (one fixed
              call site) and it is the fallback for a fallback — so it stays out
              of the bundle and is only fetched if the photo above actually
              fails. */}
          <img class="car-svg" src={`${import.meta.env.BASE_URL}car/silhouette.svg`} alt="" />
        </div>
      )}

      {/* Ignition / locks / windows — the walk-away checks. Hidden when the 3D
          model is on and all three are safe (it shows this state itself); shown
          whenever something needs attention, a state is unknown, or there is no
          3D. Doors and windows carry Unknown states so a car that hasn't
          reported never shows a false "Locked"/"Closed". */}
      {!hideState && (
      <div class="hero-state">
        <div class="hs-cell">
          <span class="hs-ico"><IconBolt size={18} /></span>
          <span class={'hs-val ' + (powerOn ? 'g' : 'm')}>{powerOn ? t('common.on') : t('common.off')}</span>
          <span class="hs-lbl">{t('vitals.power')}</span>
        </div>
        {/* The cell stays a <div> — the column flex renders reliably on the
            car's older WebView (a <button> flex container does not), and a div's
            own onClick is reliably hit (a transparent overlay button was not).
            Button semantics are added with role + keyboard so it stays
            accessible. The chevron is pointer-events:none so it never eats the
            tap. */}
        <div
          class="hs-cell hs-cell-tap"
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          aria-label={t('status.doors')}
          onClick={() => setDoorSheet(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setDoorSheet(true)
            }
          }}
        >
          <span class="hs-ico">{locked ? <IconLock size={18} /> : <IconUnlock size={18} />}</span>
          {openAjar ? (
            <span class="hs-val w">{t('status.open')}</span>
          ) : locked ? (
            <span class="hs-val g">{t('status.locked')}</span>
          ) : unlocked ? (
            <span class="hs-val w">{t('status.unlocked')}</span>
          ) : (
            <span class="hs-val m">{t('common.unknown')}</span>
          )}
          <span class="hs-lbl">{t('status.doors')}</span>
          <svg class="hs-more" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </div>
        <div class="hs-cell">
          <span class="hs-ico"><IconWindow size={18} /></span>
          {winOpen == null ? (
            <span class="hs-val m">{t('common.unknown')}</span>
          ) : winOpen > 0 ? (
            <span class="hs-val w">{t('status.open_count', { n: winOpen })}</span>
          ) : (
            <span class="hs-val g">{t('status.closed')}</span>
          )}
          <span class="hs-lbl">{t('status.windows')}</span>
        </div>
      </div>
      )}

      {/* No charging line here — the dedicated charging card owns that, and
          repeating "Charging · kW · ETA" under the strip only duplicated it.
          Just a quiet ready/parked note when unplugged, where there is no
          charging card to say anything. */}
      {!charging && !s.charging?.plugged && (
        <div class="charging-line">{s.acc ? t('car.ready') : t('car.parked')}</div>
      )}

      {doorSheet && (
        <DoorStatusSheet
          doors={vs?.doors}
          open={vs?.doorOpen}
          onClose={() => setDoorSheet(false)}
        />
      )}
    </div>
  )
}

/** The six openable areas. */
const DOOR_AREAS: Array<keyof DoorOpenState> = ['lf', 'rf', 'lr', 'rr', 'trunk', 'hood']

/**
 * Per-area state, Di5 style: open and unlocked are both red. Open wins (open
 * overlay); a closed area uses its own lock value, else the whole-car lock.
 * 'locked' draws nothing (grey car); 'unknown' draws nothing either.
 */
function areaState(
  openV: boolean | undefined,
  lock: number | undefined,
  lockOverall: number | undefined,
): 'open' | 'unlocked' | 'locked' | 'unknown' {
  if (openV === true) return 'open'
  const l = lock === 1 || lock === 2 ? lock : lockOverall
  if (l === 1) return 'locked'
  if (l === 2) return 'unlocked'
  return 'unknown'
}

const DOOR_ART = `${import.meta.env.BASE_URL}di5-doors/`

/**
 * Per-door breakdown behind the hero's lock pill, drawn as a top-view car
 * diagram like OverDrive's: the four doors, the bonnet (front), the tailgate
 * (rear) and the tyres. Each openable area is tinted by its open state — green
 * closed, red (pulsing) open, grey unknown — and a central padlock shows the
 * overall lock. A legend spells the colours out; a note stands in when the car
 * reports nothing at all.
 */
function DoorStatusSheet({
  doors,
  open,
  onClose,
}: {
  doors: DoorsState | undefined
  open: DoorOpenState | undefined
  onClose: () => void
}) {
  const lockOverall = doors?.overall // 1 locked, 2 unlocked, else unknown
  const st = (k: keyof DoorOpenState) => areaState(open?.[k], doors?.[k], lockOverall)
  const hasAny = DOOR_AREAS.some((k) => st(k) !== 'unknown')

  return (
    <div class="door-backdrop" onClick={onClose}>
      <div
        class="door-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="door-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="door-sheet-head">
          <h3 class="door-sheet-title" id="door-sheet-title">{t('status.doors')}</h3>
          <button class="door-sheet-x" onClick={onClose} aria-label={t('common.close')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {hasAny ? (
          <>
            {/* BYD DiLink 5 self-car top view: closed base + one overlay per red area. */}
            <div class="door-pic" role="img" aria-label={t('status.doors')}>
              {(['dark', 'light'] as const).map((m) => (
                <div class={`door-set door-${m}`}>
                  <img src={`${DOOR_ART}${m}_closed.webp`} alt="" />
                  {DOOR_AREAS.map((k) => {
                    const v = st(k)
                    const f = v === 'open' ? k : v === 'unlocked' && k !== 'hood' ? `${k}_unlocked` : null
                    return f ? <img class="door-ov" src={`${DOOR_ART}${m}_${f}.webp`} alt="" /> : null
                  })}
                </div>
              ))}
            </div>

            <div class="door-legend">
              <span class="door-leg"><i class="sw open" />{t('status.open')} / {t('status.unlocked')}</span>
              <span class="door-leg"><i class="sw locked" />{t('status.locked')}</span>
              {DOOR_AREAS.some((k) => st(k) === 'unknown') && (
                <span class="door-leg"><i class="sw unknown" />{t('common.unknown')}</span>
              )}
            </div>
          </>
        ) : (
          <p class="door-note">{t('status.no_door_data')}</p>
        )}
      </div>
    </div>
  )
}
