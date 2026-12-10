# berk-mods

Claude Code için iki küçük eklenti (mod). İkisi birlikte çalışır, ayrı ayrı da kurulabilir.

- **ajan-pano:** Yazı kutusunun üstünde bir bant gösterir. Kullanım limitini, çalışan ajanları ve görev listesinin ilerlemesini bir bakışta görürsün.
- **prompt-denetim:** Göndermeden önce yazdığın isteği kontrol eder. Eksik ya da belirsizse seni uyarır ve daha iyi bir hâlini önerir.

## Görünümler

ajan-pano görüntüleri, modun kendi önizleme testinin ürettiği çizimlerden hazırlandı. prompt-denetim panelleri, kodundaki metin ve düzenle çizilmiş temsili görüntülerdir; canlı ekran görüntüsü değil. Hepsi örnek veriyle hazırlandı. Açık ve koyu temada otomatik değişir.

![Demo: istek yazılır, denetim uyarır, öneri gönderilir](gorseller/demo.gif)

### Denetim sonucu: yeşil, sarı, kırmızı

**Yeşil (Güvenli).** İstek olduğu gibi gider, tek satır sonuç kalır.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/denetim-yesil-acik.png">
  <img src="gorseller/denetim-yesil-koyu.png" alt="Yeşil denetim satırı" width="520">
</picture>

**Sarı (Uyarı).** İstek durur. Öneri hazır gelir; düzenleyip gönderirsin.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/denetim-sari-acik.png">
  <img src="gorseller/denetim-sari-koyu.png" alt="Sarı denetim paneli" width="520">
</picture>

**Kırmızı (Sorunlu).** İstek durur. Alanlar dolmadan gönder düğmesi çıkmaz.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/denetim-kirmizi-acik.png">
  <img src="gorseller/denetim-kirmizi-koyu.png" alt="Kırmızı denetim paneli" width="520">
</picture>

### ajan-pano bandı

**Yalnız ana sohbet, denetim yeşil.** Üçüncü halka "prompt" mührüdür.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-yesil-acik.png">
  <img src="gorseller/ajan-pano-yesil-koyu.png" alt="Ajan-pano, yalnız ana sohbet" width="560">
</picture>

**Görev listesi var, 2 adım.**

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-iki-adim-acik.png">
  <img src="gorseller/ajan-pano-iki-adim-koyu.png" alt="Ajan-pano, 2 adım" width="560">
</picture>

**Üç adım, üç ajan, denetim yok.** Mühür ve özet satırı çıkmaz.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-uc-adim-acik.png">
  <img src="gorseller/ajan-pano-uc-adim-koyu.png" alt="Ajan-pano, 3 adım" width="560">
</picture>

**Sarı denetim, bir alt ajan, 5 adım.**

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-sari-bir-ajan-acik.png">
  <img src="gorseller/ajan-pano-sari-bir-ajan-koyu.png" alt="Ajan-pano, sarı denetim" width="560">
</picture>

**Sarı denetim, 7 adım.** Adım adları iki sıraya dizilir.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-sari-yedi-adim-acik.png">
  <img src="gorseller/ajan-pano-sari-yedi-adim-koyu.png" alt="Ajan-pano, 7 adım" width="560">
</picture>

**Kırmızı denetim, beş alt ajan, 10 adım.**

<picture>
  <source media="(prefers-color-scheme: light)" srcset="gorseller/ajan-pano-kirmizi-bes-ajan-acik.png">
  <img src="gorseller/ajan-pano-kirmizi-bes-ajan-koyu.png" alt="Ajan-pano, kırmızı denetim, 10 adım" width="560">
</picture>

## Kurulum

Gerekenler: Claude Code 2.1.275 veya üstü. Repo özel (private) olduğu için GitHub'da erişimin olmalı; erişim yoksa Berk'ten iste.

Claude Code'a sırayla yaz:

```
/plugin marketplace add brkozkn999/berk-mods
```
```
/plugin install ajan-pano@berk-mods
```
```
/plugin install prompt-denetim@berk-mods
```

Sonra Claude Code'u kapatıp yeniden aç. Bir istek gönder. Kutunun üstünde bant çıkıyorsa kurulum tamam.

Kaldırmak için: `/plugin uninstall ajan-pano@berk-mods` ve `/plugin uninstall prompt-denetim@berk-mods`.

## ajan-pano ne yapar

- **Limit halkaları:** "5 saat" ve "hafta" halkaları hesabının kullanım limitinin ne kadarını harcadığını gösterir. Yeşil rahat, turuncu dikkat, kırmızı dolmak üzere.
- **Ajan kartları:** Claude arka planda yardımcı ajan çalıştırırsa her biri için bir kart çıkar. Karta tıklayınca o ajanın sohbeti açılır.
- **Adım barı:** Claude bir görev listesi tutuyorsa, adımlar bir ilerleme çizgisi olarak görünür. Son adım bitince küçük bir kutlama animasyonu oynar.
- **Maskot:** Küçük piksel maskot durumu anlatır: çalışıyor, bitti, bekliyor, hata aldı.
- **Sesler:** Adım değişince, senden cevap beklenince, iş bitince ve hata olunca kısa bir ses çalar. Windows'ta çalışır, diğer sistemlerde sessiz kalabilir.
- **Komutlar:** `/ajan-pano` bandı gizler ya da gösterir. `/ajan-pano-ses` sesleri kapatır ya da açar.

