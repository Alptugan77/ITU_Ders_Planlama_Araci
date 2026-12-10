"""★★ FAZ 207 — KURUM İÇİ YATAY GEÇİŞ TAHMİNİ: geçmiş yılların taban
değerlendirme puanlarına göre "hangi İTÜ programlarına başvurabilirim, hangisine
yerleşme şansım var?"

Kaynak: **İTÜ Lisans Programları Yatay Geçiş, Çift Anadal Programı (ÇAP) ve
Yandal Programı Yönergesi** (Senato 07.08.2025/888, değ. 09.07.2026/916).
Metni kullanıcının yüklediği PDF'ten 10.12.2026'da okundu; formül PDF'te
resim olarak duruyor.

* 30/4, 30/6-c  Değerlendirme Puanı =
                  0.40 × (adayın ÖSYS puanı / geçmek istediği programın, adayın
                          sınava girdiği yıldaki taban puanı)
                + 0.60 × (adayın yüzlük birimdeki AGNO'su / 100)
                Eşitlikte sıra: AGNO, tamamlanan kredi, giriş yılı ÖSYM sırası.
* 30/6-e        Puan virgülden sonra beş hane.
* 8/1-d, e      Hazırlık dışında en az iki yarıyıl; başarılan kredi 30–59.99 →
                3. yarıyıla, 60–94.99 → 5. yarıyıla; dışındakiler değerlendirilmez.
* 8/1-f         3. yarıyıl: 1. ve 2. yarıyıl dersleri başarılmış, AGNO ≥ 2.50.
* 8/1-g         5. yarıyıl: ayrıca anadal planından ≥ 60 kredi, anadal ortalaması
                ≥ 2.60.
* 8/1-i         Anadalda alınan bütün dersler başarılmış olmalı.
* 8/1-c         ÖSYS puanı, programın yurt içindeki eşdeğerlerinin en düşük
                taban puanından az olmamalı (bu liste bizde yok → bilinmiyor).
* 8/1-k, l      %30 İngilizce programdan %100 İngilizce programa yalnız 3. yarıyılda.

★ AGNO'nun yüzlük karşılığı YÖK'ün 4'lük → 100'lük tablosu (1.00 = 30,
4.00 = 100; doğrusal, iki haneye KESİLEREK). 2026-2027 sonuç listesindeki
281 satırın 281'i bu formülle beş haneye kadar tutuyor (tests/test_faz207…).

Veri:
* `PROGRAMLAR[].yks` — programların YKS taban puanları (devlet, tam burslu
  satır). 2026-2027 İTÜ İçi Yatay Geçiş Sonuçları listesinde "Programın Taban
  Puanı" olarak geçenler `resmi`de (beş haneli, ÖİDB); kalanlar YÖK Atlas
  derlemesinden (üç haneli; resmi olanlarla hepsi 0.01 içinde tutuyor).
* `SONUC_*` — (program, %İngilizce, yarıyıl) → (kontenjan, yerleşen, taban,
  tavan). 2024-2025: sis.itu.edu.tr "Asil Listesi Taban Tavan Değerlendirme
  Puanları" (202510). 2026-2027: ÖİDB sonuç listesinin asil satırlarından
  hesaplandı (kontenjan listede yok → None). Kişisel veri saklanmıyor: yalnız
  program başına en düşük/en yüksek puan ve kişi sayısı.

⚠️ Tahmin: taban her yıl başvuranlara göre değişir. Bu modül "geçen yıllar
bu puan yeterdi / yetmezdi" der; yerleşmeyi garanti etmez.

Saf modül, tarayıcıda da (Pyodide) çalışır.
"""
from __future__ import annotations

import math
import re
import unicodedata
from dataclasses import dataclass, field

KAYNAK = ("İTÜ Lisans Programları Yatay Geçiş, ÇAP ve Yandal Programı Yönergesi "
          "(Senato 07.08.2025/888, değ. 09.07.2026/916)")
SONUC_ADRESI = "https://www.sis.itu.edu.tr/TR/ogrenci/lisans/cap-yandal-yatay-gecis/cap-yandal-yatay-gecis.php"
OSYS_AGIRLIK = 0.40          # md. 30/4
AGNO_AGIRLIK = 0.60          # md. 30/4
ASGARI_GNO = {3: 2.50, 5: 2.60}               # md. 8/1-f, 8/1-g
KREDI_ARALIGI = {3: (30.0, 59.99), 5: (60.0, 94.99)}   # md. 8/1-e


@dataclass(frozen=True)
class Program:
    ad: str
    ing: int                  # %30 ya da %100 İngilizce
    tur: str                  # YKS puan türü (SAY / EA)
    yks: dict = field(default_factory=dict)   # sınav yılı → YKS taban puanı
    resmi: tuple = ()         # ÖİDB listesinden doğrulanan yıllar

    @property
    def etiket(self) -> str:
        return f"{self.ad} (%{self.ing} İngilizce)"


