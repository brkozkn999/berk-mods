import { atom, read, update } from 'claude-code'
import type { AgentInfo, Hook, Register, SessionRateLimit, SessionUsage, Timer } from 'claude-code'

import type { Adim, AdimDurumu, AnaDurum, Denetim, DenetimSeviye, Durum, Halka, Kart, Plan, Sprite } from '../types'
import { SPRITES } from './sprites'

const kartlar = atom({ plugin: 'ajan-pano', key: 'kartlar' } as const, [], { shape: 'kartlar-1' })
const ana = atom(
  { plugin: 'ajan-pano', key: 'ana' } as const,
  { turVar: false, bekliyor: false, sonBitis: 0, sonHata: 0, sonHareket: 0 },
  { shape: 'ana-1' },
)
const gizli = atom({ plugin: 'ajan-pano', key: 'gizli' } as const, false)
const denetimGizli = atom({ plugin: 'ajan-pano', key: 'denetimGizli' } as const, false)
const DENETIM_SON = { plugin: 'prompt-denetim', key: 'son' } as const
const DENETIM_ACIK = { plugin: 'prompt-denetim', key: 'acik' } as const
const DENETIM_BANT_GIZLI = { plugin: 'prompt-denetim', key: 'bantGizli' } as const
const plan = atom({ plugin: 'ajan-pano', key: 'plan' } as const, { adimlar: [], onceki: -1, degisim: 0, bitis: 0 }, { shape: 'plan-1' })

const ANA_RENK = '#D97757'
const ALT_RENKLER = ['#5B8CFF', '#34C759', '#AF52DE', '#FF5E8A', '#00C7BE', '#FFB020', '#7D6BFF', '#2EC4F1', '#A2D729', '#FF7A45']
const SABIT_RENK: Record<string, string> = { K: '#141414', W: '#FFFFFF', L: '#8FD3FF', Y: '#FFD84D' }
const TEK_SEFER: Durum[] = ['done', 'spawn']
const UYKULU_MS = 5 * 60 * 1000
const BITIS_MS = 3500
const HATA_MS = 8000
const EN_COK_ALT = 5
const PLAN_KALMA_MS = 20000
const ZIPLAMA_MS = 900
const UZUN_TUR_MS = 15000
const BAR_EN_COK = 480
const BAR_HAT_Y = 46
const KART_GENISLIK = 96
const KART_YUKSEKLIK = 46

type Ses = 'adim' | 'girdi' | 'bitti' | 'hata'

let zamanlayici: Timer | undefined
let turBaslangic = 0
let turdaPlanBitti = false
const ilkGorulme = new Map<string, number>()
const bitisGorulme = new Map<string, number>()

function renkSec(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return ALT_RENKLER[h % ALT_RENKLER.length] ?? ANA_RENK
}

function esikRengi(yuzde: number) {
  if (yuzde >= 85) return '#FF453A'
  if (yuzde >= 60) return '#FF9F0A'
  return '#30D158'
}

function kirp(metin: string, n: number) {
  const tek = metin.replace(/\s+/g, ' ').trim()
  return tek.length > n ? `${tek.slice(0, n - 1)}…` : tek
}

function limit(rateLimits: SessionRateLimit[], tur: string, etiket: string): Halka {
  const r = rateLimits.find(x => x.kind === tur)
  if (!r) return { etiket, yuzde: null, ipucu: `${etiket}: veri yok` }
  const sifirlanma = r.resetsAt ? new Date(r.resetsAt).toLocaleString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''
  return { etiket, yuzde: r.percentUsed, ipucu: `${etiket}: %${r.percentUsed}${sifirlanma ? `, sıfırlanma ${sifirlanma}` : ''}` }
}

function maskotSvg(durum: Durum, renk: string, x: number, y: number, boy: number) {
  return spriteSvg(SPRITES[durum] ?? SPRITES.idle, TEK_SEFER.includes(durum), renk, x, y, boy)
}

