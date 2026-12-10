export type Durum = 'idle' | 'working' | 'done' | 'drowsy' | 'sleeping' | 'waiting' | 'error' | 'spawn'

export type Sprite = { ms: number; frames: string[][] }

export type Sprites = Record<Durum | 'hop' | 'sevinc', Sprite>

export type Halka = { etiket: string; yuzde: number | null; ipucu: string }

export type Kart = {
  id: string
  ad: string
  durum: Durum
  renk: string
  halkalar: Halka[]
  ana: boolean
}

export type AnaDurum = {
  turVar: boolean
  bekliyor: boolean
  sonBitis: number
  sonHata: number
  sonHareket: number
}

export type AdimDurumu = 'bekliyor' | 'aktif' | 'bitti' | 'hata'

export type Adim = { id: string; ad: string; durum: AdimDurumu }

export type DenetimSeviye = 'yesil' | 'sari' | 'kirmizi'

export type Denetim = { seviye: DenetimSeviye; ozet: string }

export type Plan = {
  adimlar: Adim[]
  onceki: number
  degisim: number
  bitis: number
}

declare module 'claude-code' {
  interface PluginState {
    'ajan-pano': {
      kartlar: Shaped<Kart[]>
      ana: Shaped<AnaDurum>
      gizli: boolean
      plan: Shaped<Plan>
      denetimGizli: boolean
    }
  }
}