PROGRAMLAR = [
    Program('İnşaat Mühendisliği', 30, 'SAY', {2023: 452.46, 2024: 437.87862, 2025: 454.61781, 2026: 474.125}, resmi=(2024, 2025)),
    Program('İnşaat Mühendisliği', 100, 'SAY', {2023: 476.085, 2024: 460.25531, 2025: 470.02755, 2026: 484.819}, resmi=(2024, 2025)),
    Program('Harita Mühendisliği', 30, 'SAY', {2024: 390.0292, 2025: 415.764, 2026: 448.516}, resmi=(2024,)),
    Program('Harita Mühendisliği', 100, 'SAY', {2024: 400.568, 2025: 424.08, 2026: 449.923}, resmi=()),
    Program('Çevre Mühendisliği', 30, 'SAY', {2023: 441.721, 2024: 422.30497, 2025: 442.467, 2026: 462.359}, resmi=(2024,)),
    Program('Çevre Mühendisliği', 100, 'SAY', {2023: 449.223, 2024: 430.28816, 2025: 447.683, 2026: 463.868}, resmi=(2024,)),
    Program('Mimarlık', 30, 'SAY', {2023: 472.04742, 2024: 448.09306, 2025: 454.83317, 2026: 468.299}, resmi=(2023, 2024, 2025)),
    Program('Mimarlık', 100, 'SAY', {2023: 485.23127, 2024: 462.62975, 2025: 462.12582, 2026: 471.815}, resmi=(2023, 2024, 2025)),
    Program('Şehir ve Bölge Planlaması', 30, 'SAY', {2023: 388.556, 2024: 368.069, 2025: 388.534, 2026: 413.793}, resmi=()),
    Program('Şehir ve Bölge Planlaması', 100, 'SAY', {2023: 398.115, 2024: 374.09303, 2025: 392.133, 2026: 418.974}, resmi=(2024,)),
    Program('Endüstriyel Tasarım', 100, 'SAY', {2023: 466.90285, 2024: 443.27708, 2025: 453.637, 2026: 470.407}, resmi=(2023, 2024)),
    Program('İç Mimarlık', 30, 'SAY', {2023: 436.81096, 2024: 408.945, 2025: 425.01131, 2026: 437.106}, resmi=(2023, 2025)),
    Program('Peyzaj Mimarlığı', 100, 'SAY', {2023: 401.109, 2024: 375.38, 2025: 391.58, 2026: 410.187}, resmi=()),
    Program('Makina Mühendisliği', 30, 'SAY', {2023: 515.672, 2024: 508.63864, 2025: 513.03357, 2026: 520.664}, resmi=(2024, 2025)),
    Program('Elektronik ve Haberleşme Mühendisliği', 30, 'SAY', {2023: 530.13833, 2024: 522.83058, 2025: 525.1301, 2026: 532.422}, resmi=(2023, 2024, 2025)),
    Program('Elektronik ve Haberleşme Mühendisliği', 100, 'SAY', {2023: 535.1846, 2024: 529.41707, 2025: 528.92344, 2026: 536.533}, resmi=(2023, 2024, 2025)),
    Program('Elektrik Mühendisliği', 30, 'SAY', {2023: 514.733, 2024: 507.81846, 2025: 510.72492, 2026: 518.115}, resmi=(2024, 2025)),
    Program('Elektrik Mühendisliği', 100, 'SAY', {2023: 520.68, 2024: 510.863, 2025: 512.96624, 2026: 520.597}, resmi=(2025,)),
    Program('Kontrol ve Otomasyon Mühendisliği', 30, 'SAY', {2023: 524.44174, 2024: 516.79053, 2025: 517.75196, 2026: 526.205}, resmi=(2023, 2024, 2025)),
    Program('Kontrol ve Otomasyon Mühendisliği', 100, 'SAY', {2023: 526.312, 2024: 518.01614, 2025: 518.52409, 2026: 525.721}, resmi=(2023, 2024, 2025)),
    Program('Maden Mühendisliği', 30, 'SAY', {2023: 422.628, 2024: 408.27262, 2025: 431.568, 2026: 455.701}, resmi=(2024,)),
    Program('Jeoloji Mühendisliği', 30, 'SAY', {2023: 411.51038, 2024: 392.161, 2025: 410.1, 2026: 437.338}, resmi=(2023,)),
    Program('Jeofizik Mühendisliği', 30, 'SAY', {2023: 401.989, 2024: 389.729, 2025: 408.651, 2026: 436.871}, resmi=()),
    Program('Petrol ve Doğalgaz Mühendisliği', 100, 'SAY', {2023: 451.077, 2024: 445.20194, 2025: 466.87, 2026: 487.822}, resmi=(2024,)),
    Program('Cevher Hazırlama Mühendisliği', 30, 'SAY', {2023: 398.685, 2024: 392.795, 2025: 419.177, 2026: 449.421}, resmi=()),
    Program('Kimya Mühendisliği', 30, 'SAY', {2023: 501.96303, 2024: 492.4426, 2025: 496.82307, 2026: 507.052}, resmi=(2023, 2024, 2025)),
    Program('Metalurji ve Malzeme Mühendisliği', 30, 'SAY', {2023: 497.81, 2024: 490.58027, 2025: 493.98586, 2026: 508.081}, resmi=(2024, 2025)),
    Program('Metalurji ve Malzeme Mühendisliği', 100, 'SAY', {2023: 505.751, 2024: 495.02299, 2025: 498.72943, 2026: 509.47}, resmi=(2024, 2025)),
    Program('Gıda Mühendisliği', 30, 'SAY', {2023: 457.607, 2024: 432.43606, 2025: 447.32016, 2026: 466.285}, resmi=(2024, 2025)),
    Program('İşletme Mühendisliği', 100, 'SAY', {2023: 523.3213, 2024: 513.52841, 2025: 514.08138, 2026: 521.521}, resmi=(2023, 2024, 2025)),
    Program('Endüstri Mühendisliği', 30, 'SAY', {2023: 529.98076, 2024: 519.84288, 2025: 519.7489, 2026: 525.056}, resmi=(2023, 2024, 2025)),
    Program('Endüstri Mühendisliği', 100, 'SAY', {2023: 534.14396, 2024: 524.32042, 2025: 521.49444, 2026: 526.98}, resmi=(2023, 2024, 2025)),
    Program('Ekonomi', 100, 'EA', {2023: 487.49685, 2024: 475.94136, 2025: 471.36296, 2026: 484.883}, resmi=(2023, 2024, 2025)),
    Program('Gemi İnşaatı ve Gemi Makineleri Mühendisliği', 30, 'SAY', {2023: 491.43774, 2024: 486.45833, 2025: 495.88219, 2026: 509.379}, resmi=(2023, 2024, 2025)),
    Program('Gemi ve Deniz Teknolojisi Mühendisliği', 30, 'SAY', {2023: 454.516, 2024: 463.62883, 2025: 486.14362, 2026: 496.548}, resmi=(2024, 2025)),
    Program('Matematik Mühendisliği', 30, 'SAY', {2023: 522.967, 2024: 517.55503, 2025: 522.359, 2026: 529.92}, resmi=(2024,)),
    Program('Fizik Mühendisliği', 30, 'SAY', {2023: 494.369, 2024: 483.12088, 2025: 492.48652, 2026: 504.075}, resmi=(2024, 2025)),
    Program('Kimya', 30, 'SAY', {2023: 460.804, 2024: 437.94028, 2025: 451.035, 2026: 465.678}, resmi=(2024,)),
    Program('Moleküler Biyoloji ve Genetik', 100, 'SAY', {2023: 500.475, 2024: 479.58318, 2025: 471.791, 2026: 483.897}, resmi=(2024,)),
    Program('Uçak Mühendisliği', 30, 'SAY', {2023: 531.59839, 2024: 526.27204, 2025: 528.30902, 2026: 536.078}, resmi=(2023, 2024, 2025)),
    Program('Uzay Mühendisliği', 100, 'SAY', {2023: 525.341, 2024: 518.39828, 2025: 520.37334, 2026: 526.851}, resmi=(2024, 2025)),
    Program('İklim Bilimi ve Meteoroloji Mühendisliği', 30, 'SAY', {2023: 432.855, 2024: 417.86283, 2025: 438.78269, 2026: 464.016}, resmi=(2024, 2025)),
    Program('Gemi Makinaları İşletme Mühendisliği', 30, 'SAY', {2023: 459.357, 2024: 443.89739, 2025: 457.66611, 2026: 482.499}, resmi=(2024, 2025)),
    Program('Deniz Ulaştırma İşletme Mühendisliği', 30, 'SAY', {2023: 455.401, 2024: 436.15913, 2025: 452.99272, 2026: 476.143}, resmi=(2024, 2025)),
    Program('Tekstil Mühendisliği', 100, 'SAY', {2023: 474.331, 2024: 447.81947, 2025: 445.238, 2026: 462.345}, resmi=(2024,)),
    Program('Bilgisayar Mühendisliği', 100, 'SAY', {2023: 542.06013, 2024: 536.3077, 2025: 533.13588, 2026: 533.675}, resmi=(2023, 2024, 2025)),
    Program('Yapay Zeka ve Veri Mühendisliği', 100, 'SAY', {2023: 539.202, 2024: 533.26505, 2025: 529.88486, 2026: 530.132}, resmi=(2024, 2025)),
    Program('Siber Güvenlik Mühendisliği', 100, 'SAY', {2024: 515.79972, 2025: 518.51238, 2026: 523.189}, resmi=(2024, 2025)),
    Program('Veri Bilimi ve Analitiği', 100, 'SAY', {2024: 504.33451, 2025: 508.71628, 2026: 515.235}, resmi=(2024, 2025)),
]
SONUC_2024_2025 = {
    ('Bilgisayar Mühendisliği', 100, 3): (3, 3, 0.98209, 0.98955),
    ('Bilgisayar Mühendisliği', 100, 5): (1, 1, 0.85938, 0.85938),
    ('Cevher Hazırlama Mühendisliği', 30, 3): (0, 0, None, None),
    ('Cevher Hazırlama Mühendisliği', 30, 5): (0, 0, None, None),
    ('Deniz Ulaştırma İşletme Mühendisliği', 30, 3): (3, 0, None, None),
    ('Deniz Ulaştırma İşletme Mühendisliği', 30, 5): (2, 0, None, None),
    ('Ekonomi', 100, 3): (3, 3, 0.84087, 0.86413),
    ('Ekonomi', 100, 5): (2, 0, None, None),
    ('Elektrik Mühendisliği', 30, 3): (6, 6, 0.89925, 0.93464),
    ('Elektrik Mühendisliği', 30, 5): (3, 0, None, None),
    ('Elektrik Mühendisliği', 100, 3): (3, 3, 0.88852, 0.92297),
    ('Elektrik Mühendisliği', 100, 5): (2, 0, None, None),
    ('Elektronik ve Haberleşme Mühendisliği', 30, 3): (4, 4, 0.95066, 0.9898),
    ('Elektronik ve Haberleşme Mühendisliği', 30, 5): (6, 5, 0.82531, 0.91866),
    ('Elektronik ve Haberleşme Mühendisliği', 100, 3): (3, 3, 0.95311, 0.96405),
    ('Elektronik ve Haberleşme Mühendisliği', 100, 5): (4, 3, 0.72231, 0.92845),
    ('Endüstri Mühendisliği', 30, 3): (3, 3, 0.94119, 0.97448),
    ('Endüstri Mühendisliği', 30, 5): (0, 0, None, None),
    ('Endüstri Mühendisliği', 100, 3): (3, 3, 0.94709, 0.9568),
    ('Endüstri Mühendisliği', 100, 5): (0, 0, None, None),
    ('Endüstriyel Tasarım', 100, 3): (1, 1, 0.92208, 0.92208),
    ('Endüstriyel Tasarım', 100, 5): (1, 1, 0.84376, 0.84376),
    ('Fizik Mühendisliği', 30, 3): (3, 3, 0.8975, 0.99156),
    ('Fizik Mühendisliği', 30, 5): (3, 0, None, None),
    ('Gemi Makinaları İşletme Mühendisliği', 30, 3): (3, 0, None, None),
    ('Gemi Makinaları İşletme Mühendisliği', 30, 5): (2, 0, None, None),
    ('Gemi ve Deniz Teknolojisi Mühendisliği', 30, 3): (0, 0, None, None),
    ('Gemi ve Deniz Teknolojisi Mühendisliği', 30, 5): (0, 0, None, None),
    ('Gemi İnşaatı ve Gemi Makineleri Mühendisliği', 30, 3): (2, 2, 0.86836, 0.88975),
    ('Gemi İnşaatı ve Gemi Makineleri Mühendisliği', 30, 5): (2, 0, None, None),
    ('Gıda Mühendisliği', 30, 3): (2, 2, 0.85965, 0.86428),
    ('Gıda Mühendisliği', 30, 5): (0, 0, None, None),
    ('Harita Mühendisliği', 30, 3): (5, 0, None, None),
    ('Harita Mühendisliği', 30, 5): (0, 0, None, None),
    ('Harita Mühendisliği', 100, 3): (3, 0, None, None),
    ('Harita Mühendisliği', 100, 5): (0, 0, None, None),
    ('Jeofizik Mühendisliği', 30, 3): (3, 0, None, None),
    ('Jeofizik Mühendisliği', 30, 5): (2, 0, None, None),
    ('Jeoloji Mühendisliği', 30, 3): (4, 0, None, None),
    ('Jeoloji Mühendisliği', 30, 5): (2, 0, None, None),
    ('Kimya', 30, 3): (2, 2, 0.85878, 0.94509),
    ('Kimya', 30, 5): (2, 0, None, None),
    ('Kimya Mühendisliği', 30, 3): (3, 3, 0.87434, 0.9073),
    ('Kimya Mühendisliği', 30, 5): (3, 2, 0.7993, 0.8609),
    ('Kontrol ve Otomasyon Mühendisliği', 30, 3): (3, 3, 0.95444, 0.96968),
    ('Kontrol ve Otomasyon Mühendisliği', 30, 5): (3, 1, 0.85342, 0.85342),
    ('Kontrol ve Otomasyon Mühendisliği', 100, 3): (2, 2, 0.94056, 0.94504),
    ('Kontrol ve Otomasyon Mühendisliği', 100, 5): (2, 0, None, None),
    ('Maden Mühendisliği', 30, 3): (4, 1, 0.92318, 0.92318),
    ('Maden Mühendisliği', 30, 5): (2, 1, 0.80798, 0.80798),
    ('Makina Mühendisliği', 30, 3): (8, 8, 0.88548, 0.93458),
    ('Makina Mühendisliği', 30, 5): (1, 0, None, None),
    ('Matematik Mühendisliği', 30, 3): (1, 1, 0.95257, 0.95257),
    ('Matematik Mühendisliği', 30, 5): (0, 0, None, None),
    ('Metalurji ve Malzeme Mühendisliği', 30, 3): (5, 5, 0.88451, 0.89962),
    ('Metalurji ve Malzeme Mühendisliği', 30, 5): (0, 0, None, None),
    ('Metalurji ve Malzeme Mühendisliği', 100, 3): (5, 5, 0.86102, 0.87326),
    ('Metalurji ve Malzeme Mühendisliği', 100, 5): (0, 0, None, None),
    ('Mimarlık', 30, 3): (3, 3, 0.89014, 0.91428),
    ('Mimarlık', 30, 5): (2, 2, 0.88564, 0.91031),
    ('Mimarlık', 100, 3): (2, 2, 0.87443, 0.89816),
    ('Mimarlık', 100, 5): (1, 1, 0.87033, 0.87033),
    ('Moleküler Biyoloji ve Genetik', 100, 3): (1, 1, 0.82861, 0.82861),
    ('Moleküler Biyoloji ve Genetik', 100, 5): (1, 0, None, None),
    ('Petrol ve Doğalgaz Mühendisliği', 100, 3): (3, 3, 0.86296, 0.9196),
    ('Petrol ve Doğalgaz Mühendisliği', 100, 5): (1, 0, None, None),
    ('Peyzaj Mimarlığı', 100, 3): (3, 0, None, None),
    ('Peyzaj Mimarlığı', 100, 5): (1, 0, None, None),
    ('Tekstil Mühendisliği', 100, 3): (3, 3, 0.84079, 0.86799),
    ('Tekstil Mühendisliği', 100, 5): (0, 0, None, None),
    ('Uzay Mühendisliği', 100, 3): (3, 3, 0.91092, 0.92911),
    ('Uzay Mühendisliği', 100, 5): (0, 0, None, None),
    ('Uçak Mühendisliği', 30, 3): (2, 2, 0.95509, 0.97152),
    ('Uçak Mühendisliği', 30, 5): (2, 2, 0.76243, 0.78628),
    ('Yapay Zeka ve Veri Mühendisliği', 100, 3): (1, 1, 0.98554, 0.98554),
    ('Yapay Zeka ve Veri Mühendisliği', 100, 5): (1, 0, None, None),
    ('Çevre Mühendisliği', 30, 3): (6, 6, 0.78477, 0.83746),
    ('Çevre Mühendisliği', 30, 5): (2, 0, None, None),
    ('Çevre Mühendisliği', 100, 3): (4, 4, 0.84639, 0.86513),
    ('Çevre Mühendisliği', 100, 5): (1, 0, None, None),
    ('İklim Bilimi ve Meteoroloji Mühendisliği', 30, 3): (3, 3, 0.84781, 0.8719),
    ('İklim Bilimi ve Meteoroloji Mühendisliği', 30, 5): (0, 0, None, None),
    ('İnşaat Mühendisliği', 30, 3): (5, 5, 0.78949, 0.8398),
    ('İnşaat Mühendisliği', 30, 5): (0, 0, None, None),
    ('İnşaat Mühendisliği', 100, 3): (4, 4, 0.79856, 0.8816),
    ('İnşaat Mühendisliği', 100, 5): (0, 0, None, None),
    ('İç Mimarlık', 30, 3): (2, 2, 0.85614, 0.89537),
    ('İç Mimarlık', 30, 5): (1, 1, 0.86567, 0.86567),
    ('İşletme Mühendisliği', 100, 3): (6, 6, 0.91797, 0.94648),
    ('İşletme Mühendisliği', 100, 5): (0, 0, None, None),
    ('Şehir ve Bölge Planlaması', 30, 3): (3, 0, None, None),
    ('Şehir ve Bölge Planlaması', 30, 5): (3, 0, None, None),
    ('Şehir ve Bölge Planlaması', 100, 3): (3, 0, None, None),
    ('Şehir ve Bölge Planlaması', 100, 5): (3, 0, None, None),
}
SONUC_2026_2027 = {
    ('Bilgisayar Mühendisliği', 100, 3): (None, 3, 0.93829, 0.9696),
    ('Bilgisayar Mühendisliği', 100, 5): (None, 1, 0.96508, 0.96508),
    ('Deniz Ulaştırma İşletme Mühendisliği', 30, 3): (None, 2, 0.80983, 0.86213),
    ('Deniz Ulaştırma İşletme Mühendisliği', 30, 5): (None, 1, 0.77936, 0.77936),
    ('Ekonomi', 100, 3): (None, 3, 0.87656, 0.88086),
    ('Ekonomi', 100, 5): (None, 1, 0.86383, 0.86383),
    ('Elektrik Mühendisliği', 30, 3): (None, 6, 0.90183, 0.96223),
    ('Elektrik Mühendisliği', 100, 3): (None, 3, 0.90653, 0.91949),
    ('Elektronik ve Haberleşme Mühendisliği', 30, 3): (None, 4, 0.95773, 0.97634),
    ('Elektronik ve Haberleşme Mühendisliği', 30, 5): (None, 6, 0.86847, 0.96049),
    ('Elektronik ve Haberleşme Mühendisliği', 100, 3): (None, 3, 0.96279, 0.98637),
    ('Elektronik ve Haberleşme Mühendisliği', 100, 5): (None, 3, 0.81275, 0.91239),
    ('Endüstri Mühendisliği', 30, 3): (None, 3, 0.96325, 0.9822),
    ('Endüstri Mühendisliği', 30, 5): (None, 1, 0.89769, 0.89769),
    ('Endüstri Mühendisliği', 100, 3): (None, 3, 0.95919, 0.98397),
    ('Endüstri Mühendisliği', 100, 5): (None, 1, 0.89799, 0.89799),
    ('Endüstriyel Tasarım', 100, 3): (None, 1, 0.89747, 0.89747),
    ('Endüstriyel Tasarım', 100, 5): (None, 0, None, None),
    ('Fizik Mühendisliği', 30, 3): (None, 3, 0.93098, 0.96446),
    ('Fizik Mühendisliği', 30, 5): (None, 3, 0.81645, 0.85472),
    ('Gemi Makinaları İşletme Mühendisliği', 30, 3): (None, 2, 0.80545, 0.89975),
    ('Gemi ve Deniz Teknolojisi Mühendisliği', 30, 3): (None, 2, 0.88758, 0.92196),
    ('Gemi İnşaatı ve Gemi Makineleri Mühendisliği', 30, 3): (None, 2, 0.90382, 0.91477),
    ('Gemi İnşaatı ve Gemi Makineleri Mühendisliği', 30, 5): (None, 2, 0.76614, 0.8075),
    ('Gıda Mühendisliği', 30, 3): (None, 2, 0.84161, 0.89772),
    ('Harita Mühendisliği', 30, 3): (None, 1, 0.81699, 0.81699),
    ('Jeoloji Mühendisliği', 30, 5): (None, 1, 0.81261, 0.81261),
    ('Kimya', 30, 3): (None, 1, 0.92983, 0.92983),
    ('Kimya Mühendisliği', 30, 3): (None, 3, 0.91885, 0.94692),
    ('Kimya Mühendisliği', 30, 5): (None, 2, 0.82622, 0.83062),
    ('Kontrol ve Otomasyon Mühendisliği', 30, 3): (None, 3, 0.93687, 0.95693),
    ('Kontrol ve Otomasyon Mühendisliği', 30, 5): (None, 0, None, None),
    ('Kontrol ve Otomasyon Mühendisliği', 100, 3): (None, 3, 0.93592, 0.95384),
    ('Kontrol ve Otomasyon Mühendisliği', 100, 5): (None, 1, 0.89743, 0.89743),
    ('Maden Mühendisliği', 30, 3): (None, 1, 0.91922, 0.91922),
    ('Makina Mühendisliği', 30, 3): (None, 8, 0.90213, 0.97104),
    ('Matematik Mühendisliği', 30, 3): (None, 2, 0.94985, 0.95094),
    ('Metalurji ve Malzeme Mühendisliği', 30, 3): (None, 5, 0.87335, 0.89172),
    ('Metalurji ve Malzeme Mühendisliği', 100, 3): (None, 5, 0.85676, 0.88855),
    ('Mimarlık', 30, 3): (None, 3, 0.88135, 0.91673),
    ('Mimarlık', 30, 5): (None, 2, 0.8905, 0.89592),
    ('Mimarlık', 100, 3): (None, 2, 0.86091, 0.88276),
    ('Mimarlık', 100, 5): (None, 1, 0.8388, 0.8388),
    ('Moleküler Biyoloji ve Genetik', 100, 3): (None, 1, 0.9633, 0.9633),
    ('Petrol ve Doğalgaz Mühendisliği', 100, 3): (None, 3, 0.8425, 0.87572),
    ('Siber Güvenlik Mühendisliği', 100, 3): (None, 1, 0.92238, 0.92238),
    ('Tekstil Mühendisliği', 100, 3): (None, 1, 0.79475, 0.79475),
    ('Uzay Mühendisliği', 100, 3): (None, 3, 0.95931, 0.9765),
    ('Uçak Mühendisliği', 30, 3): (None, 2, 0.97809, 0.99644),
    ('Uçak Mühendisliği', 30, 5): (None, 2, 0.84297, 0.87415),
    ('Veri Bilimi ve Analitiği', 100, 3): (None, 1, 0.94483, 0.94483),
    ('Yapay Zeka ve Veri Mühendisliği', 100, 3): (None, 3, 0.91042, 0.92595),
    ('Yapay Zeka ve Veri Mühendisliği', 100, 5): (None, 1, 0.96184, 0.96184),
    ('Çevre Mühendisliği', 30, 3): (None, 3, 0.79698, 0.84618),
    ('Çevre Mühendisliği', 100, 3): (None, 2, 0.85763, 0.87715),
    ('İklim Bilimi ve Meteoroloji Mühendisliği', 30, 3): (None, 3, 0.80525, 0.89948),
    ('İnşaat Mühendisliği', 30, 3): (None, 5, 0.85598, 0.90884),
    ('İnşaat Mühendisliği', 100, 3): (None, 4, 0.84185, 0.91225),
    ('İç Mimarlık', 30, 3): (None, 1, 0.83401, 0.83401),
    ('İç Mimarlık', 30, 5): (None, 1, 0.86235, 0.86235),
    ('İşletme Mühendisliği', 100, 3): (None, 6, 0.91975, 0.95904),
    ('Şehir ve Bölge Planlaması', 100, 3): (None, 1, 0.87893, 0.87893),
}


