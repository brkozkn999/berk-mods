import { expect, test } from 'claude-code/testing'

const BANT = { plugin: 'ajan-pano', component: 'AbovePrompt', props: { hasSurvey: false } } as const

const ADLAR = [
  'Kodu incele',
  'Bant ölçülerini ve render akışını incele',
  'Kartları küçült',
  'Düğüm etiketlerini ekle',
  'Önizleme sayfası',
  'Tüm durumları kontrol et ve düzelt',
  'Testleri güncelle',
  'Canlı moda kopyala',
  'README',
  'Receipt yaz',
]

const AJANLAR = ['Explore', 'sonnet-isci: ajan-pano bar yerleşimi', 'Plan', 'general-purpose çok uzun adlı bir alt ajan', 'reviewer']

type Dugum = { type?: string; props?: Record<string, unknown>; children?: Dugum[]; text?: string }

const SENARYOLAR: Array<[number, number, string | null]> = [
  [0, 0, 'yesil'],
  [0, 2, null],
  [1, 5, 'sari'],
  [3, 7, 'sari'],
  [5, 10, 'kirmizi'],
  [5, 0, 'yesil'],
  [2, 3, null],
  [4, 6, 'kirmizi'],
]

const OZETLER: Record<string, string> = {
  yesil: 'Hedef, elimdekiler ve sınırlar net; prompt olduğu gibi gitti.',
  sari: 'Sınırlar eksik: neyin değişmemesi gerektiği yazılmamış. Önerilen prompt panelde, düzenleyip gönderebilirsin.',
  kirmizi: 'Hedef belirsiz; elimdekiler ve sınırlar yok. Prompt gönderilmedi, panelde alanları doldur.',
}

for (const [alt, adim, seviye] of SENARYOLAR) {
  test(`önizleme ${alt} alt ajan, ${adim} adım, denetim ${seviye ?? 'yok'}`, async ($, on) => {
    on('state.get', ($$, e, next) => {
      const ref = e as unknown as { plugin: string; key: string }
      if (ref.plugin !== 'prompt-denetim') return (next as unknown as (x: unknown) => unknown)(e) as never
      if (ref.key === 'son') return { value: { value: seviye ? { seviye, ozet: OZETLER[seviye] } : null, version: 1 } } as never
      return { value: { value: ref.key === 'acik', version: 1 } } as never
    })
    on('command.register', (_, e) => ({ value: { command: (e as { name: string }).name } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.usage', () => ({
      value: {
        rateLimits: [
          { kind: 'five_hour', percentUsed: 42, resetsAt: Date.now() + 3600000 },
          { kind: 'seven_day', percentUsed: 88, resetsAt: Date.now() + 86400000 },
        ],
        cost: { usd: 4 },
        promptCache: { isWarm: true },
      },
    }))
    on('agent.list', () => ({
      value: AJANLAR.slice(0, alt).map((ad, i) => ({
        id: `a${i}`,
        name: ad,
        type: 'general-purpose',
        status: i % 2 ? 'completed' : 'running',
        tokenCount: 20000 * (i + 1),
        contextWindowSize: 200000,
        cost: { usd: 0.4 * (i + 1) },
        hasRow: true,
        startTime: i,
      })),
    }))
    on('clock.every', () => ({ value: {} }))
    on('clock.now', () => ({ value: Date.now() }))
    on('store.get', () => ({ value: false }))
    on('tool.call', () => ({ result: {} }))

    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    if (adim > 0) {
      const aktif = Math.floor(adim / 2)
      await $.tool.call({
        tool: 'mcp__ccd_turn__update_plan',
        items: ADLAR.slice(0, adim).map((ad, i) => ({ content: ad, status: i < aktif ? 'completed' : i === aktif ? 'in_progress' : 'pending' })),
      } as never)
    }
    await $.command.run({ command: 'ajan-pano' } as never).catch(() => undefined)
    await $.command.run({ command: 'ajan-pano' } as never).catch(() => undefined)
    await new Promise(r => setTimeout(r, 50))

    const ui = await $.ui.mount({ ...BANT, surface: 'desktop' } as never)
    const agac = (ui as unknown as { tree?: () => Promise<Dugum> }).tree ? await (ui as unknown as { tree: () => Promise<Dugum> }).tree() : undefined
    const svgler = await ui.findAll({ type: 'Svg' } as never)
    const metinler = await ui.findAll({ type: 'Text' } as never)
    const dugmeler = await ui.findAll({ type: 'Button' } as never)
    console.log(
      'ONIZ>>' +
        JSON.stringify({
          alt,
          adim,
          seviye,
          agac: agac ?? null,
          svg: (svgler as Dugum[]).map(x => ({ source: x.props?.source, width: x.props?.width, height: x.props?.height })),
          metin: (metinler as Dugum[]).map(x => x.text),
          dugme: (dugmeler as Dugum[]).map(x => x.text),
        }),
    )
    expect((svgler as Dugum[]).length).toBe(alt + 1 + (adim > 0 ? 1 : 0))
    await ui.unmount()
  })
}
