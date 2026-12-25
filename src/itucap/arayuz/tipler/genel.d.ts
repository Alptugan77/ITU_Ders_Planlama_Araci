// Faz 190 — `tsc --checkJs` için ortam bildirimleri. Yalnız denetim içindir;
// sayfaya gitmez. Bkz. docs/faz190-js-denetimi.md.

// `ui.py` şablonunun sayfa kurulurken yerine koyduğu yer tutucular.
declare const __DATA__: any;
declare const __DERS_AILELERI__: any;
declare const __DERS_AILE_VARSAYILAN__: any;
declare const __TASARIMLAR__: {id: string, ad: string, tanim: string, gece: Record<string, string>, gunduz: Record<string, string>}[];
declare const __SIMGE_BLOK__: any;
declare const __SIMGE_RENK__: any;
declare const __CEVIRI__: any;
declare const __AKADEMIK_TAKVIM__: Record<string, {bas: string, son: string, final: [string, string], tatil: [string, string, string][]}>;
declare const __KAYIT_TAKVIMI__: [string, string, string][];
declare const __DIGER_TAKVIM__: [string, string, string, string][];

// Statik sitenin (web/app.js) sayfaya taktığı köprüler.
interface Window {
  __ITUCAP_API__?: (path: string, payload: any) => Promise<any>;
  __ITUCAP_YEDEK__?: any;
  __ITUCAP_ONBELLEK__?: any;
  __ITUCAP_APPLY__?: any;
}

// Olay hedefi ve öğe: arayüz kodu `ev.target.closest(...)`, `el.dataset`
// gibi öğe üyelerini doğrudan kullanıyor (hepsi çalışma anında bir öğe).
// Bunları burada gevşetmek, 100'den fazla gürültü hatasını susturup asıl
// hataları (tanımsız ad, yanlış sayıda bağımsız değişken…) görünür kılıyor.
interface EventTarget {
  closest(selector: string): any;
  matches(selector: string): boolean;
  dataset: DOMStringMap;
  value: any;
  id: string;
  tagName: string;
  open: boolean;
  files: FileList;
  checked: boolean;
  blur(): void;
}
interface Element {
  dataset: DOMStringMap;
  style: CSSStyleDeclaration;
  src: string;
  value: any;
}