SONUCLAR = {"2024-2025": SONUC_2024_2025, "2026-2027": SONUC_2026_2027}


def agno_yuzluk(gno: float) -> float:
    """YÖK 4'lük → 100'lük tablosu: 1.00 = 30, 4.00 = 100, aradaki her 0.01
    için 70/300; tablo iki haneye KESİLMİŞ (3.00 → 76.66, 3.99 → 99.76)."""
    g = max(0.0, min(4.0, float(gno)))
    if g < 1.0:
        return 0.0
    return math.floor((30.0 + (g - 1.0) * 70.0 / 3.0) * 100.0 + 1e-6) / 100.0


def degerlendirme_puani(osys: float, hedef_taban: float, gno: float) -> float:
    """md. 30/4 ve 30/6-c; beş hane (30/6-e)."""
    return round(OSYS_AGIRLIK * float(osys) / float(hedef_taban)
                 + AGNO_AGIRLIK * agno_yuzluk(gno) / 100.0, 5)


def gereken_gno(osys: float, hedef_taban: float, hedef_puan: float) -> float | None:
    """`hedef_puan`a ulaşmak için en düşük AGNO (0.01 adımla). 4.00 de
    yetmiyorsa None."""
    for yuz in range(100, 401):
        g = yuz / 100.0
        if degerlendirme_puani(osys, hedef_taban, g) + 1e-9 >= hedef_puan:
            return g
    return None


