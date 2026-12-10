"""Faz 230 — hoşgörülü arama (yakın eşleşme notları)."""
TAM = {
    "Tam eşleşme yok; yazım hatasına yakın dersler gösteriliyor":
        "No exact match; showing courses close to what you typed",
    "Tam eşleşme yok; yazım hatasına yakın sonuçlar":
        "No exact match; showing close results",
}
TAM.update({
    "Yazım hatasına hoşgörülü arama": "Typo-tolerant search",
    "Aday listesinde ve Ctrl+K aramasında “termodnamik” yazınca da Termodinamik bulunur; Türkçe harfsiz yazmak (isletme, ogrenme) ve “blg223” gibi boşluksuz kodlar da çalışır.":
        "In the candidate list and Ctrl+K search, typing “termodnamik” still finds Termodinamik; typing without Turkish letters (isletme, ogrenme) and codes without spaces like “blg223” work too.",
})
