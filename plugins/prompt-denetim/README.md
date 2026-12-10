# prompt-denetim

Claude Code modu. Gönderilen her promptu, Avenox'un "1.900 Promptumdan Çıkan Tek Ders" videosundaki kurala göre değerlendirir: **Hedefim bu + Elimdekiler bu + Sınırlarım bu, kalanı sende.**

## Ne yapar
- **Yeşil (Güvenli):** prompt olduğu gibi gider; prompt kutusunun üstünde kısa sonuç bandı çıkar.
- **Sarı (Uyarı):** prompt durdurulur, panel açılır. Önerilen Hedef / Elimdekiler / Sınırlar alanları doludur, düzenlenebilir; alanlar isteğe bağlıdır. Panelin altında alanlardan oluşan "Önerilen prompt" canlı görünür. "Öneriyi gönder" ya da "Olduğu gibi gönder". "Büyüt" paneli tam pencereye alır.
- **Kırmızı (Sorunlu):** prompt durdurulur. Bağlam yetiyorsa alanlar önerilerle dolu gelir, yetmiyorsa boş kalır. Üç alan dolmadan gönder düğmesi çıkmaz.

Sarı/kırmızıda prompt düşürülmez, panel kapanana kadar bekletilir; gönderilince aynı prompt düzenlenmiş metinle geçer, eklenen görseller ve dosyalar korunur. Vazgeç ya da Escape promptu göndermez.

Değerlendirme konuşmanın bağlamıyla yapılır (`$.model.fork`); bağlam yoksa (oturumun ilk promptu) Haiku tek başına bakar. Cevap alınamazsa prompt engellenmez.

Kurallar: hedef net mi, elimdekiler (ham veri) var mı, sınırlar çizili mi, muğlak ifade var mı, yol tarifi yerine hedef mi, rol/şişirme gibi gereksiz yük var mı. "evet", "devam" gibi konuşma devamları her zaman yeşil.

## ajan-pano ile birlikte
ajan-pano açıkken masaüstünde sonuç ayrı satırda değil, ajan-pano'nun bandında görünür: ana kartta "prompt" mühürü (✓ / ! / ✕) ve kartların altında özet satırı. ajan-pano kapalıysa ya da terminaldeyse bu modun kendi satırı çıkar. Değerlendirme ve panel değişmez.

## Kullanım
- `/prompt-denetim` durum, `/prompt-denetim kapat`, `/prompt-denetim aç`, `/prompt-denetim panel` (bekleyen taslağı yeniden aç).
- Tek prompt için denetimi atla: promptun başına `~` koy.

## Kurulum (iki makine)
`/plugin install prompt-denetim --marketplace brkozkn999/berk-mods`, sonra Claude yeniden başlatılır.