def _sade(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s or "").casefold())
    s = "".join(c for c in s if not unicodedata.combining(c)).replace("ı", "i")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


_ESKI_ADLAR = {"geomatik muhendisligi": "harita muhendisligi",
               "makine muhendisligi": "makina muhendisligi",
               "meteoroloji muhendisligi": "iklim bilimi ve meteoroloji muhendisligi",
               "sehir ve bolge planlama": "sehir ve bolge planlamasi"}


def program_bul(ad: str, kod: str = "") -> Program | None:
    """OBS'deki program adı ("Bilgisayar Mühendisliği (İngilizce) Lisans",
    "Makina Mühendisliği Lisans") → bu tablodaki program. Kod "E" ile
    bitiyorsa (BLGE, HTAE) %100 İngilizce sayılır."""
    s = _sade(ad)
    ing = 100 if ("ingilizce" in s and "30" not in s.split("ingilizce")[0][-4:]) else 30
    if kod and str(kod).upper().endswith("E"):
        ing = 100
    s = re.sub(r"\b(lisans|programi|ingilizce|100|30|uolp.*)\b", " ", s)
    s = " ".join(s.split())
    s = _ESKI_ADLAR.get(s, s)
    adaylar = [p for p in PROGRAMLAR if _ESKI_ADLAR.get(_sade(p.ad), _sade(p.ad)) == s]
    for p in adaylar:
        if p.ing == ing:
            return p
    return adaylar[0] if len(adaylar) == 1 else None