function spriteSvg(sprite: Sprite, tekSefer: boolean, renk: string, x: number, y: number, boy: number) {
  const n = sprite.frames.length
  const px = boy / 16
  const sure = (sprite.ms * n) / 1000
  const kareler = sprite.frames.map((kare, i) => {
    const degerler = sprite.frames.map((_, j) => (j === i ? '1' : '0')).join(';')
    let rects = ''
    kare.forEach((satir, gy) => {
      let gx = 0
      while (gx < satir.length) {
        const c = satir[gx]
        let son = gx
        while (son + 1 < satir.length && satir[son + 1] === c) son++
        if (c !== '.') {
          const dolgu = c === 'B' || c === undefined ? renk : SABIT_RENK[c] ?? renk
          rects += `<rect x="${(gx * px).toFixed(2)}" y="${(gy * px).toFixed(2)}" width="${((son - gx + 1) * px).toFixed(2)}" height="${px.toFixed(2)}" fill="${dolgu}"/>`
        }
        gx = son + 1
      }
    })
    const animasyon =
      n > 1
        ? `<animate attributeName="opacity" values="${degerler}" dur="${sure}s" calcMode="discrete" ${tekSefer ? 'repeatCount="1" fill="freeze"' : 'repeatCount="indefinite"'}/>`
        : ''
    return `<g opacity="${i === 0 ? 1 : 0}">${animasyon}${rects}</g>`
  })
  return `<g transform="translate(${x} ${y})" shape-rendering="crispEdges">${kareler.join('')}</g>`
}

