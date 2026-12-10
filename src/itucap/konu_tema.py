"""★ FAZ 221 — Seçmeli temaları (Faz 209'un konu dizininden).

Seçmeli havuzunda 20–40 ders oluyor; öğrenci çoğu zaman "yapay zekâ
üzerine iki seçmeli" ya da "enerjiyle ilgili ne var" diye seçiyor. Faz 209
her dersin tanımını ve 14 haftalık konusunu (TR/EN) dizine koydu; bu modül o
metinden dersleri **temalara** ayırıyor ve aday listesinde havuz süzgecinin
yanına bir "Tema" süzgeci koyuyor.

Kural açık ve sınanabilir (kümeleme değil): her temanın İngilizce anahtar
kelime kökleri var (dizindeki her derste İngilizce metin var). Puan:
ders adında geçen her farklı kök 4, tanımda 2, haftalık konularda 1. Puanı
`ESIK`ten az olan tema yok sayılıyor; bir derse en fazla `EN_FAZLA` tema.
Sonuçta hangi kelimelerin eşleştiği de duruyor: arayüz "neden bu tema"yı
gösterebiliyor.

Dosya: `{"temalar": [[id, ad], …], "dersler": {"BLG 454E": [[id, puan], …]}}`.
Sitede `ders-icerik/temalar.json` (site_kur yazıyor), yerelde `/api/konutema`.
"""
from __future__ import annotations

import re
import sqlite3

TEMA_DOSYASI = "temalar.json"
ESIK = 4
EN_FAZLA = 3

# (id, Türkçe ad, kökler). Kök sözcük başından eşleşir: "optimi" →
# optimization, optimisation, optimizing. Çok genel sözcükler (system,
# design, analysis) bilerek yok.
TEMALAR: list[tuple[str, str, tuple[str, ...]]] = [
    ("yz", "Yapay zekâ ve makine öğrenmesi",
     ("machine learning", "deep learning", "neural network", "artificial intelligence",
      "reinforcement learning", "classification", "clustering", "natural language",
      "computer vision", "regression model", "supervised", "unsupervised")),
    ("veri", "Veri bilimi ve istatistik",
     ("data mining", "data analy", "big data", "data science", "statistic", "probabilit",
      "hypothesis test", "sampling", "database", "visualization", "time series")),
    ("yazilim", "Yazılım ve programlama",
     ("programming", "software", "algorithm", "data structure", "object oriented",
      "compiler", "operating system", "web application", "python", "java")),
    ("ag", "Ağlar ve siber güvenlik",
     ("network protocol", "computer network", "internet", "cryptograph", "security",
      "wireless", "communication network", "routing", "encryption")),
    ("elektronik", "Elektronik ve devreler",
     ("circuit", "transistor", "semiconductor", "amplifier", "microprocessor",
      "microcontroller", "vlsi", "digital design", "embedded", "fpga")),
    ("sinyal", "Sinyal, görüntü ve haberleşme",
     ("signal processing", "image processing", "filter design", "fourier", "modulation",
      "antenna", "electromagnetic", "communication system", "radar")),
    ("kontrol", "Kontrol, robotik ve otomasyon",
     ("control system", "controller", "feedback control", "robot", "automation",
      "mechatronic", "pid", "state space", "autonomous")),
    ("enerji", "Enerji ve güç sistemleri",
     ("energy", "power system", "power plant", "renewable", "solar", "wind turbine",
      "battery", "electric machine", "electrical machine", "power electronic", "nuclear", "fuel cell", "hydrogen")),
    ("akiskan", "Akışkanlar ve ısı",
     ("fluid", "heat transfer", "thermodynamic", "combustion", "turbulen", "aerodynamic",
      "hvac", "refrigeration", "gas dynamic")),
    ("malzeme", "Malzeme ve metalurji",
     ("material", "metallurg", "alloy", "polymer", "ceramic", "composite", "corrosion",
      "crystal", "nanomaterial", "steel")),
    ("yapi", "Yapı ve deprem",
     ("structural", "reinforced concrete", "earthquake", "seismic", "steel structure",
      "finite element", "bridge", "foundation", "soil mechanic", "geotechni")),
    ("ulasim", "Ulaştırma ve şehir",
     ("transportation", "traffic", "urban", "city planning", "railway", "highway",
      "logistic", "mobility", "public transport")),
    ("cevre", "Çevre, su ve iklim",
     ("environment", "water resource", "wastewater", "pollut", "groundwater", "climate",
      "hydrolog", "waste management", "sustainab", "air quality", "ecolog")),
    ("yer", "Yer bilimleri ve madencilik",
     ("geolog", "mineral", "mining", "petroleum", "reservoir", "rock mechanic",
      "geophysic", "seismolog", "ore ", "drilling")),
    ("harita", "Harita, uzaktan algılama ve CBS",
     ("geodesy", "remote sensing", "gis", "geographic information", "photogrammetr",
      "surveying", "satellite positioning", "gnss", "cartograph")),
    ("havacilik", "Havacılık ve uzay",
     ("aircraft", "aerospace", "spacecraft", "satellite", "flight", "propulsion",
      "orbital", "rocket", "avionics")),
    ("deniz", "Gemi ve deniz",
     ("ship", "marine", "naval", "ocean", "offshore", "hydrodynamic", "port ", "maritime")),
    ("biyo", "Biyoloji, gıda ve sağlık",
     ("biolog", "biomedical", "biochem", "genetic", "molecular", "cell ", "protein",
      "food", "microbio", "medical", "pharmac", "health")),
    ("kimya", "Kimya ve süreç",
     ("chemical", "reactor", "catalys", "organic chemistry", "polymerization",
      "process design", "separation process", "electrochem", "spectroscop")),
    ("yoneylem", "Optimizasyon ve yöneylem",
     ("optimi", "linear programming", "operations research", "scheduling",
      "supply chain", "decision making", "simulation model", "inventory", "queuing")),
    ("isletme", "İşletme, ekonomi ve finans",
     ("business", "marketing", "human resource", "finance", "financial", "economic", "microeconom", "macroeconom", "accounting",
      "entrepreneur", "investment", "organization", "strategy", "project management")),
    ("mimari", "Mimarlık, tasarım ve sanat",
     ("architect", "architectural", "urban design", "interior", "landscape",
      "visual", "aesthetic", "drawing", "art ", "furniture", "industrial design", "planting")),
    ("tekstil", "Tekstil ve moda",
     ("textile", "fashion", "fabric", "garment", "fiber", "yarn", "clothing", "collection design",
      "dyeing", "knitting", "weaving")),
    ("mekanik", "Mekanik ve imalat",
     ("vibration", "machine design", "manufactur", "mechanism", "kinematic", "strength of material",
      "statics", "tribolog", "welding", "machining", "machine element", "dynamics of machine")),
    ("atmosfer", "Atmosfer ve meteoroloji",
     ("atmospher", "meteorolog", "weather", "radiation", "forecast", "precipitation", "cloud physic")),
    ("spor", "Spor ve beden eğitimi",
     ("sport", "exercise", "fitness", "tennis", "basketball", "volleyball", "swimming",
      "football", "pickleball", "badminton", "athlet")),
    ("muzik", "Müzik ve ses",
     ("music", "acoustic", "harmony", "musical instrument", "audio", "piano",
      "vocal", "choir", "rhythm", "ear training", "solfeg", "violin", "guitar")),
    ("matematik", "Matematik ve sayısal yöntemler",
     ("mathemat", "differential equation", "linear algebra", "numerical method", "numerical analysis",
      "calculus", "topology", "graph theory", "number theory", "partial differential")),
    ("fizik", "Fizik",
     ("quantum", "relativity", "optics", "laser", "particle", "condensed matter",
      "electrodynamic", "statistical mechanic")),
    ("toplum", "Toplum, hukuk ve iletişim",
     ("history", "law", "legal", "ethic", "sociolog", "psycholog", "philosoph",
      "media", "communication skill", "culture", "politic")),
]

