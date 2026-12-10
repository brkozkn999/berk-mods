import { expect, test } from 'claude-code/testing'

const YESIL = JSON.stringify({ seviye: 'yesil', ozet: 'Net.', kurallar: [], oneri: { hedef: '', elimdekiler: '', sinirlar: '' } })
const KIRMIZI = JSON.stringify({
  seviye: 'kirmizi',
  ozet: 'Belirsiz.',
  kurallar: [{ ad: 'Hedef', durum: 'hata', not: 'yok' }],
  oneri: { hedef: '', elimdekiler: '', sinirlar: '' },
})

const gonder = (text: string) =>
  ({ text, origin: { kind: 'composer' }, isMeta: false }) as never

const hazirla = (on: Parameters<Parameters<typeof test>[1]>[1], cevap: string) => {
  on('command.register', (_, e) => ({ value: { command: (e as { name: string }).name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('prompt.submit', (_, e) => ({ text: (e as { text: string }).text }))
  on('model.fork', () => ({ value: { isAnswered: true, text: cevap } }) as never)
}

test('yeşil karar: prompt değişmeden geçer', async ($, on) => {
  hazirla(on, YESIL)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const sonuc = await $.prompt.submit(gonder('README dosyasındaki yazım hatalarını düzelt, gerisine dokunma'))
  expect(JSON.stringify(sonuc)).toContain('README')
})

test('~ ile başlayan prompt denetimi atlar ve ~ kalkar', async ($, on) => {
  hazirla(on, KIRMIZI)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const sonuc = await $.prompt.submit(gonder('~ham prompt'))
  expect(JSON.stringify(sonuc)).toContain('ham prompt')
  expect(JSON.stringify(sonuc)).not.toContain('~ham')
})

test('/prompt-denetim kapat denetimi kapatır, aç geri açar', async ($, on) => {
  hazirla(on, KIRMIZI)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const kapat = await $.command.run({ command: 'prompt-denetim', args: 'kapat' } as never)
  expect(JSON.stringify(kapat)).toContain('kapalı')
  const ac = await $.command.run({ command: 'prompt-denetim', args: 'aç' } as never)
  expect(JSON.stringify(ac)).toContain('açık')
})

test('/prompt-denetim panel: taslak yokken bilgi verir', async ($, on) => {
  hazirla(on, YESIL)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run({ command: 'prompt-denetim', args: 'panel' } as never)
  expect(JSON.stringify(r)).toContain('Bekleyen taslak yok')
})

test('bant: karar yokken boş, karardan sonra seviye ve özet görünür', async ($, on) => {
  hazirla(on, YESIL)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const BANT = { plugin: 'prompt-denetim', component: 'AbovePrompt', props: { hasSurvey: false }, surface: 'desktop' } as never
  const once = await $.ui.mount(BANT)
  expect(await once.find({ type: 'Text', text: /Güvenli/ } as never)).toBeUndefined()
  await once.unmount()
  await $.prompt.submit(gonder('README dosyasındaki yazım hatalarını düzelt'))
  const sonra = await $.ui.mount(BANT)
  expect(await sonra.find({ type: 'Text', text: /Net\./ } as never)).toBeDefined()
  await sonra.unmount()
})
