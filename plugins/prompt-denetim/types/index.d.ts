export type Seviye = 'yesil' | 'sari' | 'kirmizi'

export type KuralDurumu = 'ok' | 'uyari' | 'hata'

export type Kural = { ad: string; durum: KuralDurumu; not: string }

export type Taslak = {
  seviye: Seviye
  ozet: string
  kurallar: Kural[]
  orijinal: string
  hedef: string
  elimdekiler: string
  sinirlar: string
}

export type SonSonuc = { seviye: Seviye; ozet: string }

declare module 'claude-code' {
  interface PluginState {
    'prompt-denetim': {
      taslak: Shaped<Taslak | null>
      son: Shaped<SonSonuc | null>
      acik: boolean
      bantGizli: boolean
    }
  }
}
