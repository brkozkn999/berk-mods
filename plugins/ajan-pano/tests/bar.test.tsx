import { expect, test } from 'claude-code/testing'

const BANT = { plugin: 'ajan-pano', component: 'AbovePrompt', props: { hasSurvey: false } } as const

test('plan adımları barda görünür, ilerleyince maskot zıplar ve ses çalar', async ($, on) => {
  const sesler: string[] = []
  on('command.register', (_, e) => ({ value: { command: (e as { name: string }).name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { rateLimits: [], cost: { usd: 0 }, promptCache: { isWarm: true } } }))
  on('agent.list', () => ({ value: [] }))
  on('clock.every', () => ({ value: {} }))
  on('clock.now', () => ({ value: Date.now() }))
  on('store.get', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    sesler.push(String((e as { init?: { env?: Record<string, string> } }).init?.env?.AJAN_PANO_WAV ?? ''))
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('audio.play', (_, e) => {
    sesler.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({
    tool: 'mcp__ccd_turn__update_plan',
    items: [
      { content: 'Kodu incele', status: 'in_progress' },
      { content: 'Barı yaz', status: 'pending' },
      { content: 'Doğrula', status: 'pending' },
    ],
  } as never)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', advance: true } as never)

  const ui = await $.ui.mount({ ...BANT, surface: 'desktop' } as never)
  const svg = await ui.find({ type: 'Svg', alt: /Adım 2\/3/ } as never)
  const kaynak = String((svg as { props?: { source?: string } } | undefined)?.props?.source ?? '')
  expect(kaynak).toContain('animateTransform')
  expect(kaynak).toContain('>Barı yaz</text>')
  expect(kaynak).toContain('>Kodu incele</text>')
  await ui.unmount()
})

test('son adım aktif olunca maskot dönerek sevinç zıplaması yapar', async ($, on) => {
  const sesler: string[] = []
  on('command.register', (_, e) => ({ value: { command: (e as { name: string }).name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { rateLimits: [], cost: { usd: 0 }, promptCache: { isWarm: true } } }))
  on('agent.list', () => ({ value: [] }))
  on('clock.every', () => ({ value: {} }))
  on('clock.now', () => ({ value: Date.now() }))
  on('store.get', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    sesler.push(String((e as { init?: { env?: Record<string, string> } }).init?.env?.AJAN_PANO_WAV ?? ''))
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('audio.play', (_, e) => {
    sesler.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({
    tool: 'mcp__ccd_turn__update_plan',
    items: [
      { content: 'Kodu incele', status: 'completed' },
      { content: 'Barı yaz', status: 'in_progress' },
      { content: 'Doğrula', status: 'pending' },
    ],
  } as never)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', advance: true } as never)

  const ui = await $.ui.mount({ ...BANT, surface: 'desktop' } as never)
  const svg = await ui.find({ type: 'Svg', alt: /Adım 3\/3/ } as never)
  const kaynak = String((svg as { props?: { source?: string } } | undefined)?.props?.source ?? '')
  expect(kaynak).toContain('type="translate"')
  expect(kaynak).toContain('dur="0.8s" fill="freeze"/><set')
  await ui.unmount()
})
