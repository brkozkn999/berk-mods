# ajan-pano

Claude Code modu. Prompt kutusunun hemen üstündeki bantta ana sohbet ve aktif alt ajanlar için birer kart gösterir: piksel Claude maskotu, yanında iki dairesel gösterge.

## Ne gösterir
- **Ana sohbet** (turuncu maskot): `5 saat` ve `hafta` halkaları hesabın 5 saatlik ve haftalık limit doluluğudur (`$.session.usage().rateLimits`). Abonelik dışında ya da ilk cevaptan önce veri yoksa halka kesikli ve `–`.
- **Alt ajanlar** (aynı maskot, ajan kimliğine göre sabit rastgele renk; en çok 5): `bağlam` halkası ajanın bağlam penceresi doluluğu, `pay` halkası oturum maliyetindeki payı. Limit pencereleri hesap geneli olduğu için ajan başına 5 saatlik/haftalık yüzde yok; bu iki halka ajanın kendi verisi.
- Halka rengi: %60 altı yeşil, %60-85 turuncu, %85 ve üstü kırmızı. Üzerine gelince ipucu (sıfırlanma zamanı, token, dolar).
- Kartın altındaki isme tıklamak o alt ajanın sohbetini açar; "Ana sohbet" ana görünüme döner.

## Maskot durumları
| Durum | Ne zaman |
| --- | --- |
| working (düşünüyor) | tur ya da alt ajan çalışıyor |
| done (ters takla) | tur cevapla bitti (3,5 sn), alt ajan tamamlandı (4 sn) |
| drowsy (uyuklar, arada irkilir) | 5 dakikadır hareket yok; alt ajanda `idle` |
| sleeping (sümük baloncuğu) | prompt cache soğudu (oturum soğuk) |
| waiting (el sallar, ?) | AskUserQuestion cevabı bekleniyor; alt ajanda `waiting` |
| error (x gözler, yıldızlar) | tur hata/ret ile bitti (8 sn); alt ajan failed/killed |
| spawn (pof diye belirir) | alt ajan yeni başladı |
| idle (nefes, göz kırpar) | geri kalan her an |

## Adım barı
Ajan bir görev listesi tuttuğunda kartların üstünde bir ilerleme barı çıkar: her adım bir düğüm (yeşil bitti, turuncu nabız atan aktif, gri bekliyor, kırmızı hata), her düğümün altında adımın kısa adı (aktif olan kalın ve turuncu). 5 adıma kadar adlar tek sırada, 6-10 adımda iki sıraya dönüşümlü dizilir; sığmayan ad `…` ile kırpılır, tam adı düğümün ipucunda. Maskot aktif düğümün üstünde durur, adım değişince bir sonraki düğüme zıplar. Son adım aktif olunca zıplama yerine sevinç zıplaması oynar: maskot daha yükseğe sıçrar, bir kolu havada kendi ekseninde döner (ön, yan, arka, yan) ve kıvılcımlarla iner.
- Kaynak: modelin kendi plan araçları dinlenir, ek prompt ya da araç yok. `TodoWrite`, `TaskCreate`/`TaskUpdate` ve masaüstü uygulamanın görev listesi (`update_plan`: `items`, `advance`, `done`, `start`; `wrap_up` hepsini bitirir). Yalnız ana sohbetin listesi.
- Hepsi bitince bar 20 sn kalır, sonra kapanır; yeni tur başlarken bitmiş bar temizlenir.
- Fikir zycck/claude-mods `plan-progress`'ten; görsel dil ajan-pano'nun.

