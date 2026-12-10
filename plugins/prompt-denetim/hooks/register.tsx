import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Kural, Seviye, SonSonuc, Taslak } from '../types'

const PANEL = 'prompt-denetim'
const ATLA = '~'

const taslak = atom({ plugin: 'prompt-denetim', key: 'taslak' } as const, null, { shape: 'taslak-1' })
const son = atom({ plugin: 'prompt-denetim', key: 'son' } as const, null, { shape: 'son-1' })
const acik = atom({ plugin: 'prompt-denetim', key: 'acik' } as const, true)
const bantGizli = atom({ plugin: 'prompt-denetim', key: 'bantGizli' } as const, false)

const KURALLAR = `Değerlendirme kuralları (Avenox "1.900 prompt" dersinden):
1. Hedef: Ne istendiği ve iş ne olunca bitmiş sayılacağı net mi? Yol tarifi değil, hedef.
2. Elimdekiler: Model işi yapacak veriyi, kaynağı, örneği, dosyayı ya da ham metni alıyor mu (ya da konuşmada zaten var mı)? Özet yerine ham veri ("maili özetledim" yerine maili yapıştırmak).
3. Sınırlar: Dokunulmayacak yerler, istenmeyen şeyler, marka/ton kuralları belirtilmiş mi? Sadece pozitif istek sınır vermez.
4. Netlik: Muğlak ifade yok mu ("biraz daha büyük olsun sanki" yerine "maskotu %30 büyüt, gerisine dokunma")?
5. Hedef, adım değil: Emin olunmayan konuda adım adım mikro yönetim ("önce şu dosyayı aç, sonra şu fonksiyonu yaz") yerine uçtan uca hedef ve "kalanı sende" alanı.
6. Gereksiz yük yok: Rol atama ("sen 20 yıllık uzmansın"), şişirme, her detaya inme yok; kısa ve net daha iyi.

Seviye:
- yesil: Hedef net ve iş için gereken bağlam var (promptta ya da konuşmada). Konuşmanın doğal devamı olan kısa cevaplar ("evet", "devam", "1'i yap", "commit'le", soruya cevap) ve basit sorular her zaman yeşil.
- sari: İş yapılabilir ama kurallardan biri ya da birkaçı zayıf; düzeltmek sonucu iyileştirir.
- kirmizi: Hedef belirsiz, muğlak ya da işi yapacak bağlam hiç yok; model tahmin yürütmek zorunda kalır.

Öneri: Sarı ve kırmızıda promptu üç alana yeniden yaz: hedef, elimdekiler, sinirlar. Her alanı promptun kendisinden ve konuşmanın bağlamından çıkarabildiğin kadar somut, kullanıma hazır cümlelerle doldur; sarıda en az hedef her zaman dolu olur. Bir alan için ne promptta ne konuşmada hiçbir bilgi yoksa boş string bırak, kullanıcı dolduracak. Uydurma. Kullanıcının dilinde yaz. Yeşilde öneri alanları boş kalır.`

const SEKIL = `Yalnız şu JSON'u döndür, başka hiçbir şey yazma:
{"seviye":"yesil|sari|kirmizi","ozet":"tek kısa cümle","kurallar":[{"ad":"Hedef","durum":"ok|uyari|hata","not":"kısa"},{"ad":"Elimdekiler","durum":"...","not":"..."},{"ad":"Sınırlar","durum":"...","not":"..."},{"ad":"Netlik","durum":"...","not":"..."},{"ad":"Hedef, adım değil","durum":"...","not":"..."},{"ad":"Gereksiz yük","durum":"...","not":"..."}],"oneri":{"hedef":"","elimdekiler":"","sinirlar":""}}`

const SEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['seviye', 'ozet', 'kurallar', 'oneri'],
  properties: {
    seviye: { type: 'string', enum: ['yesil', 'sari', 'kirmizi'] },
    ozet: { type: 'string' },
    kurallar: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['ad', 'durum', 'not'],
        properties: {
          ad: { type: 'string' },
          durum: { type: 'string', enum: ['ok', 'uyari', 'hata'] },
          not: { type: 'string' },
        },
      },
    },
    oneri: {
      type: 'object',
      additionalProperties: false,
      required: ['hedef', 'elimdekiler', 'sinirlar'],
      properties: {
        hedef: { type: 'string' },
        elimdekiler: { type: 'string' },
        sinirlar: { type: 'string' },
      },
    },
  },
}