def gecmis(p: Program, yariyil: int) -> list[dict]:
    """Bir programın bir yarıyıl için geçmiş yıllardaki sonuçları (yeniden eskiye)."""
    out = []
    for yil, tablo in sorted(SONUCLAR.items(), reverse=True):
        v = tablo.get((p.ad, p.ing, yariyil))
        if v is None:
            continue
        kontenjan, yerlesen, taban, tavan = v
        out.append({"yil": yil, "kontenjan": kontenjan, "yerlesen": yerlesen,
                    "taban": taban, "tavan": tavan})
    return out


def _durum(puan: float | None, yillar: list[dict]) -> str:
    """guclu: yerleşme olan her yıl yeterdi · olasi: en az bir yıl yeterdi ·
    zayif: hiçbir yıl yetmezdi · yerlesen_yok: kontenjan vardı, kimse
    yerleşmedi · veri_yok."""
    tabanlar = [y["taban"] for y in yillar if y["yerlesen"] and y["taban"] is not None]
    if puan is None:
        return "hesaplanamaz"
    if not tabanlar:
        if any((y["kontenjan"] or 0) > 0 for y in yillar):
            return "yerlesen_yok"
        return "veri_yok"
    if puan + 1e-9 >= max(tabanlar):
        return "guclu"
    if puan + 1e-9 >= min(tabanlar):
        return "olasi"
    return "zayif"


