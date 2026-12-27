# Faz 307: Arşiv sunucusu doluyken site beklemiyor, saatlerini yitirmiyor

Kaynak: 27.12.2026, Faz 306'nın kendi yayını. raw.githubusercontent o saatte hâlâ hata veriyordu ve Faz 306'nın "bekle, yeniden dene"si `http.download`u kullanan her yere uygulanmıştı. Site yayını geçen yılın saatlerini ve geçmiş hocaları yüzlerce küçük dosyadan topluyor: 38 saniyelik adım 15 dakikalık sınırına takıldı. Yayın durduruldu; sitede bir önceki sürüm kaldı.

- Yeniden deneme yalnız onsuz işin durduğu beş günlük dosyada (`ituhelper.fetch_all`).
- Geçmiş görüntüler değişmediği için bir kez inen CSV yeniden istenmiyor; arşiv listeleri inmezse son inen kullanılıyor. `pages.yml`de önbellek iki arşiv adımının da önüne geçti (yalnız ikincisinin önündeydi).
- Önceden arşiv o an kapalıysa site geçen yılın saatleri olmadan yayınlanıyordu: yol haritası o mevsimde çakışmaya bakamıyordu.

Test: `tests/test_faz307_arsiv_onbellegi.py` (dolu sunucu, önbellekli ve önbelleksiz).
