"""Faz 259 — birinci yarıyıl, laboratuvarın dil eşi, notu yetmeyen önşart, devam dersleri."""

TAM = {
    "Birinci yarıyılda planınızdaki birinci yarıyıl derslerinin tamamını almanız gerekir (Yönetmelik MADDE 15/2).":
        "In your first semester you take all of your plan's first-semester courses (regulation, Article 15/2).",
    "Birinci yarıyılda üst yarıyıl derslerine kaydolunmaz; bu liste ileriyi görmek içindir.":
        "You can't register for later-semester courses in your first semester; this list is only for looking ahead.",
    "Birinci yarıyıl programı eksiksiz": "Complete first-semester timetable",
    "19 bölümde fizik ve kimya laboratuvarı öneriye girmiyordu; artık giriyor. Önşart dersini geçtiniz ama notunuz "
    "yetmiyorsa gereken not yazıyor. Almanca II gibi devam dersleri, önceki düzeyi almadıysanız listede geride.":
        "In 19 programs the physics and chemistry labs were missing from the suggestion; now they're in. If you passed "
        "a prerequisite but your grade is too low, the required grade is shown. Follow-up courses such as German II "
        "rank lower when you haven't taken the previous level.",
}

KALIPLAR: list = [
    (r"^(\w+ \w+) en az (\w\w\+?) ile geçilmiş olmalıdır; notunuz (\w\w\+?)$",
     "$1 needs at least $2; your grade is $3"),
    (r"^(\w+ \w+) en az (\w\w\+?) ile geçilmiş olmalıdır; notunuz (\w\w\+?); ayrıca eksik: (.+)$",
     "$1 needs at least $2; your grade is $3; also missing: $4"),
    (r"^(\w+ \w+) en az (\w\w\+?) ile geçilmiş olmalıdır; notunuz (\w\w\+?); (\w+ \w+) en az (\w\w\+?) ile geçilmiş "
     r"olmalıdır; notunuz (\w\w\+?)$",
     "$1 needs at least $2; your grade is $3; $4 needs at least $5; your grade is $6"),
    (r"^(\w+ \w+) (.+) dersinin devamı$", "follows $1 $2"),
    (r"^devam dersi — (.+) alınmamış$", "follow-up course — $1 not taken"),
]