_SIRA = {"guclu": 0, "olasi": 1, "yerlesen_yok": 2, "zayif": 3, "veri_yok": 4,
         "hesaplanamaz": 5, "yapamaz": 6}


def tahmin(*, gno: float | None, kredi: float, osys: dict, sinav_yili: int,
           anadal_ad: str = "", anadal_kod: str = "", basarisiz: list[str] | None = None,
           yariyil: int | None = None) -> dict:
    """Öğrencinin her İTÜ programı için değerlendirme puanı ve geçmiş yıllara
    göre şansı.

    `osys`: {"SAY": 512.3, "EA": 430.1} — adayın sınava girdiği yıldaki puanları.
    `yariyil` verilmezse başarılan krediden (md. 8/1-e).
    """
    basarisiz = sorted(basarisiz or [])
    if yariyil not in (3, 5):
        yariyil = next((y for y, (a, b) in KREDI_ARALIGI.items()
                        if a - 1e-9 <= kredi <= b + 1e-9), None)
    kendi = program_bul(anadal_ad, anadal_kod) if (anadal_ad or anadal_kod) else None
    kendi_ing = kendi.ing if kendi else (100 if str(anadal_kod).upper().endswith("E") else None)

    sartlar = []

    def sart(madde, metin, ok):
        sartlar.append({"madde": madde, "metin": metin, "ok": ok})

    if yariyil is None:
        sart("8/1-e", f"Başarılan kredi {kredi:g}: başvuru 30–59.99 (3. yarıyıl) ya da "
             "60–94.99 (5. yarıyıl) aralığında olmalı.", False)
    else:
        a, b = KREDI_ARALIGI[yariyil]
        sart("8/1-e", f"Başarılan kredi {kredi:g} → {yariyil}. yarıyıla başvuru "
             f"({a:g}–{b:g}).", True)
    esik = ASGARI_GNO.get(yariyil or 3)
    if gno is None:
        sart("8/1-f" if yariyil != 5 else "8/1-g",
             f"AGNO bilinmiyor; en az {esik:.2f} gerekir.", None)
    else:
        sart("8/1-f" if yariyil != 5 else "8/1-g",
             f"AGNO {gno:.2f} / en az {esik:.2f}.", gno + 1e-9 >= esik)
    if basarisiz:
        sart("8/1-i", "Anadalda alınan bütün dersler başarılmış olmalı; başarısız: "
             + ", ".join(basarisiz[:6]) + (" …" if len(basarisiz) > 6 else "") + ".", False)
    else:
        sart("8/1-i", "Anadalda alınan bütün dersler başarılmış olmalı.", True if gno is not None else None)
    sart("8/1-f", "1. ve 2. yarıyıl planındaki bütün dersler alınmış ve başarılmış olmalı.", None)
    sart("8/1-c", "ÖSYS puanınız, hedef programın yurt içi eşdeğerlerinin en düşük taban "
         "puanından az olmamalı (ÖİDB başvuru duyurusundaki liste).", None)
    uygun = not any(s["ok"] is False for s in sartlar)

    programlar = []
    for p in PROGRAMLAR:
        if kendi is not None and p == kendi:
            continue
        taban_yks = p.yks.get(int(sinav_yili)) if sinav_yili else None
        puan_osys = osys.get(p.tur)
        engel = None
        if (yariyil == 5 and kendi_ing == 30 and p.ing == 100):
            engel = "%30 İngilizce programdan %100 İngilizce programa 5. yarıyılda geçilemez (8/1-l)."
        puan = None
        if puan_osys and taban_yks and gno is not None:
            puan = degerlendirme_puani(puan_osys, taban_yks, gno)
        yillar = gecmis(p, yariyil or 3)
        durum = "yapamaz" if engel else _durum(puan, yillar)
        son = next((y for y in yillar if y["yerlesen"] and y["taban"] is not None), None)
        gereken = (gereken_gno(puan_osys, taban_yks, son["taban"])
                   if (son and puan_osys and taban_yks) else None)
        programlar.append({
            "ad": p.ad, "ing": p.ing, "etiket": p.etiket, "tur": p.tur,
            "tabanYks": taban_yks, "resmiTaban": int(sinav_yili or 0) in p.resmi,
            "puan": puan, "durum": durum, "engel": engel,
            "fark": round(puan - son["taban"], 5) if (puan is not None and son) else None,
            "gerekenGno": gereken,
            "gerekenUlasilmaz": bool(son and puan_osys and taban_yks and gereken is None),
            "gecmis": yillar,
        })
    # Kategori içinde YKS tabanı yüksek (en çok tercih edilen) program önce.
    programlar.sort(key=lambda r: (_SIRA[r["durum"]], -(r["tabanYks"] or 0), r["etiket"]))
    eksik_tur = sorted({p.tur for p in PROGRAMLAR} - {k for k, v in osys.items() if v})
    return {
        "yariyil": yariyil, "gno": gno, "kredi": kredi, "sinavYili": sinav_yili,
        "kendi": kendi.etiket if kendi else None,
        "uygun": uygun, "sartlar": sartlar, "programlar": programlar,
        "eksikTur": eksik_tur,
        "yillar": sorted(SONUCLAR, reverse=True),
        "sinavYillari": sorted({y for p in PROGRAMLAR for y in p.yks}),
        "kaynak": KAYNAK, "adres": SONUC_ADRESI,
    }