_DESENLER = {tid: [(k, re.compile(r"(?<![a-z])" + re.escape(k.strip()) + (r"(?![a-z])" if k.endswith(" ") else "")))
                   for k in kokler]
             for tid, _, kokler in TEMALAR}


def _metin(s: str) -> str:
    return " " + re.sub(r"\s+", " ", (s or "").lower()) + " "


def ders_temalari(satir: dict) -> list[tuple[str, int, list[str]]]:
    """Bir dizin satırının temaları: [(id, puan, eşleşen kökler)], puana göre."""
    ad = _metin(" ".join(satir.get("ad") or []))
    tanim = _metin(" ".join(satir.get("t") or []))
    hafta = _metin(" ".join(str(h[2] if len(h) > 2 else "") for h in satir.get("h") or []))
    out = []
    for tid, desenler in _DESENLER.items():
        puan, eslesen = 0, []
        for kok, d in desenler:
            p = 4 if d.search(ad) else 2 if d.search(tanim) else 1 if d.search(hafta) else 0
            if p:
                puan += p
                eslesen.append(kok.strip())
        if puan >= ESIK:
            out.append((tid, puan, eslesen))
    out.sort(key=lambda x: (-x[1], x[0]))
    return out[:EN_FAZLA]


def temalar_kur(dizin: list[dict]) -> dict:
    """Konu dizininden (`konu_arama.dizin_kur`) tema dosyası. Anahtar dersin
    her kodu (`BLG 454` ve `BLG 454E`): aday listesi kodla soruyor."""
    dersler: dict[str, list] = {}
    for s in dizin:
        t = [[tid, puan, eslesen] for tid, puan, eslesen in ders_temalari(s)]
        if t:
            for kod in s.get("c") or [s["k"]]:
                dersler[kod] = t
    return {"temalar": [[tid, ad] for tid, ad, _ in TEMALAR], "dersler": dersler}


def temalar(con: sqlite3.Connection) -> dict:
    from . import konu_arama as KA
    return temalar_kur(KA.dizin(con))
