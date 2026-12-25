"""Faz 278–282 — hat şeması, arama sorusu, pafta, danışman anteti, Teknik teması."""

TAM = {
    "Teknik": "Technical",
    "Teknik resim kâğıdı, gece ozalit": "Drafting paper, blueprint at night",
    "Hazırlandı": "Prepared",
    "Resimde bölümünüz, dersler, şubeler, saatler ve derslikler bulunur; notlarınız ve transkriptiniz":
        "The image contains your department, courses, sections, times and rooms; your grades and transcript",
    # Yenilikler
    "Beşinci tema: Teknik": "A fifth theme: Teknik (Technical)",
    "Kareli çizim kâğıdı, mürekkep çerçeveler ve damga; koyu temada ozalit mavisi. “Tema”dan seçin. "
    "Varsayılan görünüş Arı olarak kaldı.":
        "Squared drafting paper, ink frames and a stamp; blueprint blue in the dark theme. Choose it under “Theme”. "
        "Arı is still the default look.",
    "Program resmi artık çerçeveli bir pafta": "The timetable image is now a framed sheet",
    "Üstünde bölümünüz, dönem ve krediniz yazıyor; uzun ders adları kırpılmıyor, derslik ayrı bir kutuda. "
    "Danışman özetinin başına da aynı künye geldi.":
        "It carries your department, term and credits at the top; long course names are no longer cut off and the room "
        "has its own box. The advisor summary starts with the same title block.",
    "Kademeler bir hat şeması gibi okunuyor": "Tiers now read like a line map",
    "Her önşart, dersten derse giden düz bir hat; hiçbiri kartların üstünden geçmiyor. Tamamlanan ders işaretli, "
    "alınabilen ders dolu, bekleyen ders boş bir durak.":
        "Each prerequisite is a straight line from course to course, and none crosses a card. A completed course is a "
        "ticked stop, one you can take is a filled stop, one still waiting is an empty stop.",
    "Dolu şube ve sıkışık geçiş takvimde işaretli": "Full sections and tight transfers are marked in the timetable",
    "Kontenjanı dolu şubenin köşesi, yetişmesi zor bina geçişinin başı taranmış görünüyor: durum yalnız renkle "
    "anlatılmıyor. İki programı olanlarda ÇAP ve yandal derslerinde küçük bir etiket var.":
        "A full section has a hatched corner and a hard-to-make building change has a hatched top edge, so nothing "
        "depends on colour alone. If you have two programmes, double major and minor courses carry a small tag.",
    "Arama kutusu üstte, geniş ve soru öneriyor": "The search box is wide, at the top, and suggests a question",
    "Bulunduğunuz sayfaya göre bir soru örneği yazıyor. Açılış ekranı da ne indiğini ve ne kadar sürdüğünü satır "
    "satır gösteren bir kontrol listesi oldu.":
        "It shows an example question for the page you are on. The loading screen is now a checklist that shows, line by "
        "line, what is downloading and how long it took.",
}
KALIPLAR: list[tuple[str, str]] = []