function halkaSvg(h: Halka, cx: number, cy: number) {
  const r = 11
  const cevre = 2 * Math.PI * r
  const yuzde = h.yuzde === null ? 0 : Math.max(0, Math.min(100, h.yuzde))
  const renk = h.yuzde === null ? '#8E8E93' : esikRengi(yuzde)
  const yazi = h.yuzde === null ? '–' : `${Math.round(yuzde)}`
  return (
    `<g><title>${h.ipucu}</title>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#8E8E93" stroke-opacity="0.28" stroke-width="4"${h.yuzde === null ? ' stroke-dasharray="3 3"' : ''}/>` +
    (h.yuzde === null
      ? ''
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${renk}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${((cevre * yuzde) / 100).toFixed(2)} ${cevre.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><animate attributeName="stroke-dasharray" from="0 ${cevre.toFixed(2)}" to="${((cevre * yuzde) / 100).toFixed(2)} ${cevre.toFixed(2)}" dur="0.6s" fill="freeze"/></circle>`) +
    `<text x="${cx}" y="${cy + 3}" text-anchor="middle" font-family="Onest, system-ui, sans-serif" font-size="9" font-weight="700" fill="${renk}">${yazi}</text>` +
    `<text x="${cx}" y="${cy + r + 10}" text-anchor="middle" font-family="Onest, system-ui, sans-serif" font-size="8" fill="#8E8E93">${h.etiket}</text>` +
    `</g>`
  )
}

const MUHUR: Record<DenetimSeviye, [string, string, string]> = {
  yesil: ['#30D158', 'Güvenli', '✓'],
  sari: ['#FF9F0A', 'Uyarı', '!'],
  kirmizi: ['#FF453A', 'Sorunlu', '✕'],
}
const MUHURLU_GENISLIK = 126

function muhurSvg(seviye: DenetimSeviye, cx: number, cy: number) {
  const [renk, etiket, isaret] = MUHUR[seviye]
  return (
    `<g><title>Prompt denetimi: ${etiket}</title>` +
    `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${renk}" stroke-width="4"/>` +
    `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" font-family="Onest, system-ui, sans-serif" font-size="11" font-weight="700" fill="${renk}">${isaret}</text>` +
    `<text x="${cx}" y="${cy + 21}" text-anchor="middle" font-family="Onest, system-ui, sans-serif" font-size="8" fill="#8E8E93">prompt</text>` +
    `</g>`
  )
}

function kartSvg(k: Kart, denetim?: Denetim | null) {
  const genislik = denetim ? MUHURLU_GENISLIK : KART_GENISLIK
  const parcalar = [maskotSvg(k.durum, k.renk, 0, 0, 36)]
  k.halkalar.forEach((h, i) => parcalar.push(halkaSvg(h, 52 + i * 30, 20)))
  if (denetim) parcalar.push(muhurSvg(denetim.seviye, 112, 20))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${genislik}" height="${KART_YUKSEKLIK}" viewBox="0 0 ${genislik} ${KART_YUKSEKLIK}">${parcalar.join('')}</svg>`
}

async function denetimOku($: Motor): Promise<Denetim | null> {
  try {
    const [son, acikMi, bantGizliMi, gizliMi] = (await Promise.all([
      $.state.get(DENETIM_SON as never),
      $.state.get(DENETIM_ACIK as never),
      $.state.get(DENETIM_BANT_GIZLI as never),
      read($, denetimGizli),
    ])) as unknown as [{ value?: unknown }, { value?: unknown }, { value?: unknown }, boolean]
    const deger = son.value as Partial<Denetim> | null | undefined
    if (!deger || !deger.seviye || !(deger.seviye in MUHUR) || acikMi.value === false || bantGizliMi.value === true || gizliMi) return null
    return { seviye: deger.seviye, ozet: String(deger.ozet ?? '') }
  } catch {
    return null
  }
}

function aktifSira(adimlar: Adim[]) {
  const aktif = adimlar.findIndex(a => a.durum === 'aktif' || a.durum === 'hata')
  if (aktif >= 0) return aktif
  const bekleyen = adimlar.findIndex(a => a.durum === 'bekliyor')
  if (bekleyen >= 0) return bekleyen
  return adimlar.length - 1
}

function hepsiBitti(adimlar: Adim[]) {
  return adimlar.length > 0 && adimlar.every(a => a.durum === 'bitti')
}

function barOlcu(n: number) {
  const aralik = n <= 5 ? 96 : Math.floor(BAR_EN_COK / n)
  const ikiSira = n > 5
  return { aralik, ikiSira, genislik: aralik * n, yukseklik: BAR_HAT_Y + (ikiSira ? 30 : 18) }
}

function dugumX(i: number, aralik: number) {
  return aralik * (i + 0.5)
}

function temiz(metin: string) {
  return metin.replace(/[<&>"]/g, '')
}

const ADIM_RENGI: Record<AdimDurumu, string> = { bekliyor: '#8E8E93', aktif: ANA_RENK, bitti: '#30D158', hata: '#FF453A' }

function barSvg(p: Plan, durum: Durum, simdi: number) {
  const n = p.adimlar.length
  const { aralik, ikiSira, genislik, yukseklik } = barOlcu(n)
  const hatY = BAR_HAT_Y
  const sira = aktifSira(p.adimlar)
  const bitenSon = p.adimlar.reduce((son, a, i) => (a.durum === 'bitti' ? i : son), -1)
  const dolu = hepsiBitti(p.adimlar) ? n - 1 : Math.max(bitenSon, sira)
  const parcalar = [
    `<line x1="${dugumX(0, aralik)}" y1="${hatY}" x2="${dugumX(n - 1, aralik)}" y2="${hatY}" stroke="#8E8E93" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round"/>`,
  ]
  if (dolu > 0) {
    parcalar.push(
      `<line x1="${dugumX(0, aralik)}" y1="${hatY}" x2="${dugumX(dolu, aralik)}" y2="${hatY}" stroke="#30D158" stroke-width="3" stroke-linecap="round"/>`,
    )
  }
  const yer = ikiSira ? aralik * 2 - 6 : aralik - 6
  const harf = Math.max(3, Math.floor(yer / 5.2))
  p.adimlar.forEach((a, i) => {
    const x = dugumX(i, aralik)
    const renk = ADIM_RENGI[a.durum]
    const dolgu = a.durum === 'bekliyor' ? 'none' : renk
    const nabiz =
      a.durum === 'aktif'
        ? `<circle cx="${x}" cy="${hatY}" r="5" fill="none" stroke="${renk}" stroke-width="2"><animate attributeName="r" values="5;9;5" dur="1.6s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values="0.8;0;0.8" dur="1.6s" repeatCount="indefinite"/></circle>`
        : ''
    const etiket = temiz(kirp(a.ad, harf))
    const yaziGenislik = etiket.length * 5.2
    const yaziX = Math.min(Math.max(x, yaziGenislik / 2 + 1), genislik - yaziGenislik / 2 - 1)
    const yaziY = hatY + 15 + (ikiSira && i % 2 === 1 ? 12 : 0)
    const vurgu = a.durum === 'aktif' || a.durum === 'hata'
    const yaziRengi = vurgu ? renk : '#8E8E93'
    parcalar.push(
      `<g><title>${i + 1}. ${temiz(a.ad)}</title>${nabiz}<circle cx="${x}" cy="${hatY}" r="4" fill="${dolgu}" stroke="${renk}" stroke-width="2"/>` +
        `<text x="${yaziX.toFixed(1)}" y="${yaziY}" text-anchor="middle" font-family="Onest, system-ui, sans-serif" font-size="9"${vurgu ? ' font-weight="700"' : ''} fill="${yaziRengi}"${a.durum === 'bitti' ? ' fill-opacity="0.7"' : ''}>${etiket}</text></g>`,
    )
  })
  const boy = 28
  const hedefX = dugumX(sira, aralik) - boy / 2
  const y = hatY - 5 - (boy * 14) / 16
  const dinlenme = hepsiBitti(p.adimlar) ? 'done' : durum
  const zipliyor = p.onceki >= 0 && p.onceki !== sira && p.onceki < n && simdi - p.degisim < ZIPLAMA_MS
  if (zipliyor) {
    const ziplama = sira === n - 1 ? SPRITES.sevinc : SPRITES.hop
    const sure = (ziplama.ms * ziplama.frames.length) / 1000
    const kaynakX = dugumX(p.onceki, aralik) - boy / 2
    const ciz = spriteSvg(ziplama, true, ANA_RENK, 0, y, boy)
    const yay = sira === n - 1 ? `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 -12;0 -12;0 -6;0 0" keyTimes="0;0.2;0.4;0.65;0.85;1" dur="${sure}s" fill="freeze"/>${ciz}</g>` : ciz
    parcalar.push(
      `<g><animateTransform attributeName="transform" type="translate" from="${kaynakX.toFixed(1)} 0" to="${hedefX.toFixed(1)} 0" dur="${sure}s" fill="freeze"/><set attributeName="opacity" to="0" begin="${sure}s" fill="freeze"/>${yay}</g>`,
      `<g opacity="0"><set attributeName="opacity" to="1" begin="${sure}s" fill="freeze"/>${maskotSvg(dinlenme, ANA_RENK, hedefX, y, boy)}</g>`,
    )
  } else {
    parcalar.push(maskotSvg(dinlenme, ANA_RENK, hedefX, y, boy))
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${genislik}" height="${yukseklik}" viewBox="0 0 ${genislik} ${yukseklik}">${parcalar.join('')}</svg>`
}

function barMetni(p: Plan) {
  const n = p.adimlar.length
  if (hepsiBitti(p.adimlar)) return `${n}/${n} adım bitti`
  const sira = aktifSira(p.adimlar)
  const adim = p.adimlar[sira]
  return `Adım ${sira + 1}/${n}${adim ? ` · ${kirp(adim.ad, 48)}` : ''}`
}

type Motor = Parameters<Hook<'session.start'>>[0]
type Ham = Record<string, unknown>

async function sesCal($: Motor, ad: Ses) {
  if ((await $.store.get('ses')) === false) return
  const dosya = `${$.plugin.root}/sounds/${ad}.wav`.replace(/\//g, '\\')
  const powershell = () =>
    $.process
      .run(['powershell', '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '(New-Object Media.SoundPlayer $env:AJAN_PANO_WAV).PlaySync()'], {
        env: { AJAN_PANO_WAV: dosya },
        timeoutMs: 5000,
      })
      .catch(() => undefined)
  if (/^[A-Za-z]:/.test($.plugin.root)) {
    void powershell()
    return
  }
  void $.audio.play({ asset: `sounds/${ad}.wav` }).catch(powershell)
}

function adimDurumu(durum: unknown): AdimDurumu {
  if (durum === 'completed') return 'bitti'
  if (durum === 'in_progress') return 'aktif'
  return 'bekliyor'
}

async function planYaz($: Motor, degistir: (adimlar: Adim[]) => Adim[]) {
  const simdi: number = await $.clock.now()
  const eski: Plan = await read($, plan)
  const taban = hepsiBitti(eski.adimlar) && simdi - eski.bitis > 2000 ? [] : eski.adimlar
  const adimlar = degistir(taban.map(a => ({ ...a })))
  if (JSON.stringify(adimlar) === JSON.stringify(eski.adimlar)) return
  const eskiSira = eski.adimlar.length ? aktifSira(eski.adimlar) : -1
  const yeniSira = aktifSira(adimlar)
  const bitti = hepsiBitti(adimlar) && !hepsiBitti(eski.adimlar)
  const hata = adimlar.some((a, i) => a.durum === 'hata' && eski.adimlar[i]?.durum !== 'hata')
  const ilerledi = taban.length > 0 && eskiSira >= 0 && yeniSira !== eskiSira && !bitti
  await update($, plan, () => ({
    adimlar,
    onceki: ilerledi ? eskiSira : -1,
    degisim: ilerledi ? simdi : eski.degisim,
    bitis: bitti ? simdi : hepsiBitti(adimlar) ? eski.bitis : 0,
  }))
  if (bitti) {
    turdaPlanBitti = true
    await sesCal($, 'bitti')
  } else if (hata) await sesCal($, 'hata')
  else if (ilerledi) await sesCal($, 'adim')
}

function ilerlet(adimlar: Adim[]) {
  const i = adimlar.findIndex(a => a.durum === 'aktif')
  if (i >= 0) {
    const a = adimlar[i]
    if (a) a.durum = 'bitti'
  }
  const sonraki = adimlar.findIndex((a, j) => j > i && a.durum === 'bekliyor')
  const hedef = adimlar[sonraki]
  if (hedef) hedef.durum = 'aktif'
  return adimlar
}

function plandanOku(e: Ham, adimlar: Adim[]): Adim[] {
  if (Array.isArray(e.items)) {
    adimlar = e.items.map((x, i) => {
      const o = (x ?? {}) as Ham
      return { id: String(i + 1), ad: String(o.content ?? ''), durum: adimDurumu(o.status) }
    })
  }
  if (e.advance === true) adimlar = ilerlet(adimlar)
  if (Array.isArray(e.done)) {
    for (const n of e.done) {
      const a = adimlar[Number(n) - 1]
      if (a) a.durum = 'bitti'
    }
  }
  if (typeof e.start === 'number') {
    for (const a of adimlar) if (a.durum === 'aktif') a.durum = 'bekliyor'
    const a = adimlar[e.start - 1]
    if (a) a.durum = 'aktif'
  }
  return adimlar
}

const DURUM_ADI: Record<Durum, string> = {
  idle: 'hazır',
  working: 'çalışıyor',
  done: 'bitti',
  drowsy: 'uykulu',
  sleeping: 'uyuyor',
  waiting: 'seni bekliyor',
  error: 'hata',
  spawn: 'başlıyor',
}

function anaDurumu(a: AnaDurum, usage: SessionUsage, simdi: number): Durum {
  if (a.bekliyor) return 'waiting'
  if (a.turVar) return 'working'
  if (simdi - a.sonHata < HATA_MS) return 'error'
  if (simdi - a.sonBitis < BITIS_MS) return 'done'
  if (usage.promptCache && !usage.promptCache.isWarm) return 'sleeping'
  if (a.sonHareket && simdi - a.sonHareket > UYKULU_MS) return 'drowsy'
  return 'idle'
}

function altDurumu(ajan: AgentInfo, simdi: number): Durum {
  if (!ilkGorulme.has(ajan.id)) ilkGorulme.set(ajan.id, simdi)
  const ilk = ilkGorulme.get(ajan.id) ?? simdi
  switch (ajan.status) {
    case 'pending':
    case 'running':
      return simdi - ilk < 2500 ? 'spawn' : 'working'
    case 'waiting':
      return 'waiting'
    case 'idle':
      return 'drowsy'
    case 'failed':
    case 'killed':
      return 'error'
    case 'completed': {
      if (!bitisGorulme.has(ajan.id)) bitisGorulme.set(ajan.id, simdi)
      return simdi - (bitisGorulme.get(ajan.id) ?? simdi) < 4000 ? 'done' : 'idle'
    }
  }
}

async function yenile($: Motor) {
  const simdi: number = await $.clock.now()
  const usage: SessionUsage = await $.session.usage()
  const ajanlar: AgentInfo[] = await $.agent.list()
  const a: AnaDurum = await read($, ana)
  const p: Plan = await read($, plan)
  if (p.bitis && !a.turVar && simdi - p.bitis > PLAN_KALMA_MS) {
    await update($, plan, () => ({ adimlar: [], onceki: -1, degisim: 0, bitis: 0 }))
  }

  const anaKart: Kart = {
    id: 'ana',
    ad: 'Ana sohbet',
    ana: true,
    renk: ANA_RENK,
    durum: anaDurumu(a, usage, simdi),
    halkalar: [limit(usage.rateLimits, 'five_hour', '5 saat'), limit(usage.rateLimits, 'seven_day', 'hafta')],
  }

  const toplamUsd = usage.cost?.usd ?? 0
  const altlar: Kart[] = ajanlar
    .filter(x => x.hasRow || x.status === 'running' || x.status === 'waiting' || x.status === 'pending')
    .sort((x, y) => x.startTime - y.startTime)
    .slice(-EN_COK_ALT)
    .map(x => {
      const baglam = x.contextWindowSize ? (x.tokenCount / x.contextWindowSize) * 100 : null
      const pay = toplamUsd > 0 && x.cost ? (x.cost.usd / toplamUsd) * 100 : null
      return {
        id: x.id,
        ad: kirp(x.name ?? x.description ?? x.type, 18),
        ana: false,
        renk: renkSec(x.id),
        durum: altDurumu(x, simdi),
        halkalar: [
          { etiket: 'bağlam', yuzde: baglam === null ? null : Math.round(baglam * 10) / 10, ipucu: `Bağlam doluluğu: ${x.tokenCount} token` },
          { etiket: 'pay', yuzde: pay === null ? null : Math.round(pay * 10) / 10, ipucu: `Oturum maliyetindeki payı${x.cost ? `: $${x.cost.usd.toFixed(2)}` : ''}` },
        ],
      }
    })

  const yeni = [anaKart, ...altlar]
  const eski: Kart[] = await read($, kartlar)
  if (JSON.stringify(eski) !== JSON.stringify(yeni)) {
    await update($, kartlar, () => yeni)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'ajan-pano',
      description: 'Ajan panosunu gizle ya da göster',
    })
    await $.command.register({
      name: 'ajan-pano-ses',
      description: 'Ajan panosunun seslerini kapat ya da aç',
    })
    zamanlayici?.cancel()
    zamanlayici = $.clock.every(2000, () => void yenile($).catch(() => undefined))
    await update($, ana, d => ({ ...d, sonHareket: d.sonHareket || Date.now() }))
    void yenile($).catch(() => undefined)

    return next(e)
  })

  on('command.run', { command: 'ajan-pano' }, async $ => {
    const simdi = await update($, gizli, g => !g)

    return { text: simdi ? 'Ajan panosu gizlendi.' : 'Ajan panosu açıldı.' }
  })

  on('command.run', { command: 'ajan-pano-ses' }, async $ => {
    const acik = (await $.store.get('ses')) !== false
    await $.store.set('ses', !acik)

    return { text: acik ? 'Ajan panosunun sesleri kapandı.' : 'Ajan panosunun sesleri açıldı.' }
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      const zaman = await $.clock.now()
      turBaslangic = zaman
      turdaPlanBitti = false
      const p: Plan = await read($, plan)
      if (hepsiBitti(p.adimlar)) await update($, plan, () => ({ adimlar: [], onceki: -1, degisim: 0, bitis: 0 }))
      await update($, ana, d => ({ ...d, turVar: true, sonHareket: zaman }))
      void yenile($).catch(() => undefined)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const sonuc = await next(e)
    if (!e.agentId) {
      const zaman = await $.clock.now()
      await update($, ana, d => ({
        ...d,
        turVar: false,
        bekliyor: false,
        sonHareket: zaman,
        sonBitis: e.reason === 'answer' ? zaman : d.sonBitis,
        sonHata: e.reason === 'error' || e.reason === 'refusal' ? zaman : d.sonHata,
      }))
      if (e.reason === 'error' || e.reason === 'refusal') await sesCal($, 'hata')
      else if (e.reason === 'answer' && !turdaPlanBitti && zaman - turBaslangic >= UZUN_TUR_MS) await sesCal($, 'bitti')
      void yenile($).catch(() => undefined)
    }

    return sonuc
  })

  on('tool.call', async ($, e, next) => {
    const sonuc = await next(e)
    if (e.agentId || sonuc.deny !== undefined) return sonuc
    const ham = e as unknown as Ham
    const arac = String(e.tool)
    if (arac === 'TodoWrite' && Array.isArray(ham.todos)) {
      const liste = ham.todos as Ham[]
      await planYaz($, () => liste.map((t, i) => ({ id: String(i + 1), ad: String(t.content ?? ''), durum: adimDurumu(t.status) })))
    } else if (arac === 'TaskCreate') {
      const no = JSON.stringify(sonuc).match(/#(\d+)/)?.[1]
      await planYaz($, adimlar => [...adimlar, { id: no ?? String(adimlar.length + 1), ad: String(ham.subject ?? ''), durum: 'bekliyor' }])
    } else if (arac === 'TaskUpdate') {
      const id = String(ham.taskId ?? '')
      await planYaz($, adimlar =>
        ham.status === 'deleted'
          ? adimlar.filter(a => a.id !== id)
          : adimlar.map(a => (a.id === id ? { ...a, ad: typeof ham.subject === 'string' ? ham.subject : a.ad, durum: ham.status ? adimDurumu(ham.status) : a.durum } : a)),
      )
    } else if (arac.includes('ccd_turn') && arac.endsWith('update_plan')) {
      await planYaz($, adimlar => plandanOku(ham, adimlar))
    } else if (arac.includes('ccd_turn') && arac.endsWith('wrap_up')) {
      await planYaz($, adimlar => adimlar.map(a => ({ ...a, durum: 'bitti' as const })))
    }

    return sonuc
  })

  on('tool.call', { tool: 'ExitPlanMode' }, async ($, e, next) => {
    if (!e.agentId) await sesCal($, 'girdi')

    return next(e)
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    await update($, ana, d => ({ ...d, bekliyor: true }))
    if (!e.agentId) await sesCal($, 'girdi')
    void yenile($).catch(() => undefined)
    try {
      return await next(e)
    } finally {
      await update($, ana, d => ({ ...d, bekliyor: false }))
      void yenile($).catch(() => undefined)
    }
  })

  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (e.surface === 'terminal' || !e.props.rows.some(r => r.plugin === 'ajan-pano')) return next(e)

    return next({ ...e, props: { ...e.props, rows: e.props.rows.filter(r => r.plugin !== 'prompt-denetim') } })
  })

  on('prompt.submit', async ($, e, next) => {
    if (await read($, denetimGizli)) await update($, denetimGizli, () => false)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, gizli))) {
      return next(e)
    }
    const liste = await read($, kartlar)
    if (liste.length === 0) {
      return next(e)
    }
    const p: Plan = await read($, plan)
    const barVar = p.adimlar.length > 0
    const anaDurum = liste[0]?.durum ?? 'idle'

    if (e.surface === 'terminal') {
      const { Box, Text, Button } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          {barVar ? (
            <Text>
              {p.adimlar.map(a => (a.durum === 'bitti' ? '■' : a.durum === 'aktif' ? '▶' : a.durum === 'hata' ? '✕' : '□')).join('')} <Text dimColor>{barMetni(p)}</Text>
            </Text>
          ) : null}
          <Box flexDirection="row" gap={2}>
            {liste.map(k => (
              <Button key={`ajan-${k.id}`} plain onPress={() => $.ui.view(k.ana ? {} : { agentId: k.id })}>
                {k.ad} <Text dimColor>{DURUM_ADI[k.durum]} {k.halkalar.map(h => `${h.etiket} ${h.yuzde === null ? '–' : `%${Math.round(h.yuzde)}`}`).join(' · ')}</Text>
              </Button>
            ))}
          </Box>
        </Box>
      )
    }

    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    const denetim = await denetimOku($)
    const kartSirasi = (
      <Box flexDirection="row" flexWrap="wrap" columnGap={2} rowGap={1}>
        {liste.map(k => {
          const muhurlu = k.ana ? denetim : null
          const genislik = muhurlu ? MUHURLU_GENISLIK : KART_GENISLIK
          return (
            <Box key={`kart-${k.id}`} flexDirection="column" alignItems="center" width={genislik + 8}>
              <Svg
                source={kartSvg(k, muhurlu)}
                alt={`${k.ad}: ${DURUM_ADI[k.durum]}. ${k.halkalar.map(h => h.ipucu).join('. ')}${muhurlu ? `. Prompt denetimi: ${MUHUR[muhurlu.seviye][1]}` : ''}`}
                width={genislik}
                height={KART_YUKSEKLIK}
                isInteractive
              />
              <Button key={`ajan-${k.id}`} plain dimColor={!k.ana} onPress={() => $.ui.view(k.ana ? {} : { agentId: k.id })}>
                {kirp(k.ad, 13)}
              </Button>
              <Text dimColor>{DURUM_ADI[k.durum]}</Text>
            </Box>
          )
        })}
      </Box>
    )
    const ozetSatiri = denetim ? (
      <Box flexDirection="row" gap={1} alignItems="flex-start">
        <Text color={MUHUR[denetim.seviye][0]} bold>
          ▍{MUHUR[denetim.seviye][1]}
        </Text>
        <Box flexShrink={1}>
          <Text dimColor wrap="wrap">
            {denetim.ozet}
          </Text>
        </Box>
        <Button key="denetim-gizle" label="Gizle" plain onPress={() => update($, denetimGizli, () => true)} />
      </Box>
    ) : null
    const simdi = Date.now()
    return (
      <Box flexDirection="column" alignItems="flex-start" gap={1}>
        {barVar ? <Svg source={barSvg(p, anaDurum, simdi)} alt={barMetni(p)} isInteractive /> : null}
        {kartSirasi}
        {ozetSatiri}
      </Box>
    )
  })
}
