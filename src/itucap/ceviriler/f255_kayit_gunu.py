"""Faz 255 — kayıt günü Bugün'de: kayıt saati, girilecek CRN'ler, dolu şubeler."""

TAM = {
    "Şu an açık": "Open now",
    "Herkese açık kayıt": "Registration open to everyone",
    "Kaydedilmiş programınız yok.": "You have no saved timetable.",
    "Kontenjanı yenile": "Refresh seats",
    "Girilecek CRN'ler": "CRNs to enter",
    "Yedeklere bak": "See backups",
    "Bütün dersler girildi olarak işaretlendi": "All courses marked as entered",
    "bugün son gün": "last day today",
    "Ekle-bırak bugün bitiyor": "Add/drop ends today",
    "Ekle-bırak yarın bitiyor": "Add/drop ends tomorrow",
    "Programa bak": "See timetable",
    "Transkripti yükle": "Upload transcript",
    "Notları elle gir": "Enter grades by hand",
    "Kayıt günü ilk ekranda": "Registration day on the first screen",
    "Kayda üç gün kala Bugün, kayıt saatinizi, girilecek CRN'leri ve dolu şubeleri gösteriyor. "
    "Girdiğiniz dersi işaretleyin; dolanın yanında yedekleri var.":
        "From three days before registration, Today shows your registration time, the CRNs to enter and the full sections. "
        "Tick each course once you've entered it; full ones link to your backups.",
}
KALIPLAR = [
    (r"^1 ders, ([\d.]+) kredi$", "1 course, $1 credits"),
    (r"^(\d+) ders, ([\d.]+) kredi$", "$1 courses, $2 credits"),
    (r"^1 şube dolu$", "1 section full"),
    (r"^(\d+) şube dolu$", "$1 sections full"),
    (r"^(\d+) tanesi girildi$", "$1 entered"),
    (r"^1 boş yer$", "1 free seat"),
    (r"^(\d+) boş yer$", "$1 free seats"),
    (r"^(\S+ \S+) kayıt oldu$", "$1 registered"),
    (r"^(\S+ \S+) dolu, yedeklere bak$", "$1 is full, see backups"),
    (r"^CRN (\S+) kopyala$", "Copy CRN $1"),
    (r"^1 dersin notu girilmedi$", "1 course has no grade yet"),
    (r"^(\d+) dersin notu girilmedi$", "$1 courses have no grade yet"),
    (r"^Kayıtlı yarıyılınız hâlâ (\d+)\. dönem$", "Your saved semester is still $1"),
    (r"^bulunulan dönem (\d+) olarak kaydedildi$", "current semester saved as $1"),
]