type Karar = {
  seviye: Seviye
  ozet: string
  kurallar: Kural[]
  oneri: { hedef: string; elimdekiler: string; sinirlar: string }
}

const RENK: Record<Seviye, 'success' | 'warning' | 'error'> = {
  yesil: 'success',
  sari: 'warning',
  kirmizi: 'error',
}

const ETIKET: Record<Seviye, string> = {
  yesil: 'Güvenli',
  sari: 'Uyarı',
  kirmizi: 'Sorunlu',
}

const DURUM_RENK = { ok: 'success', uyari: 'warning', hata: 'error' } as const
const DURUM_ISARET = { ok: '✓', uyari: '!', hata: '✕' } as const

const coz = (metin: string): Karar | null => {
  const bas = metin.indexOf('{')
  const son = metin.lastIndexOf('}')
  if (bas < 0 || son <= bas) return null
  try {
    const k = JSON.parse(metin.slice(bas, son + 1)) as Karar
    if (!['yesil', 'sari', 'kirmizi'].includes(k.seviye)) return null
    return {
      seviye: k.seviye,
      ozet: String(k.ozet ?? ''),
      kurallar: Array.isArray(k.kurallar) ? k.kurallar : [],
      oneri: {
        hedef: String(k.oneri?.hedef ?? ''),
        elimdekiler: String(k.oneri?.elimdekiler ?? ''),
        sinirlar: String(k.oneri?.sinirlar ?? ''),
      },
    }
  } catch {
    return null
  }
}

const birlestir = (t: Taslak) => {
  const parcalar = [
    t.hedef.trim() && `Hedefim: ${t.hedef.trim()}`,
    t.elimdekiler.trim() && `Elimdekiler: ${t.elimdekiler.trim()}`,
    t.sinirlar.trim() && `Sınırlarım: ${t.sinirlar.trim()}`,
  ].filter(Boolean)
  return parcalar.length ? [...parcalar, 'Kalanı sende.'].join('\n\n') : t.orijinal
}