## Prompt denetimi (prompt-denetim ile birleşik bant)
prompt-denetim modunun son değerlendirmesi ajan-pano'nun içinde gösterilir; iki mod ayrı satırlar yerine tek bant olur.
- Ana kartın üçüncü halkası "prompt" mühürüdür: ✓ Güvenli (yeşil), ! Uyarı (turuncu), ✕ Sorunlu (kırmızı), halkalarla aynı renkler.
- Kartların altında renkli işaretli bir satır seviyeyi ve özetin tamamını gösterir (kırpılmaz, sarılır); "Gizle" o satırı ve mühürü kaldırır, bir sonraki promptta geri gelir.
- Masaüstünde prompt-denetim'in kendi satırı bant listesinden çıkarılır (`AbovePromptList`); terminalde ve ajan-pano gizliyken (`/ajan-pano`) prompt-denetim kendi satırını gösterir, böylece bilgi hiçbir durumda kaybolmaz.
- prompt-denetim'in değerlendirmesi, paneli, `/prompt-denetim kapat` ve kendi Gizle durumu aynen geçerlidir; ajan-pano yalnız onun `son`, `acik`, `bantGizli` değerlerini okur.

## Sesler
`sounds/` altında dört kısa WAV (earshot, cam teması, 0,2-0,5 sn):
| Ses | Ne zaman |
| --- | --- |
| `adim` | aktif adım değişti |
| `girdi` | AskUserQuestion ya da ExitPlanMode: senden cevap bekleniyor |
| `bitti` | listedeki her adım bitti; liste yoksa 15 sn'den uzun süren tur cevapla bitti |
| `hata` | bir adım hata aldı ya da tur hata/ret ile bitti |

Windows'ta motorun oynatıcısı sessiz kalabildiği için ses PowerShell `Media.SoundPlayer` ile çalar; diğer sistemlerde `$.audio.play`.

## Kullanım
- `/ajan-pano`: bandı gizler ya da gösterir.
- `/ajan-pano-ses`: sesleri kapatır ya da açar (oturumlar arası hatırlanır).
- Terminalde Svg olmadığı için tek satır metin özeti çıkar; adım barı `■■▶□□ Adım 3/5` biçiminde.
- Test: `claude plugin test .` (`tests/bar.test.tsx`).

## Yerleşim
- Kart 96x46: maskot ve iki küçük halka yan yana, altında ad (13 harfe kırpılır) ve durum. Kartlar sarılır: dar bantta alt satıra iner, yatay kaydırma ya da gizleme yok.
- Bar en çok 480 px; bant daha darsa motor onu orantılı küçültür (Svg'ye sabit genişlik verilmez).
- Önizleme: `tests/onizleme.test.tsx` 8 durumu (yalnız ana kart, 1-5 alt ajan, bar yok ve 2-10 adım) çizer. `claude plugin test . | findstr ONIZ>>` çıktısını satır başındaki `ONIZ>>` olmadan bir `.jsonl` dosyasına yazıp `py -3 kaynak/bant_onizleme.py <jsonl> <html>` ile 420/560/760 px ve koyu/açık temada tek sayfaya dökülür; taşan öğe kırmızı çerçeveyle işaretlenir.

## Animasyonlar
`hooks/sprites.ts` üretilmiş dosyadır, elle yazılmaz. Kaynağı `kaynak/sprite_derle.py`:
- `kaynak/sheets/` altında `manifest.json` + sheet'ler varsa (agy ile üretilen, 16:9, 4x2 kare ızgarası) onları 16x16 piksel ızgaraya çevirir.
- Yoksa ya da bir durumun sheet'i eksikse kodla çizilmiş yedek animasyonu kullanır.
- Yeniden üret: `py -3 kaynak/sprite_derle.py`, kontrol: `py -3 kaynak/onizleme.py` → `kaynak/onizleme.html`.
- agy brief'leri: `kaynak/BRIEF.md` (durumlar), `kaynak/BRIEF-hop.md` (zıplama, `hop` sheet'i), `kaynak/BRIEF-sevinc.md` (son adım sevinci, `sevinc` sheet'i). agy görsel üretimi 2026-12-10'da HTTP 500 verdiği için şu an yedek kareler kullanılıyor.

## Kurulum (iki makine)
`/plugin install ajan-pano --marketplace brkozkn999/berk-mods`, sonra Claude yeniden başlatılır. prompt-denetim ile birlikte kurulursa tek bant olur.
