# Faz 318: Bu dönem denkliğiyle alınan ders haritada ikinci kez yazılmıyor

Kaynak: 128 lisans programında planını harfiyen izleyen örnek öğrenci (1, 3, 5, 7. yarıyıl; 492 durum). 49 programda, 119 durumda, sıradaki 184 ders bu dönem yalnız resmî denkliğiyle açılıyor; öneri denk dersi koyuyor (ARC 209E yerine MIM 209E, Faz 117).

Yol haritası "bu dönem alınıyor" derken yalnız aynı kodu arıyordu. MIM 209E seçilince ARC 209E karşılanmamış sayılıyor, bir de gelecek Güz'e yazılıyordu. ARC 3. yarıyılda dört ders böyle iki kez planlanıyordu; o dönemlerin yeri dolduğu için arkadaki dersler de kayıyordu.

Artık bu dönemin dersleri plan yuvalarıyla aynı kuralla (`expand_with_equivalences`) sayılıyor: denklik hangi yuvayı dolduruyorsa o ders haritadan çıkıyor. İki dersin birlikte saydırdığı denklikte (A + B ≡ C) yalnız biri alınıyorsa C planda kalıyor.

Test: `tests/test_faz318_harita_denk_ders.py`.