const PANEL_AC = { id: PANEL, title: 'Prompt denetimi', focus: true, closeOnEscape: true } as const

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'prompt-denetim',
      description: 'Prompt denetimi: aç | kapat | panel',
    })
    return next(e)
  })

  on('command.run', { command: 'prompt-denetim' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'kapat') {
      await update($, acik, () => false)
      $.ui.status(undefined)
      return { text: 'Prompt denetimi kapalı.' }
    }
    if (arg === 'aç' || arg === 'ac') {
      await update($, acik, () => true)
      return { text: 'Prompt denetimi açık.' }
    }
    if (arg === 'panel') {
      if (!(await read($, taslak))) return { text: 'Bekleyen taslak yok.' }
      await $.ui.open(PANEL_AC)
      return { text: 'Panel açıldı.' }
    }
    const durum = (await read($, acik)) ? 'açık' : 'kapalı'
    return { text: `Prompt denetimi ${durum}. Kullanım: /prompt-denetim aç | kapat | panel. Tek prompt için denetimi atlamak: başına ${ATLA} koy.` }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind !== 'composer' || e.command || e.isMeta || e.turnId) return next(e)
    if (e.text.startsWith(ATLA)) return next({ ...e, text: e.text.slice(ATLA.length).trimStart() })
    if (!(await read($, acik))) return next(e)
    if (e.text.trim().length === 0) return next(e)

    $.ui.status('Prompt denetleniyor…')
    const istek = `${KURALLAR}\n\n${SEKIL}\n\nAşağıdaki promptu, bu konuşmanın bağlamını da göz önüne alarak değerlendir. Aracın yok, düşünmeden hemen cevap ver.\n\n<prompt>\n${e.text}\n</prompt>`

    let karar: Karar | null = null
    const fork = await $.model.fork({ prompt: istek })
    if (fork.isAnswered) karar = coz(fork.text)
    if (!karar) {
      const tek = await $.model.complete({
        model: 'haiku',
        prompt: `${KURALLAR}\n\n${SEKIL}\n\nKonuşma bağlamı yok; promptu tek başına değerlendir.\n\n<prompt>\n${e.text}\n</prompt>`,
        schema: SEMA,
        maxTokens: 1500,
        timeoutMs: 20000,
      })
      if (tek.isAnswered) karar = coz(tek.text)
    }

    if (!karar) {
      $.ui.status(undefined)
      $.ui.toast('Prompt denetimi cevap alamadı, prompt olduğu gibi gitti.')
      return next(e)
    }

    const sonuc: SonSonuc = { seviye: karar.seviye, ozet: karar.ozet }
    await update($, son, () => sonuc)
    await update($, bantGizli, () => false)
    $.ui.status(`● ${ETIKET[karar.seviye]}`)

    if (karar.seviye === 'yesil') {
      await update($, taslak, () => null)
      return next(e)
    }

    const yeni: Taslak = {
      seviye: karar.seviye,
      ozet: karar.ozet,
      kurallar: karar.kurallar,
      orijinal: e.text,
      hedef: karar.oneri.hedef || (karar.seviye === 'sari' ? e.text : ''),
      elimdekiler: karar.oneri.elimdekiler,
      sinirlar: karar.oneri.sinirlar,
    }
    await update($, taslak, () => yeni)
    const kapanis = await $.ui.open({ ...PANEL_AC, wait: true })
    await update($, taslak, () => null)
    $.ui.status(undefined)

    if (!kapanis.isPlaced) {
      $.ui.toast('Prompt denetim paneli açılamadı, prompt olduğu gibi gitti.')
      return next(e)
    }

    const deger = kapanis.value as { metin?: string } | undefined
    if (deger?.metin) return next({ ...e, text: deger.metin })

    return {
      drop:
        karar.seviye === 'kirmizi'
          ? 'Prompt denetimi: SORUNLU. Gönderilmedi.'
          : 'Prompt denetimi: vazgeçildi, prompt gönderilmedi.',
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, son)
    if (e.props.hasSurvey || !s || (await read($, bantGizli)) || !(await read($, acik))) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={1} alignItems="center">
        <Text color={RENK[s.seviye]} bold>
          ● {ETIKET[s.seviye]}
        </Text>
        <Text dimColor wrap="wrap">
          {s.ozet}
        </Text>
        <Button key="gizle" label="Gizle" plain onPress={() => update($, bantGizli, () => true)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANEL }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const t = await read($, taslak)
    if (!t) {
      return (
        <Box flexDirection="column" padding={1}>
          <Text dimColor>Bekleyen taslak yok.</Text>
        </Box>
      )
    }

    const zorunlu = t.seviye === 'kirmizi'
    const eksik = [
      t.hedef.trim() ? null : 'Hedef',
      t.elimdekiler.trim() ? null : 'Elimdekiler',
      t.sinirlar.trim() ? null : 'Sınırlar',
    ].filter(Boolean)
    const hazir = eksik.length === 0

    const yaz = (alan: 'hedef' | 'elimdekiler' | 'sinirlar') => (deger: string) =>
      update($, taslak, x => (x ? { ...x, [alan]: deger } : x))

    const gonder = (metin: string) => $.ui.close({ id: PANEL, value: { metin } })

    const alan = (
      key: 'hedef' | 'elimdekiler' | 'sinirlar',
      baslik: string,
      ipucu: string,
      ornek: string,
      ilk?: boolean,
    ) => {
      const bos = !t[key].trim()
      return (
        <Box flexDirection="column" gap={0}>
          <Box flexDirection="row" gap={1}>
            <Text bold>{baslik}</Text>
            {bos ? (
              <Text color={zorunlu ? 'error' : 'warning'} size="caption">
                {zorunlu ? 'doldurman gerek' : 'boş'}
              </Text>
            ) : (
              <Text color="success" size="caption">
                ✓
              </Text>
            )}
          </Box>
          <Text dimColor size="caption">
            {ipucu}
          </Text>
          <Input
            key={`alan-${key}`}
            value={t[key]}
            placeholder={ornek}
            rows={3}
            submitLabel="kaydet"
            autoFocus={ilk && bos ? true : undefined}
            onInput={yaz(key)}
            onSubmit={yaz(key)}
          />
        </Box>
      )
    }

    const onerilen = birlestir(t)

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        <Box
          flexDirection="column"
          gap={0}
          borderStyle="round"
          borderColor={RENK[t.seviye]}
          paddingX={1}
          paddingY={1}
        >
          <Box flexDirection="row" justifyContent="space-between" alignItems="center">
            <Text color={RENK[t.seviye]} bold size="heading">
              ● {ETIKET[t.seviye]}
            </Text>
            <Button key="buyut" label="Büyüt" plain onPress={() => $.ui.open({ ...PANEL_AC, placement: 'full' })} />
          </Box>
          <Text wrap="wrap">{t.ozet}</Text>
          <Box flexDirection="column" gap={1} marginTop={1}>
            {t.kurallar.map(k => (
              <Box key={`kural-${k.ad}`} flexDirection="column" gap={0}>
                <Box flexDirection="row" gap={1}>
                  <Text color={DURUM_RENK[k.durum] ?? 'subtle'} bold>
                    {DURUM_ISARET[k.durum] ?? '·'}
                  </Text>
                  <Text bold>{k.ad}</Text>
                </Box>
                <Text dimColor wrap="wrap">
                  {k.not}
                </Text>
              </Box>
            ))}
          </Box>
        </Box>

        <Box flexDirection="column" gap={0}>
          <Text dimColor size="caption">
            Yazdığın prompt
          </Text>
          <Text dimColor italic wrap="wrap">
            {t.orijinal}
          </Text>
        </Box>

        {alan('hedef', '1 · Hedefim bu', 'Ne istiyorsun, ne olunca bitmiş sayarsın?', 'Örn. Giriş ekranı Google ile de çalışsın; test hesabıyla giriş yapılınca bitmiş say.', true)}
        {alan('elimdekiler', '2 · Elimdekiler bu', 'Veri, dosya, örnek, kaynak. Özet değil, ham hâli.', 'Örn. src/auth/ klasörü, mevcut e-posta girişi, Google client id .env.example içinde.')}
        {alan('sinirlar', '3 · Sınırlarım bu', 'Dokunulmayacaklar, istemediklerin. Kalanı modele bırak.', 'Örn. Mevcut e-posta akışına ve tasarıma dokunma, yeni paket ekleme.')}

        <Box flexDirection="column" gap={0} borderStyle="round" borderColor="suggestion" paddingX={1} paddingY={1}>
          <Text bold color="suggestion">
            Önerilen prompt
          </Text>
          <Text dimColor size="caption">
            Yukarıdaki alanlardan oluşur; alanı değiştirince burası da değişir.
          </Text>
          <Text wrap="wrap">{onerilen}</Text>
        </Box>

        {zorunlu && !hazir && (
          <Text color="error" size="caption" wrap="wrap">
            Göndermek için doldur: {eksik.join(', ')}
          </Text>
        )}

        <Box flexDirection="row" gap={1} flexWrap="wrap">
          {(!zorunlu || hazir) && (
            <Button
              key="gonder-duzenli"
              label={zorunlu ? 'Gönder' : 'Öneriyi gönder'}
              variant="primary"
              onPress={() => gonder(onerilen)}
            />
          )}
          {!zorunlu && (
            <Button key="gonder-orijinal" label="Olduğu gibi gönder" onPress={() => gonder(t.orijinal)} />
          )}
          <Button
            key="vazgec"
            label="Vazgeç"
            role="dismiss"
            onPress={() => $.ui.close({ id: PANEL })}
          />
        </Box>
      </Box>
    )
  })
}