## prompt-denetim ne yapar

Her istekte şunu sorar: hedef net mi, Claude'un işi yapması için gereken bilgi var mı, dokunulmayacak yerler söylenmiş mi.

- **Yeşil (Güvenli):** İstek olduğu gibi gider.
- **Sarı (Uyarı):** İstek durur, bir panel açılır. Önerilen düzeltmeyi görürsün. İstersen düzenler, istersen olduğu gibi gönderirsin.
- **Kırmızı (Sorunlu):** İstek durur. Hedef, elimdekiler ve sınırlar alanları dolmadan gönderemezsin.

Kısa devam cümleleri ("evet", "devam et") her zaman yeşildir.

- **Atlamak için:** İsteğin başına `~` koy.
- **Komutlar:** `/prompt-denetim kapat`, `/prompt-denetim aç`, `/prompt-denetim panel`.

İkisi birlikte kuruluysa denetim sonucu ajan-pano bandında görünür: kartta küçük bir mühür, altında tek satır özet. "Gizle" bir sonraki isteğe kadar saklar.

## Güvenlik

Her ikisi de senin bilgisayarında, Claude Code'un içinde çalışır. Kodlarda dışarıya bağlanan (internet) bir kısım yok; kendi sunucusu, takip aracı ya da hesap girişi yok.

**ajan-pano**
- Okur: limit durumunu, çalışan ajanların listesini, görev listesini ve prompt-denetim'in son sonucunu. Hepsi Claude Code'un zaten bildiği bilgidir.
- Yazar: yalnız bandı gösterir ve ses ayarını Claude Code'un kendi ayar alanında saklar.
- Çalıştırdığı tek program: Windows'ta ses çalmak için PowerShell. Yalnız paketle gelen dört kısa ses dosyasını çalar.
- Dosyalarına, kodlarına ya da sohbet içeriğine dokunmaz.

**prompt-denetim**
- Yazdığın isteği, değerlendirmek için Claude'a gönderir. Yeni bir kuruma ya da servise veri gitmez; zaten konuştuğun modele gider.
- Cevap alınamazsa isteğini engellemez, olduğu gibi gönderir.
- Dosya okumaz, dosya yazmaz, komut çalıştırmaz.

Kurmadan önce kodu incelemek istersen: `plugins/` altındaki her klasörde `hooks/register.tsx` ana dosyadır.

## Artıları ve eksileri

![Artılar ve eksiler](gorseller/grafik-artilar-eksiler.svg)

### Ayrıntı

- Limitin dolmak üzere olduğunu çalışırken görürsün, sürpriz yaşamazsın.
- Ajanlar ve görev listesi tek bakışta okunur; uzun işlerde ne olduğunu sormak gerekmez.
- Belirsiz istekler, yanlış işe harcanan zamandan ve token'dan önce yakalanır.
- Önerilen hâl hazır gelir, sıfırdan yazmazsın.
- İstediğin an kapatabilirsin; iki mod da birbirine bağlı değil.

## Maliyet

- **ajan-pano:** Model çağrısı yapmaz. Ek token harcamaz.
- **prompt-denetim:** Gönderdiğin her istek için bir ek model çağrısı yapar. Önce sohbetin bağlamıyla bakar. Oturumun ilk isteğinde bağlam yoksa küçük modeli (Haiku) kullanır. Bu çağrılar limitinden ve token'ından yer. Harcamayı ölçmedim; sohbet uzadıkça artar. Bir de her istekte kısa bir bekleme ("Prompt denetleniyor…") olur.
- **Azaltmak için:** Küçük işlerde isteğin başına `~` koy ya da `/prompt-denetim kapat` yaz.

![İstek başına ek token, yaklaşık](gorseller/grafik-token.svg)

Rakamlar tahmindir, ölçülmedi. Kural şablonu yaklaşık 2.100 karakterdir; Türkçede bu kabaca 800 token eder. Karar çıktısı yaklaşık 250 token sayıldı. Sohbet bağlamı, sohbetin kendi uzunluğu kadardır.

## Sorun olursa

- Bant çıkmıyor: Claude Code'u yeniden aç. Sürümün 2.1.275 veya üstü mü bak.
- Ses gelmiyor: Windows dışında sessiz kalması normaldir. `/ajan-pano-ses` ile açık olduğundan emin ol.
- Denetim işini yavaşlatıyor: `/prompt-denetim kapat`.
