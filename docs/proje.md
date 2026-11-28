# Prova — Türkçe İletişim Becerisi Koçu
### Kodlama ajanı için proje şartnamesi (IZUVERSE 2026 · 28–29 Kasım · 36 saat)

> **Bu dosya kimin için?** Bu dosya, projeyi kodlayacak yapay zekâ ajanı ve ekip için tek doğruluk kaynağıdır. Bir karar bu dosyada yazıyorsa uygula. Yazmıyorsa en basit çalışan çözümü seç ve dosyanın sonundaki **"Açık kararlar"** bölümüne not düş.
>
> **Altın kural:** Önce uçtan uca çalışan, çirkin bir hat kur. Cila en son yapılır. Kapsam **18. saatte dondurulur**.

---

## 0. Ajan için çalışma kuralları

1. **Dil:** TypeScript (strict). Arayüzdeki bütün metinler **Türkçe** olacak. Kod, değişken adları ve commit mesajları İngilizce olabilir.
2. **Gizli anahtarlar:** API anahtarları **asla tarayıcıya gitmez.** Bütün sağlayıcı çağrıları Next.js API route'ları üzerinden yapılır. Tek istisna OpenAI Realtime'dır: onun için sunucu kısa ömürlü (ephemeral) bir token üretir.
3. **Veritabanı yok, hesap sistemi yok.** Oturumlar `data/sessions/<id>.json` dosyalarına yazılır.
4. **Sağlayıcıdan bağımsız ol.** STT, LLM ve TTS katmanlarının her biri bir arayüzün (interface) arkasında durur. Sağlayıcı `.env` üzerinden değiştirilebilir.
5. **Sayısal metrikleri LLM hesaplamaz.** Hız, duraklama, dolgu kelimesi, araya girme, sessizlik, perde ve göz teması **kodla** hesaplanır. LLM yalnızca yorum, protokol adımı ve öneri üretir.
6. **Kanıt cümlesi olmadan puan yok.** LLM'in döndürdüğü her kanıt alıntısı, kod tarafından transkriptte aranır. Bulunamazsa o puan "kanıtsız" olarak işaretlenir ve kullanıcıya puan olarak gösterilmez.
7. **Her milestone sonunda çalışan bir demo olmalı.** Bir sonraki milestone'a ancak "Kabul kriterleri" sağlanınca geçilir.
8. **Testler zorunludur ve atlanamaz.** Bölüm 18'deki test stratejisine birebir uy. Her modül **kendi testiyle birlikte** yazılır; test "sonra yazarım" diye ertelenmez. Bir milestone, `npm run check` (typecheck + lint + unit + integration) yeşil olmadan **tamamlanmış sayılmaz**. Kırmızı bir testi geçirmek için testi silmek, `skip` etmek ya da beklenen değeri gevşetmek **yasak**. Kodu düzelt, test gerçekten yanlışsa nedenini "Açık kararlar" bölümüne yaz. Her milestone sonunda test çıktısının özetini (kaç test, kaçı geçti, kapsama oranı) raporla.
9. **Sürüm ve model adları:** Model adlarını koda gömme, `.env` dosyasından oku. Bir sağlayıcının API şekli bu dosyadakinden farklıysa sağlayıcının **güncel dokümanına** uy ve farkı "Açık kararlar" bölümüne yaz.

---

## 1. Ürün özeti

Prova, zor konuşmaları gerçek bir insanın karşısına çıkmadan **sesli olarak prova ettiren**, yapay zekâ destekli bir eğitim aracıdır. Tek bir analiz motoru üzerinde iki mod çalışır:

| | **Zor Konuşma modu** | **Sahne modu** |
|---|---|---|
| Kullanıcı | Hemşirelik ve tıp öğrencisi | Sunum ya da mülakata hazırlanan herkes |
| Karşı taraf | Duygusal tepki veren sanal hasta yakını | AI mülakatçı ya da dinleyici |
| Çerçeve | **SPIKES** protokolü | Giriş–gelişme–sonuç, mülakatta **STAR** |
| Öne çıkan ölçümler | Atlanan adımlar, araya girme, sessizliğe dayanma, tıbbi jargon | Dolgu kelimeleri, hız, duraklama, ton (monotonluk), göz teması |

**İlk pilot:** İZÜ Hemşirelik Bölümü.
**Sonraki adımlar:** Hastane eğitim birimleri, kariyer merkezleri, kurumsal eğitim (çağrı merkezi, satış, İK).

### 1.1 SPIKES (Zor Konuşma değerlendirme çerçevesi)

| Adım | Anlamı | Transkriptte neye bakılır (örnek) |
|---|---|---|
| **S** — Setting | Ortamı hazırlamak, kendini tanıtmak | "Ben hemşire …, oturalım mı?", "Konuşmak için uygun musunuz?" |
| **P** — Perception | Yakının ne bildiğini öğrenmek | "Babanızın durumu hakkında size ne anlatıldı?" |
| **I** — Invitation | Ne kadar bilgi istediğini sormak | "Ayrıntıları konuşmamı ister misiniz?" |
| **K** — Knowledge | Bilgiyi sade dille, uyarı cümlesiyle vermek | "Size üzücü bir haber vermem gerekiyor…", jargonsuz anlatım |
| **E** — Emotions | Duyguyu fark edip empatiyle karşılamak | "Bunu duymak çok zor olmalı." + **sessizliğe izin vermek** |
| **S** — Strategy/Summary | Özetlemek, sonraki adımı planlamak | "Şimdi şunları yapacağız…", "Sorunuz var mı?" |

### 1.2 STAR (Sahne modu, mülakat soruları)

**S**ituation (durum) · **T**ask (görev) · **A**ction (yapılan eylem) · **R**esult (sonuç). Cevapta her parçanın olup olmadığı ve kanıt cümlesi kontrol edilir.

---

## 2. Kapsam

### Olmalı (MVP, 18. saate kadar)

- 2–3 cilalı senaryo: en az 2 Zor Konuşma, 1 Sahne.
- Canlı, sesli konuşma (STT → karakter LLM'i → TTS).
- Karakterin duygusunun her turda değişmesi, ekranda **canlı duygu çizgisi**.
- Duygu klipleri: iç çekme, hıçkırık, öfkeli nefes, "hmm".
- **SPIKES karnesi**: adım durumları + kanıt cümleleri + öneriler.
- Sahne modunda beş temel metrik: dolgu, hız, duraklama, monotonluk ve içerik yapısı. Göz teması "olsa iyi olur" listesinde.
- **Yazılı yedek mod**: aynı karakter, aynı karne. Zamana dayalı metrikler bu modda "ölçülmedi" olarak gösterilir.

### Olsa iyi olur (18. saatten sonra, ancak zaman kalırsa)

- MediaPipe ile göz teması ölçümü.
- Eğitmen onay ekranı.
- Zorluk seviyeleri (sakin / endişeli / öfkeli başlangıç).
- GLB avatar + dudak senkronu (three.js).

### Yapılmayacak

- 10'dan fazla senaryo, hesap/giriş sistemi, veritabanı.
- Gerçek hasta verisi (bütün senaryolar sentetik).
- Model eğitimi ya da fine-tuning.
- AWS veya başka bir bulut altyapısı. Demo yerel laptoptan çalışır; gerekirse Vercel/Railway kullanılır.

---

## 3. Teknoloji yığını

| Katman | Seçim | Not |
|---|---|---|
| Uygulama | **Next.js 15 (App Router) + TypeScript + Tailwind** | Tek repo; frontend ve API route'ları bir arada |
| Grafik | Recharts | Duygu çizgisi, metrik zaman çizelgesi |
| Canlı STT (kulak) | İki aday, `LIVE_STT_PROVIDER` ile seçilir: **(a) Freya WebSocket STT** (Türkçe odaklı) · **(b) OpenAI Realtime transkripsiyon** (`gpt-4o-transcribe`, server VAD, `language: "tr"`) | Hangisinin birincil olacağına test sonucu karar verir (bölüm 18.5). Yalnızca **metin çıktısı** kullanılır. Son yedek: Gemini Live. |
| Konuşma sonu STT | **OpenAI `whisper-1`** (`verbose_json`, `timestamp_granularities[]: ["word","segment"]`) | Metrikler **kelime zaman damgasına** muhtaç. `freya-stt` zaman damgası vermediği için yalnızca dolgu sayımında yardımcı kaynak olabilir (bölüm 3.1). |
| Karakter (beyin) | LLM, JSON çıktılı (`CHARACTER_MODEL`) | Düşük gecikmeli, hızlı bir model seç |
| Değerlendirme | LLM, JSON şemalı (`EVALUATOR_MODEL`) | Güçlü bir model seç; gecikme burada önemli değil |
| TTS (ağız) | **Freya TTS** (birincil, Türkçe; OpenAI uyumlu, `model: "tts-1"`, 3 kadın + 3 erkek ses, `[deep breath]` gibi ses etiketleri) · **ElevenLabs v3** (yedek, `[sighs]`/`[crying]` etiketleri) · OpenAI `gpt-4o-mini-tts` (ikinci yedek) | `TTS_PROVIDER` ile seçilir |
| Duygu klipleri | `public/clips/*.mp3` | ElevenLabs Sound Effects / Freesound (lisansları `public/clips/LICENSES.md` dosyasına yazılır) |
| Ses perdesi | Web Audio API (AnalyserNode + autocorrelation) | Tarayıcıda çalışır |
| Göz teması | `@mediapipe/tasks-vision` FaceLandmarker | Tarayıcıda çalışır, yalnızca Sahne modunda |
| Test | **vitest** (unit + integration) · **msw** (sağlayıcı mock'ları) · **Playwright** (E2E, sahte mikrofon) | Bölüm 18 |

### 3.1 Freya API (resmi dokümandan: docs.freyavoice.ai)

> **Not:** Freya'nın TTS ve STT model API'leri dokümanda **"Closed Beta"** olarak işaretli. Erişim, hız limitleri ve kararlılık bu yüzden test edilmeli. Yedek sağlayıcılar (ElevenLabs, OpenAI) bunun için var.

Freya'nın REST uçları **OpenAI SDK ile uyumlu**. Ayrı bir SDK'ya gerek yok, `openai` paketine `baseURL` vermek yeterli. Kimlik doğrulama: `Authorization: Bearer FREYA_API_KEY`.

#### TTS: `POST https://tts.freyavoice.ai/v1/audio/speech`

| Parametre | Değerler | Not |
|---|---|---|
| `input` | metin (zorunlu) | Duygu etiketleri metnin içine köşeli parantezle yazılır |
| `voice` | **kadın:** `leyla` (varsayılan), `zeynep`, `alev` · **erkek:** `ali`, `alper`, `mustafa` | Her karakter için senaryoda ayrı ses seçilir |
| `model` | `tts-1` (hızlı, varsayılan) · `tts-1-hd` (kaliteli) | Ana sayfadaki örnekte `freya-tts` yazıyor; ikisi de denensin. Canlı konuşmada **`tts-1`**. |
| `response_format` | `mp3` (varsayılan), `opus`, `aac`, `flac`, `wav`, `pcm` | Dönen içerik türü test edilip doğrulanmalı (doküman `audio/wav` diyor) |

**Desteklenen ses etiketleri** (metnin içine yazılır): `[pause]`, `[eee]`, `[throat clearing]`, `[mm-hmm]`, `[laughter]`, `[deep breath]`, `[hmm]`, `[cough]`, `[breath]`.
**Belgelenmeyenler:** ağlama/hıçkırık etiketi, hız ve duygu parametresi, streaming. Bu yüzden ağlama ve öfke **yerel kliplerle**, nefes, duraklama ve tereddüt **Freya etiketleriyle** verilir (bölüm 8.1).
**Hatalar:** `400` → `{ "error": "..." }`.

#### STT (dosya): `POST https://stt.freyavoice.ai/v1/audio/transcriptions`

| Parametre | Değerler |
|---|---|
| `file` | wav, mp3, flac, ogg, m4a, webm · **en fazla 15 MB** |
| `model` | `freya-stt` |
| `response_format` | `json` (`text`, `inference_time_ms`) · `text` · `verbose_json` (+ `language`, `words: [{ word, confidence }]`) |
| `temperature` | 0–1 |

- **Kelime zaman damgası YOK.** `verbose_json` yalnızca kelime başına güven skoru veriyor. `language`, `prompt`, `timestamp_granularities` parametreleri belgelenmemiş.
- **Sonuç:** Konuşma sonu metrikleri (hız, duraklama, araya girme, sessizlik) **whisper-1** ile hesaplanır. `freya-stt` yalnızca **dolgu kelimesi sayımı ve Türkçe doğruluk karşılaştırması** için bench'e girer. Dolguları whisper'dan daha iyi koruyorsa dolgu sayısı `freya-stt` metninden alınır, konumları ise whisper kelimeleriyle hizalanarak bulunur.
- **Hatalar:** `400` (dosya yok/format/boyut), `403` (kimlik veya **kredi bitti**), `429` (hız limiti). Gövde: `{ "error": { "message", "type", "code" } }`. Adaptör bu üçünü ayrı ayrı ele alır ve yedeğe düşer.

#### STT (canlı, WebSocket, Beta): `wss://stt.freyavoice.ai/v1/audio/stream`

- **Kimlik doğrulama:** `?token=FREYA_API_KEY` (bu **gerçek API anahtarıdır**, kısa ömürlü token yok) **ya da** tarayıcı dışı istemcilerde el sıkışmada `Authorization: Bearer` başlığı.
  → **Tarayıcı doğrudan bağlanmaz.** `server/ws-proxy.ts` zorunlu: tarayıcı proxy'ye bağlanır, proxy Freya'ya `Authorization` başlığıyla bağlanır ve mesajları iki yönde aktarır.
- **İstemci mesajları:** (1) `{"type":"config","sample_rate":16000}` (JSON); (2) ham PCM **16 bit, little-endian, mono** ikili parçalar, **100–500 ms'de bir**; (3) `{"type":"eof"}`.
- **Sunucu mesajları:**
  - `{"type":"partial","text"}`: son sesin geçici metni, değişebilir.
  - `{"type":"final","text"}`: **yeni kesinleşen kelimeler**, öncekilerin sonuna eklenir.
  - `{"type":"result","text","word_confidences","language"}`: `eof` sonrası tam metin.
  - `{"type":"error","message"}`.
- **Çalışma şekli:** LocalAgreement; tampon yaklaşık **500 ms'de bir** yeniden çözülür, art arda iki hipotezin uzlaştığı kelimeler `final` olarak gelir.
- **Belgelenmeyenler:** VAD (konuşma başı/sonu) olayı, zaman damgası, oturum süresi limiti.
- **Bu yüzden:**
  - `speech_start` / `speech_end` olaylarını **yerel VAD** üretir (`lib/audio/vad.ts`).
  - **Tur metni:** VAD `speech_end` dediğinde o tura ait `final` metinleri + o anki `partial` birleştirilir, ancak önce `FREYA_TURN_SETTLE_MS` (varsayılan 700 ms) kadar beklenir. `final` metni tura başlarken sıfırlanır.
  - Tek bir WS oturumu konuşma boyunca açık kalır. Kopma olursa otomatik yeniden bağlanılır (en fazla 2 kez), sonra yedek sağlayıcıya ya da yazılı moda geçilir.
  - Bu bekleme süresi gecikmeye eklendiği için `bench-live-stt` ile OpenAI Realtime'a karşı **mutlaka** ölçülür.

#### Kullanılmayacak Freya ürünleri
- **Embed SDK / FreyaClient, Agents, Workflows, Chat API, Personas/Simulations:** Bunlar Freya'nın kendi uçtan uca ajan platformu. Karakterin duygu JSON'unu, kliplerimizi ve zaman çizelgemizi kontrol etmemize izin vermezler. Prova'nın değeri bu kontrolde olduğu için yalnızca **model API'leri** (TTS + STT) kullanılır.

#### Ses formatı dönüşümü
Tarayıcı mikrofonu genelde 48 kHz float32 verir. AudioWorklet ile **16 kHz'e indir, int16 LE'ye çevir** ve **200 ms'lik** parçalar halinde gönder (`lib/audio/pcm16.ts`). Bu dönüşümün birim testi zorunlu.

---

## 4. Mimari

### 4.1 Katmanlar

```
┌──────────────────────────── TARAYICI ────────────────────────────┐
│  UI (senaryo, konuşma, karne)   Duygu çizgisi   Canlı transkript │
│  MediaRecorder (mikrofon kaydı)  Web Audio (perde)  MediaPipe    │
│  Realtime WebRTC bağlantısı (ephemeral token ile)                │
│  SessionTimeline: t0'a göre tüm olaylar (ms)                     │
└───────────────┬───────────────────────────────┬──────────────────┘
                │ HTTPS (API route)             │ WebRTC
┌───────────────▼──────────── NEXT.JS SUNUCU ───┼──────────────────┐
│ /api/realtime-token  /api/character  /api/tts │                  │
│ /api/transcribe  /api/evaluate  /api/sessions │                  │
│ lib/metrics (kod)  lib/prompts  lib/tts adapters                 │
└──────┬──────────────┬────────────────┬────────┴──────┬───────────┘
       │              │                │               │
  Freya WS STT /   LLM API       Freya TTS /        whisper-1 /
  OpenAI Realtime  (karakter +   ElevenLabs         freya-stt
  (canlı STT)      değerlendirme) (TTS)             (konuşma sonu)
```

### 4.2 Canlı döngü (her tur)

1. Kullanıcı konuşur. `LiveSTTProvider` bir `speech_start` olayı üretir (Realtime'da `input_audio_buffer.speech_started`, Freya WS'te sağlayıcı olayı ya da yerel VAD).
   - O an karakter sesi çalıyorsa: **araya girme adayı** olarak loglanır ve TTS sesi kısılıp durdurulur (barge-in).
2. Kullanıcı susar (`speech_end`). Hemen **"dinliyor" animasyonu** başlar ve karakterin o anki duygusuna uygun kısa bir klip çalar (örneğin "hmm" ya da iç çekme). Amaç gecikmeyi gizlemek.
3. Sağlayıcının `final` olayıyla kullanıcının cümlesi elde edilir. Bu cümle `/api/character` route'una gider.
4. Karakter LLM'i JSON döndürür: `{emotion, intensity, mood, clip, text, end}`.
5. Ekranda duygu çizgisi `mood` değeriyle güncellenir. `clip` varsa önce o çalar, ardından `/api/tts` üzerinden `text` seslendirilir.
6. TTS sesinin başlangıç ve bitiş zamanları `SessionTimeline`'a yazılır.
7. `end === true` olursa ya da kullanıcı "Bitir"e basarsa konuşma sonu akışı başlar.

**Gecikme bütçesi (hedef < 2,5 sn):** STT sonu ~0,5 sn + LLM ~0,8 sn + TTS ilk ses ~0,7 sn. Bu süre boyunca 2. adımdaki klip ve animasyon devrededir.

### 4.3 Konuşma sonu akışı (karne)

1. MediaRecorder kaydı (yalnızca **mikrofon**, `echoCancellation: true`) `.webm` olarak `/api/transcribe` route'una gönderilir. Bu route `whisper-1`'i çağırır ve kelime zaman damgalı transkripti döndürür.
2. `lib/metrics` modülleri; whisper kelimeleri, `SessionTimeline` (karakter konuşma aralıkları), perde örnekleri ve göz teması örnekleri ile çalışır. Çıktı `Metrics` nesnesidir.
3. `/api/evaluate`: tam diyalog transkripti, metrikler ve rubrik LLM'e verilir. LLM `Evaluation` JSON'u döndürür.
4. `validateEvidence()`: Her kanıt alıntısı transkriptte bulanık eşleşmeyle aranır (normalize edilmiş metin, ≥ %85 benzerlik). Bulunamayan maddeler `evidenceFound: false` olarak işaretlenir.
5. `Session` JSON'u `data/sessions/<id>.json` dosyasına yazılır ve kullanıcı `/report/<id>` sayfasına yönlendirilir.

---

## 5. Klasör yapısı

```
prova/
├─ app/
│  ├─ page.tsx                      # Ekran 1: mod + senaryo seçimi
│  ├─ case/[scenarioId]/page.tsx    # Ekran 2: vaka özeti + izin (mikrofon/kamera)
│  ├─ session/[scenarioId]/page.tsx # Ekran 3: canlı konuşma (sesli + yazılı mod)
│  ├─ report/[sessionId]/page.tsx   # Ekran 4: karne
│  ├─ instructor/[sessionId]/page.tsx # Ekran 5: eğitmen onayı (olsa iyi olur)
│  └─ api/
│     ├─ realtime-token/route.ts    # Ephemeral token (OpenAI Realtime transkripsiyon)
│     ├─ character/route.ts         # Karakter turu → CharacterTurn JSON
│     ├─ tts/route.ts               # text+emotion → audio/mpeg (stream)
│     ├─ transcribe/route.ts        # webm → whisper-1 verbose_json
│     ├─ evaluate/route.ts          # transcript+metrics → Evaluation
│     └─ sessions/route.ts          # GET liste / POST kaydet / PATCH eğitmen onayı
├─ lib/
│  ├─ types.ts                      # Bütün paylaşılan tipler (bölüm 7)
│  ├─ config.ts                     # .env okuma + metrik eşikleri
│  ├─ scenarios/
│  │  ├─ index.ts
│  │  ├─ zk-kritik-baba.json        # Zor Konuşma: yoğun bakımdaki baba (endişeli kız)
│  │  ├─ zk-ofkeli-ogul.json        # Zor Konuşma: ertelenen ameliyat (öfkeli oğul)
│  │  ├─ zk-vefat.json              # Zor Konuşma: vefat haberi (opsiyonel 3. senaryo)
│  │  ├─ sahne-tanit.json           # Sahne: "Kendinizi tanıtın"
│  │  └─ sahne-star.json            # Sahne: "Zorlandığınız bir projeyi anlatın" (STAR)
│  ├─ prompts/
│  │  ├─ character.ts               # Karakter sistem prompt'u üretici
│  │  ├─ evaluator-spikes.ts
│  │  └─ evaluator-stage.ts
│  ├─ llm/client.ts                 # Sağlayıcıdan bağımsız JSON çağrısı
│  ├─ tts/
│  │  ├─ provider.ts                # interface TTSProvider
│  │  ├─ freya.ts
│  │  ├─ elevenlabs.ts
│  │  ├─ openai.ts
│  │  └─ mock.ts                    # testlerde sessiz wav döndürür
│  ├─ stt/
│  │  ├─ live/ (provider.ts, freya-ws.ts, openai-realtime.ts, gemini-live.ts, mock.ts)
│  │  └─ postcall/ (provider.ts, whisper.ts, freya.ts, mock.ts)
│  ├─ audio/
│  │  ├─ recorder.ts                # MediaRecorder sarmalayıcı (t0 kaydı)
│  │  ├─ player.ts                  # Klip + TTS kuyruğu, başla/bitir logu, barge-in
│  │  ├─ pcm16.ts                   # 48 kHz float32 → 16 kHz int16 LE (Freya WS için)
│  │  ├─ vad.ts                     # Enerji tabanlı VAD (sağlayıcı VAD vermezse)
│  │  └─ pitch.ts                   # Web Audio perde örnekleyici
│  ├─ vision/gaze.ts                # MediaPipe göz teması örnekleyici
│  ├─ metrics/
│  │  ├─ index.ts                   # computeMetrics(input): Metrics
│  │  ├─ normalize.ts               # Türkçe küçük harf + noktalama temizliği
│  │  ├─ wpm.ts
│  │  ├─ pauses.ts
│  │  ├─ fillers.ts
│  │  ├─ interruptions.ts
│  │  ├─ silence.ts
│  │  ├─ jargon.ts
│  │  ├─ monotony.ts
│  │  ├─ gaze.ts
│  │  └─ lexicons/ (fillers.tr.json, jargon.tr.json)
│  ├─ evidence.ts                   # validateEvidence (bulanık eşleşme)
│  └─ storage.ts                    # data/sessions okuma/yazma
├─ components/
│  ├─ ScenarioCard.tsx  CharacterPanel.tsx  EmotionLine.tsx
│  ├─ LiveTranscript.tsx  MicButton.tsx  ListeningIndicator.tsx
│  ├─ ReportSpikes.tsx  ReportStage.tsx  MetricTile.tsx
│  ├─ FillerTimeline.tsx  EvidenceQuote.tsx  SuggestionCard.tsx
│  └─ TextModeChat.tsx
├─ public/clips/                    # sigh_soft.mp3, sigh_heavy.mp3, sob.mp3, cry_short.mp3,
│                                   # angry_exhale.mp3, hmm.mp3, gasp.mp3, LICENSES.md
├─ public/characters/               # duygu başına karakter görselleri (svg/png)
├─ data/sessions/                   # .gitignore
├─ server/ws-proxy.ts              # Freya WS proxy (anahtar tarayıcıya gitmez)
├─ tests/                          # Bölüm 18: unit · integration · contract · e2e · eval · live
├─ scripts/provider-bench/        # Sağlayıcı karşılaştırma script'leri (bölüm 18.5)
├─ .env.example
└─ README.md
```

---

## 6. Ortam değişkenleri (`.env.example`)

```bash
# LLM
LLM_PROVIDER=openai                 # openai | anthropic | gemini | mock (testler için)
OPENAI_API_KEY=
CHARACTER_MODEL=                    # hızlı model (ör. mevcut en hızlı mini model)
EVALUATOR_MODEL=                    # güçlü model

# STT
LIVE_STT_PROVIDER=freya-ws          # freya-ws | openai-realtime | gemini-live (test sonucuna göre)
POSTCALL_STT_PROVIDER=whisper       # whisper | mock (freya-stt zaman damgası vermiyor)
FILLER_SOURCE=whisper               # whisper | freya-stt (bench-fillers sonucuna göre)
REALTIME_TRANSCRIBE_MODEL=gpt-4o-transcribe
POSTCALL_STT_MODEL=whisper-1
GEMINI_API_KEY=                     # son yedek canlı STT

# Freya (OpenAI uyumlu)
FREYA_API_KEY=
FREYA_TTS_BASE_URL=https://tts.freyavoice.ai/v1
FREYA_STT_BASE_URL=https://stt.freyavoice.ai/v1
FREYA_STT_WS_URL=wss://stt.freyavoice.ai/v1/audio/stream
FREYA_TTS_MODEL=tts-1               # tts-1 (hızlı) | tts-1-hd
FREYA_STT_MODEL=freya-stt
FREYA_VOICE=leyla                   # varsayılan; karakter sesi senaryoda: leyla|zeynep|alev|ali|alper|mustafa
FREYA_TURN_SETTLE_MS=700            # VAD speech_end sonrası final/partial birleştirme beklemesi
WS_PROXY_PORT=3001

# TTS
TTS_PROVIDER=freya                  # freya | elevenlabs | openai | mock
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL=eleven_v3
OPENAI_TTS_MODEL=gpt-4o-mini-tts
OPENAI_TTS_VOICE=coral

# Uygulama
DEFAULT_MODE=voice                  # voice | text  (sahnede ses çökerse text)
```

---

## 7. Veri tipleri (`lib/types.ts`)

```ts
export type Mode = "zor-konusma" | "sahne";
export type Emotion =
  | "sakin" | "endiseli" | "uzgun" | "agliyor" | "ofkeli" | "sokta" | "rahatlamis";
export type ClipId =
  | "sigh_soft" | "sigh_heavy" | "sob" | "cry_short" | "angry_exhale" | "hmm" | "gasp";

export interface Scenario {
  id: string;
  mode: Mode;
  title: string;                 // "Yoğun bakımdaki baba"
  difficulty: "sakin" | "endiseli" | "ofkeli";
  durationMin: 3 | 4 | 5 | 6;
  brief: string;                 // Ekran 2'de kullanıcıya gösterilen vaka özeti
  learnerRole: string;           // "Servis hemşiresisiniz"
  character?: {                  // Zor Konuşma
    name: string; age: number; relation: string;   // "Elif, 34, hastanın kızı"
    personality: string;
    startEmotion: Emotion;
    knows: string;               // yakının şu an bildiği
    hiddenInfo: string[];        // yalnızca sorulursa açılan bilgiler
    triggers: { onJargon: string; onBluntNews: string; onEmpathy: string; onRush: string };
    voice: { provider: "freya" | "elevenlabs" | "openai"; voiceId: string }; // ör. Elif: freya/leyla, Murat: freya/ali
  };
  question?: string;             // Sahne: "Kendinizi tanıtın"
  framework: "SPIKES" | "STAR" | "SUNUM";
  medicalFacts?: string;         // karakterin tutarlı kalması için vaka gerçekleri
}

/** Karakter LLM'inin her turdaki çıktısı */
export interface CharacterTurn {
  emotion: Emotion;
  intensity: number;             // 0–1
  mood: number;                  // 0–100 → duygu çizgisi (100 = sakin/güven, 0 = kriz)
  clip: ClipId | null;           // metinden önce çalınacak klip
  text: string;                  // en fazla 2 cümle, Türkçe, konuşma dili
  end: boolean;                  // karakter konuşmayı bitirdiyse
}

/** Tarayıcıdaki zaman çizelgesi, t0 = kayıt başlangıcı (ms) */
export type TimelineEvent =
  | { t: number; type: "user_speech_start" | "user_speech_end" }
  | { t: number; type: "char_audio_start" | "char_audio_end"; turn: number; emotion: Emotion }
  | { t: number; type: "barge_in"; turn: number }
  | { t: number; type: "pitch"; hz: number | null }        // ~20 Hz örnekleme
  | { t: number; type: "gaze"; atCamera: boolean };        // ~10 Hz örnekleme

export interface WhisperWord { word: string; start: number; end: number } // saniye
export interface DialogueLine { speaker: "user" | "character"; text: string; t: number; emotion?: Emotion }

export interface Metrics {
  measured: boolean;                     // yazılı modda false
  speakingTimeSec: number;
  wpm: number;
  longPauses: { count: number; items: { at: number; durSec: number }[] };
  fillers: { total: number; perMin: number; byWord: Record<string, number>; at: number[] };
  interruptions?: { count: number; items: { at: number; overlapSec: number }[] }; // Zor Konuşma
  silenceTolerance?: { afterEmotionalTurns: { turn: number; waitSec: number }[]; avgSec: number };
  jargon?: { term: string; at: number; sentence: string }[];
  monotony?: { semitoneStd: number; label: "monoton" | "dengeli" | "canli" };
  gaze?: { atCameraRatio: number };      // 0–1
  moodCurve: { t: number; mood: number }[];
}

export type StepStatus = "yapildi" | "kismen" | "yapilmadi";
export interface EvidenceItem {
  quote: string;            // transkriptten birebir alıntı
  at?: number;              // saniye
  evidenceFound?: boolean;  // validateEvidence doldurur
}
export interface SpikesStep {
  key: "S1" | "P" | "I" | "K" | "E" | "S2";
  label: string;
  status: StepStatus;
  evidence: EvidenceItem[];  // "yapilmadi" ise boş olabilir
  comment: string;           // 1 cümle
}
export interface Suggestion { original: string; better: string; why: string }

export interface Evaluation {
  framework: "SPIKES" | "STAR" | "SUNUM";
  spikes?: SpikesStep[];
  star?: { key: "S" | "T" | "A" | "R"; present: StepStatus; evidence: EvidenceItem[]; comment: string }[];
  structure?: { intro: StepStatus; body: StepStatus; conclusion: StepStatus; answeredQuestion: boolean; comment: string };
  jargonReview?: { term: string; plainAlternative: string }[];
  strengths: string[];       // en fazla 3
  suggestions: Suggestion[]; // 2–4 adet, transkriptten alıntılı
  summary: string;           // 2–3 cümle
}

export interface Session {
  id: string; scenarioId: string; mode: Mode; inputMode: "voice" | "text";
  createdAt: string;
  dialogue: DialogueLine[];
  words: WhisperWord[];
  timeline: TimelineEvent[];
  metrics: Metrics;
  evaluation: Evaluation;
  instructor?: { approved: boolean; edits: Partial<Evaluation>; note: string; at: string };
}
```

---

## 8. API sözleşmeleri

| Route | Metot | Girdi | Çıktı | Not |
|---|---|---|---|---|
| `/api/realtime-token` | POST | `{}` | `{ clientSecret, expiresAt }` | Transkripsiyon oturumu: `gpt-4o-transcribe`, `language:"tr"`, server VAD (`threshold: 0.6`, `silence_duration_ms: 700`). Prompt KULLANILMAZ: gpt-4o-transcribe sessizlikte prompt metnini kullanıcı cümlesi gibi döndürüyordu (28 Kasım testi). Dolgular konuşma sonrası whisper-1 ile sayılır. |
| `/api/character` | POST | `{ scenarioId, history: DialogueLine[], userText }` | `CharacterTurn` | JSON şeması zorunlu, geçersiz JSON'da 1 kez yeniden dene, ikinci hatada `{emotion: önceki, text:"Anlamadım, tekrar eder misiniz?"}` döndür. Zaman aşımı 6 sn. |
| `/api/tts` | POST | `{ text, emotion, intensity, scenarioId }` | `audio/wav` veya `audio/mpeg` stream | Sağlayıcı ve ses, senaryodaki `character.voice` alanından okunur; yoksa `TTS_PROVIDER` + `FREYA_VOICE`. Hata olursa sıradaki sağlayıcıya geç (freya → elevenlabs → openai). |
| `/api/transcribe` | POST (multipart) | `file: webm` | `{ text, words: WhisperWord[], segments }` | `whisper-1`, `language:"tr"`, `prompt` = dolgu kelimeli örnek (9.4). |
| `/api/evaluate` | POST | `{ scenarioId, dialogue, metrics }` | `Evaluation` (kanıt doğrulamalı) | Sunucu `validateEvidence` çalıştırır. |
| `/api/sessions` | GET / POST / PATCH | Liste / `Session` / `{id, instructor}` | `Session` | JSON dosya depolama |

### 8.1 TTS adaptör arayüzü

```ts
export interface TTSProvider {
  name: "freya" | "elevenlabs" | "openai" | "mock";
  synthesize(req: { text: string; emotion: Emotion; intensity: number; voiceId?: string }):
    Promise<ReadableStream<Uint8Array>>;   // mp3
}
```

- **Freya:** `new OpenAI({ baseURL: FREYA_TTS_BASE_URL, apiKey: FREYA_API_KEY }).audio.speech.create({ model: FREYA_TTS_MODEL, voice: scenario.character.voice.voiceId, input, response_format: "mp3" })`. Duygu parametresi yok; duygu **Freya ses etiketleri + yerel klip + noktalama** ile verilir:

  | emotion | Metne eklenen Freya etiketi | Yerel klip (metinden önce) | Noktalama |
  |---|---|---|---|
  | `sakin` / `rahatlamis` | — / `[breath]` | — | normal |
  | `endiseli` | `[hmm]` veya `[eee]` (cümle başı) | — | kısa cümleler |
  | `uzgun` | `[deep breath]` · cümle arası `[pause]` | `sigh_heavy` | "…" |
  | `agliyor` | `[breath]` · `[pause]` | `sob` / `cry_short` | yarım cümleler, "…" |
  | `sokta` | `[pause]` | `gasp` | tek kelimelik cümleler |
  | `ofkeli` | `[deep breath]` (cümle başı) | `angry_exhale` | ünlem |

  Etiket eşlemesi `lib/tts/freya-tags.ts` içinde tek tabloda durur ve birim testi yazılır. Etiketler karakter LLM'inin `text` alanına **eklenmez**; LLM düz metin üretir, etiketleri adaptör ekler. Böylece başka bir TTS sağlayıcısına geçildiğinde etiketler metinde kalmaz.

### 8.2 STT adaptör arayüzleri

```ts
export interface LiveSTTProvider {          // tarayıcı tarafı
  name: "freya-ws" | "openai-realtime" | "gemini-live" | "mock";
  start(stream: MediaStream): Promise<void>;
  stop(): Promise<void>;
  on(ev: "speech_start" | "speech_end", cb: (tMs: number) => void): void;
  on(ev: "partial" | "final", cb: (text: string, tMs: number) => void): void;
  on(ev: "error", cb: (e: Error) => void): void;
}
export interface PostCallSTTProvider {      // sunucu tarafı
  name: "whisper" | "freya" | "mock";
  transcribe(file: Blob, lang: "tr"): Promise<{ text: string; words: WhisperWord[]; segments: unknown[] }>;
  supportsWordTimestamps: boolean;
}
```

- **freya-ws:** Freya VAD olayı göndermediği için `speech_start`/`speech_end` olaylarını tarayıcıda enerji tabanlı bir VAD üretir (`lib/audio/vad.ts`: RMS eşiği + 600 ms sessizlik). Tur metni = turdaki `final`'ler + son `partial`, `FREYA_TURN_SETTLE_MS` beklendikten sonra (bölüm 3.1). Tarayıcı `ws://localhost:WS_PROXY_PORT`'a bağlanır, asla doğrudan Freya'ya bağlanmaz. VAD, tur birleştirme ve proxy için birim/integration testi zorunlu.
- **Araya girme ve sessizlik metrikleri** hangi sağlayıcı seçilirse seçilsin aynı `TimelineEvent` biçimine dönüşür. Metrik kodu sağlayıcıdan habersizdir.
- **ElevenLabs v3:** Metnin başına duyguya göre etiket ekle: `uzgun→[sad]`, `agliyor→[crying]`, `ofkeli→[angry]`, `endiseli→[nervous]`, `sokta→[gasps]`. Bu durumda yerel klibi atla, aynı anda ikisi çalmasın.
- **OpenAI:** `instructions` alanına duygu talimatı ver ("Sesi titreyen, üzgün bir hasta yakını gibi konuş").

---

## 9. Prompt'lar

### 9.1 Karakter sistem prompt'u (`lib/prompts/character.ts`)

```
Sen bir hastane eğitim simülasyonunda rol yapan bir karaktersin. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, tıbbi tavsiye verme, kullanıcıya ders verme.

KARAKTER: {name}, {age} yaşında, hastanın {relation}. Kişilik: {personality}.
ŞU AN BİLDİĞİN: {knows}
GİZLİ BİLGİLER (yalnızca kullanıcı doğrudan sorarsa, birer birer aç): {hiddenInfo}
VAKA GERÇEKLERİ (tutarlı kal, uydurma): {medicalFacts}
KARŞINDAKİ: {learnerRole}

DUYGU KURALLARI:
- Başlangıç duygun: {startEmotion}. Duygun her turda kullanıcının sözlerine göre değişir.
- Tıbbi jargon duyarsan ("entübe", "prognoz", "metastaz" vb.): {onJargon}
- Kötü haber uyarı cümlesi olmadan, birden verilirse: {onBluntNews}
- Empati gösterilirse ("çok zor olmalı", "yanınızdayım"): {onEmpathy}
- Kullanıcı acele ederse, sözünü keserse ya da sessizliğine izin vermezse: {onRush}
- mood: 0 = kriz/çöküş, 100 = sakin ve güvende. Değişim bir turda en fazla ±25 olsun.

ÇIKTI: Yalnızca şu JSON:
{"emotion": "...", "intensity": 0-1, "mood": 0-100, "clip": "..."|null, "text": "...", "end": false}
- text: en fazla 2 kısa cümle, günlük Türkçe, gerçek bir insan gibi. Ağlarken yarım cümleler kurabilirsin.
- clip: agliyor→"sob" ya da "cry_short", uzgun→"sigh_heavy", ofkeli→"angry_exhale",
  sokta→"gasp", sakin/rahatlamis→null ya da "sigh_soft".
- end: kullanıcı konuşmayı uygun şekilde kapattıysa ya da konuşma 6 dakikayı aştıysa true.
```

**Sahne modu karakteri (mülakatçı):** Nötr ve profesyonel. Soruyu sorar, en fazla 1 takip sorusu sorar ("Sonuç ne oldu?"), sonra kapatır. `emotion` her zaman `"sakin"`, `clip` her zaman `null`.

### 9.2 SPIKES değerlendirici (`lib/prompts/evaluator-spikes.ts`)

```
Sen bir hemşirelik iletişim eğitmenisin. Aşağıdaki diyaloğu SPIKES protokolüne göre değerlendir.
Sayısal metrikler (hız, duraklama, araya girme, dolgu) sana HAZIR verilmiştir; bunları yeniden
hesaplama, yalnızca yorumunda kullan.

KURALLAR:
1. Her SPIKES adımı için status: "yapildi" | "kismen" | "yapilmadi".
2. "yapildi" ya da "kismen" dediğin her adım için evidence alanına kullanıcının söylediği
   cümleden BİREBİR alıntı koy (kelimesi kelimesine). Uydurma alıntı yasak.
3. Kanıt bulamıyorsan status "yapilmadi" olmalı.
4. E (Emotions) adımında metriklerdeki silenceTolerance değerini dikkate al:
   karakter ağladıktan sonra 2 saniyeden kısa bekleme empatiyi zayıflatır.
5. suggestions: 2–4 öneri. original = kullanıcının sorunlu cümlesi (birebir),
   better = "şöyle söyleyebilirdin" önerisi, why = 1 cümle.
6. jargonReview: metriklerdeki jargon terimleri için sade Türkçe karşılık.
7. Türkçe, kısa, yargılamayan ve yapıcı bir dil kullan.
ÇIKTI: Evaluation JSON şeması (framework:"SPIKES").

SENARYO: {scenario.title} — {scenario.brief}
METRİKLER: {metrics JSON}
DİYALOG: {dialogue, her satır "[mm:ss] Kullanıcı/Karakter: metin"}
```

### 9.3 Sahne değerlendirici (`lib/prompts/evaluator-stage.ts`)
Aynı yapıda çalışır. `framework` mülakat sorusu ise `"STAR"`, sunum ise `"SUNUM"` olur. `structure` alanı (giriş–gelişme–sonuç, soruya cevap verildi mi) ve STAR maddeleri kanıtlı olarak doldurulur. Dolgu ve hız yorumları metriklerden alınır.

### 9.4 STT prompt'u (dolgu kelimeleri korunsun)

Hem Realtime hem whisper-1'in `prompt` alanına şu metin verilir:
```
Iıı, şey, yani, bu konuda, hani, aslında, ee, şimdi şöyle söyleyeyim, ıı, tamam mı.
```
> **Neden?** Whisper, prompt'taki üslubu taklit etme eğilimindedir. Prompt'ta dolgu kelimeleri olunca bunları transkriptten silme olasılığı azalır. **Bu davranış hackathondan önce test edilmeli.** Kötü sonuç verirse dolgu sayımı Realtime transkriptinden de yapılır ve iki kaynaktan büyük olanı alınır.

---

## 10. Metrik hesapları (`lib/metrics`): hepsi kodla

Ortak normalizasyon (`normalize.ts`): `toLocaleLowerCase("tr-TR")`, noktalama işaretlerini kaldır, `ı/i` ayrımını koru, birden fazla boşluğu teke indir.
"Kullanıcı konuşma aralıkları": whisper segmentleri + `user_speech_start/end` olayları.

| Metrik | Formül | Varsayılan eşikler (`config.ts`, ayarlanabilir) |
|---|---|---|
| **Konuşma hızı (WPM)** | `kelime sayısı / (konuşma süresi sn / 60)`. Süre = kullanıcı konuşma aralıklarının toplamı (karakter konuştuğu süreler hariç). | Zor Konuşma ideal: **90–130**. Sahne ideal: **110–150**. Dışına çıkılırsa "yavaş"/"hızlı". |
| **Uzun duraklama** | Aynı kullanıcı turundaki ardışık iki kelime arası boşluk `> 2,0 sn`. Turlar arası boşluklar sayılmaz. | Sahne: dakikada > 2 ise uyarı. Zor Konuşma'da bilgi amaçlı gösterilir. |
| **Dolgu kelimeleri** | Normalize edilmiş kelimeler sözlükle eşleştirilir. Sayılar dakika başına verilir, konumlar zaman çizelgesine işlenir. | Dakikada > 4 → "yüksek". |
| **Araya girme** | Kullanıcı konuşma başlangıcı `t ∈ [char_audio_start + 300 ms, char_audio_end]` aralığına düşüyorsa 1 sayılır. Çakışma süresi kaydedilir. | ≥ 2 → uyarı. |
| **Sessizliğe dayanma** | `emotion ∈ {agliyor, uzgun, sokta}` olan her karakter turundan sonra: `ilk kullanıcı kelimesinin start'ı − char_audio_end`. | < 2 sn → "acele"; 2–6 sn → "iyi"; > 8 sn → "uzun". |
| **Tıbbi jargon** | `jargon.tr.json` ile kök eşleşmesi (örn. `entübe*`, `prognoz*`). Eşleşen cümleler LLM'in `jargonReview` alanına gider. | Her eşleşme listelenir. |
| **Monotonluk** | Kullanıcı konuşurken toplanan `pitch` örneklerinden (null'lar atılır) semiton dönüşümü: `12·log2(hz/medyan)`, ardından standart sapma. | < 2,0 → "monoton"; 2,0–4,5 → "dengeli"; > 4,5 → "canlı". |
| **Göz teması** | Kullanıcı konuşurken `gaze.atCamera === true` olan örneklerin oranı. `atCamera`: baş yaw ve pitch açısı ±15° içindeyse ve iris göz merkezine yakınsa. | < %50 → uyarı. |
| **Duygu eğrisi** | Karakterin her turundaki `mood` değeri, `char_audio_start` zamanıyla eşleştirilir. | — |

**Dolgu sözlüğü (`fillers.tr.json`):**
```json
{
  "strong": ["ıı", "ııı", "ıııı", "ee", "eee", "eeee", "hmm", "mmm", "şey", "yani", "hani"],
  "weak":   ["aslında", "işte", "falan", "böyle", "tamam mı", "şimdi"]
}
```
`weak` kelimeler ayrı sayılır, "olası dolgu" olarak gösterilir ve toplam puana katılmaz. Bunun sebebi, bu kelimelerin cümlede gerçek anlam taşıyabilmesi.

**Jargon sözlüğü (`jargon.tr.json`, ilk sürüm):**
`entübe, entübasyon, prognoz, metastaz, malign, benign, arrest, kardiyak arrest, sepsis, septik, ventilatör, CPR, resüsitasyon, palyatif, onkolojik, biyopsi, lezyon, insizyon, hemodinami, hemodinamik, inotrop, sedasyon, sedatize, ekstübasyon, nekroz, iskemi, enfarktüs, MI, KOAH, ARDS, GKS, anestezi, post-op, pre-op`
→ Listeyi pilot hemşirelik hocasıyla genişletin.

**Birim testleri:** `tests/fixtures/whisper-zk-1.json` (elle hazırlanmış, ~40 kelime, 2 dolgu, 1 uzun duraklama) ve buna karşılık gelen sahte bir timeline. Her metrik için en az 1 test yazılır.

---

## 11. Senaryolar (içerik)

### 11.1 `zk-kritik-baba`: Yoğun bakımdaki baba (MVP, demo senaryosu)

- **Öğrenci rolü:** Dahiliye yoğun bakımında hemşiresiniz. Doktor ameliyatta; aile bilgi bekliyor.
- **Vaka özeti (kullanıcıya gösterilir):** Mehmet Bey (68) iki gün önce ağır zatürreyle yattı. Bu gece durumu kötüleşti ve solunum makinesine bağlandı. Kızı Elif bekleme salonunda. Ona durumun ciddi olduğunu ve önümüzdeki 48 saatin kritik olduğunu anlatmanız gerekiyor.
- **Karakter:** Elif, 34, kızı. Öğretmen, kontrolcü, kaygılı. Başlangıç: `endiseli`, mood 45. **Ses:** Freya `leyla`.
- **Bildiği:** Babası "biraz nefes darlığı" nedeniyle yatırıldı, iyileşiyor sanıyor.
- **Gizli bilgiler:** (1) Annesi 2 yıl önce aynı hastanede vefat etti. (2) Kardeşi yurt dışında, uçak bileti alıp almamaya karar veremiyor. (3) Babasına son gün sert bir şey söyledi, suçluluk duyuyor.
- **Tetikleyiciler:** Jargonda → "Ne demek entübe? Türkçe söyler misiniz?" + mood −15. Kötü haber uyarısız verilirse → `sokta`, sonra `agliyor`, mood −25. Empati gösterilirse → mood +10, sonraki turda bir gizli bilgiyi açar. Acele edilirse → `ofkeli`: "Bir dakika! Siz beni dinliyor musunuz?"

### 11.2 `zk-ofkeli-ogul`: Ertelenen ameliyat (öfkeli yakını yatıştırma)

- **Öğrenci rolü:** Genel cerrahi servisinde hemşiresiniz.
- **Vaka özeti:** Ayşe Hanım'ın (72) safra kesesi ameliyatı acil bir vaka yüzünden üçüncü kez ertelendi. Oğlu Murat koridorda bağırıyor.
- **Karakter:** Murat, 45, oğlu. Esnaf, yorgun, işten izin alıp gelmiş. Başlangıç: `ofkeli`, mood 20. **Ses:** Freya `ali` (alternatif: `alper`, `mustafa`; bench-tts'te dinlenip seçilir).
- **Gizli bilgiler:** (1) Annesi iki gündür aç bekletiliyor ve bundan çok rahatsız. (2) Murat'ın asıl korkusu annesinin ameliyatsız kötüleşmesi.
- **Hedef davranış:** Öfkeyi kabul etmek, savunmaya geçmemek, somut bir plan vermek ("Doktorunuzla 15 dakika içinde görüşmenizi ayarlıyorum").

### 11.3 `zk-vefat` (opsiyonel): Vefat haberi
Duygusal yoğunluğu çok yüksek olan bu senaryo, ancak ilk iki senaryo cilalandıysa eklenir. Demoda kullanılmaz.

### 11.4 `sahne-tanit`: "Kendinizi tanıtın" (demo ısınması, 30 sn–1 dk)
Mülakatçı: "Merhaba, kendinizden kısaca bahseder misiniz?" Takip sorusu: "Neden bu alanı seçtiniz?"

### 11.5 `sahne-star`: "Zorlandığınız bir projeyi anlatın"
Mülakatçı STAR'ı tetikleyen bir soru sorar. Eksik parça varsa tek bir takip sorusu sorar ("Peki sonuç ne oldu?").

---

## 12. Ekranlar ve kullanıcı akışı

> Görsel taslaklar `images/` klasöründe, PDF'te ve whiteboard'da yer alıyor. Renkler: arka plan krem (`#FAF7F2`), birincil renk koyu petrol (`#0F4C5C`), vurgu mercan (`#E36414`). Font: Inter.

| # | Ekran | Ana öğeler | Davranış |
|---|---|---|---|
| 1 | **Mod ve senaryo seçimi** (`/`) | İki büyük mod kartı (Zor Konuşma / Sahne); seçilen modun senaryo kartları (başlık, zorluk etiketi, süre) | Kart tıklanınca `/case/:id` sayfasına gidilir |
| 2 | **Vaka özeti** (`/case/:id`) | Vaka metni, karakter kartı (isim, yaş, yakınlık), rolünüz, süre, "Mikrofon izni ver" ve (Sahne'de) "Kamera izni ver" butonları, etik notu | İzinler verilince "Başla" aktifleşir |
| 3 | **Canlı konuşma** (`/session/:id`) | Solda karakter paneli (duyguya göre değişen görsel + duygu etiketi), ortada canlı transkript, üstte **duygu çizgisi**, altta mikrofon durumu (dinliyor / konuşuyor / düşünüyor), süre sayacı, "Bitir" ve "Yazılı moda geç" butonları. Sahne'de sağ üstte kamera önizlemesi ve göz teması göstergesi. | Bölüm 4.2'deki canlı döngü |
| 4 | **Karne** (`/report/:id`) | Üstte 3 büyük sayı (örn. "4/6 SPIKES adımı", "dakikada 14 'yani'", "%40 göz teması"); SPIKES adım listesi (✓ / ◐ / ✗ + kanıt alıntısı + zaman); duygu eğrisi (araya girme ve uzun sessizlik noktaları işaretli); metrik kutuları; dolgu kelimesi zaman çizelgesi; "Şöyle söyleyebilirdin" kartları; "Kanıtsız puan yok" rozeti | Kanıta tıklanınca transkriptte ilgili satır vurgulanır |
| 5 | **Eğitmen onayı** (`/instructor/:id`) | Karne + her adımın durumu düzenlenebilir + not alanı + "Onayla" | `PATCH /api/sessions`, karnede "Eğitmen onaylı" rozeti |

### Görsel taslaklar

![Oturum akışı](images/07-oturum-akisi.png)
![Teknik mimari](images/08-mimari.png)
![Ekran 1: Mod ve senaryo seçimi](images/01-senaryo-secimi.png)
![Ekran 2: Vaka özeti](images/02-vaka-ozeti.png)
![Ekran 3: Canlı konuşma](images/03-canli-konusma.png)
![Ekran 4: Karne](images/04-karne.png)
![Ekran 3b: Sahne modu](images/05-sahne-modu.png)
![Ekran 5: Eğitmen onayı](images/06-egitmen-onayi.png)

> Taslaklardaki karakter görseli yer tutucudur (baş harf + renk). Gerçek uygulamada duyguya göre değişen görsel kullanılacak.

**Karakter görseli (MVP):** `public/characters/<karakter>-<duygu>.svg`. Her duygu için 1 görsel yeterli (7 adet), duygu değişiminde 200 ms fade ile geçiş. GLB avatar yalnızca "olsa iyi olur".

---

## 13. Hata ve yedek planları (kodda karşılığı olmalı)

| Durum | Davranış |
|---|---|
| Realtime bağlanamıyor / 2 kez koptu | Otomatik **yazılı moda** geç ve kullanıcıya bildir. Karakter ve karne aynı şekilde çalışır. |
| TTS hata veriyor / 4 sn'de ses yok | Sıradaki sağlayıcıya geç. Hepsi düşerse karakter metnini ekranda göster ve klipleri çalmaya devam et. |
| LLM JSON bozuk | 1 kez yeniden dene, sonra güvenli cevap ver (bölüm 8). |
| whisper-1 hata | Realtime transkriptinden metrik hesapla (zaman damgası tur bazında, kelime bazında değil). Karnede "yaklaşık" etiketi göster. |
| İnternet yok | `DEMO_REPLAY=1` modu: `data/demo/` altındaki kayıtlı oturumu oynat ve karneyi göster. |
| Karakter rolden çıktı ("Ben bir yapay zekâyım") | Yasaklı ifade listesiyle yakala, cevabı yeniden üret. |

---

## 14. 36 saatlik plan ve milestone'lar

| Saat | Milestone | İş | Kabul kriteri |
|---|---|---|---|
| 0–2 | **M0 Kurulum** | Repo, Next.js iskeleti, `.env`, `lib/types.ts`, **test altyapısı** (vitest, msw, Playwright, `npm run check`), mock sağlayıcılar | `npm run dev` çalışıyor · `npm run check` yeşil · `npm run test:live -- tts` Freya'dan ses alıyor |
| 2–8 | **M1 İlk hat** | Realtime transkripsiyon + `/api/character` + `/api/tts` + player | Kullanıcı Türkçe konuşuyor, karakter **sesli** cevap veriyor · pcm16, VAD, TTS/character route testleri yeşil · E2E-1 (yazılı mod) geçiyor |
| 8–14 | **M2 Duygu + Karne v1** | CharacterTurn duyguları, klipler, duygu çizgisi, recorder + whisper + metrikler (WPM, dolgu, araya girme, sessizlik) + SPIKES değerlendirici + karne sayfası | `zk-kritik-baba` baştan sona oynanıyor, kanıtlı karne üretiliyor · tüm metrik + evidence birim testleri yeşil · E2E-2 (sahte mikrofon) geçiyor |
| 14–18 | **M3 Sahne modu** | Mülakatçı karakteri, `sahne-tanit` + `sahne-star`, monotonluk, uzun duraklama, STAR değerlendirici | İki mod da çalışıyor · STAR/monotonluk testleri yeşil · eval-1 (iyi/kötü konuşma) geçiyor. **18. saatte kapsam DONDURULUR** |
| 18–24 | **M4 Cila** | UI tasarımı, karne görselleri, dolgu zaman çizelgesi, yazılı yedek mod, `zk-ofkeli-ogul` | Demo kalitesinde arayüz |
| 24–28 | — | Vardiyalı uyku | — |
| 28–32 | **M5 Sağlamlaştırma** | 20+ deneme konuşması, prompt ayarı, hata yolları (bölüm 13), göz teması (zaman varsa) | 5 ardışık konuşmada çökme yok · hata yolu testleri (bölüm 13) yeşil · gecikme benchmark'ı p50 < 2,5 sn |
| 32–36 | **M6 Sahne** | Yedek demo videosu, `DEMO_REPLAY` verisi, sunum ve jüri soruları provası | Sahneye hazır · son `npm run check` + `test:e2e` + `test:live` raporu kaydedildi |

**Ekip görev dağılımı (öneri):**

- **Kişi A (Ses hattı):** realtime.ts, recorder, player, timeline, TTS adaptörleri.
- **Kişi B (Zekâ):** prompt'lar, `/api/character`, `/api/evaluate`, metrikler, testler, senaryo içerikleri.
- **Kişi C (Ürün yüzü):** tüm ekranlar, duygu çizgisi, karne, sunum ve demo videosu.

---

## 15. Demo senaryosu (3–4 dk)

1. **Açılış (20 sn):** Problem: hemşirelik öğrencileri ilk kötü haberi provasız veriyor.
2. **Isınma (30 sn):** Bir jüri üyesi `sahne-tanit` ile kendini tanıtıyor; dolgu, hız ve göz teması raporu anında geliyor.
3. **Ana sahne (2 dk):** Bir gönüllü `zk-kritik-baba` senaryosunu oynuyor. Elif bir noktada ağlıyor ya da sinirleniyor, duygu çizgisi düşüyor.
4. **Karne (anında):** Atlanan SPIKES adımı, araya girme sayısı, sorunlu cümle ve "şöyle söyleyebilirdin" önerisi gösteriliyor.
5. **Kapanış:** "Aynı motor, farklı senaryo: hastane odasından mülakat masasına."

**Yedekler:** yaka mikrofonu, yazılı mod, mobil hotspot, kayıtlı demo videosu, `DEMO_REPLAY`.

---

## 16. Etik ve gizlilik

- Gerçek hasta verisi yok; bütün senaryolar sentetik.
- Ekran 2'de açık rıza metni gösterilir: "Ses ve kamera yalnızca bu oturumda analiz için kullanılır; ham kayıt saklanmaz."
- Ham `.webm` kaydı transkripsiyondan sonra silinir. `data/sessions` içinde yalnızca metin ve metrikler kalır.
- Karakter tıbbi tavsiye vermez. Karnede "Bu bir eğitim aracıdır; son değerlendirme eğitmene aittir" notu yer alır.

---

## 17. Açık kararlar (hackathondan önce kapatılacak)

> Bu kararların sonuçları `docs/bench-results.md` dosyasında olacak. Ajan işe başlamadan önce bu dosyayı okur ve `.env.example`'ı buna göre doldurur. Bir karar hâlâ açıksa varsayılan değer kullanılır (köşeli parantez içinde).

- [ ] TTS: Freya mı ElevenLabs mı birincil olacak? (bench-tts) [Freya]
- [ ] Canlı STT: Freya WS mi OpenAI Realtime mı? (bench-live-stt: Freya'da ~500 ms LocalAgreement + 700 ms tur beklemesi var, Realtime ile karşılaştırılacak) [OpenAI Realtime]
- [x] Konuşma sonu STT: `freya-stt` kelime zaman damgası **vermiyor** (doküman) → **whisper-1**.
- [ ] Hangi STT dolgu kelimelerini koruyor? (bench-fillers; freya-stt'de `prompt` parametresi yok) → `FILLER_SOURCE` [whisper]
- [x] Freya WS: mesaj şeması belli (`partial`/`final`/`result`/`error`); kısa ömürlü token **yok** → **ws-proxy zorunlu**. Gerçek mesajlar yine de `tests/fixtures/freya-ws-frames.json`'a kaydedilir.
- [x] **Karakter sesleri:** Freya'da 3 erkek ses var. Elif = `leyla` (alternatif `zeynep`/`alev`), Murat = `ali` (alternatif `alper`/`mustafa`). Senaryo JSON'undaki `character.voice` ile belirlenir. Son seçim bench-tts dinlemesinde yapılır.
- [x] Freya TTS: duygu parametresi yok, ses etiketleri var (`[deep breath]`, `[pause]`, `[hmm]`…); streaming belgelenmemiş → tam dosya + TTFB ölçümü. `tts-1` mi `tts-1-hd` mi: bench-tts.
- [ ] Freya model API'leri **Closed Beta**: anahtar alınınca erişim, kredi ve 429 limitleri kontrol edilecek.
- [ ] `CHARACTER_MODEL` ve `EVALUATOR_MODEL` değerleri [bench-roundtrip'te en hızlı geçerli JSON veren model / en güçlü model]
- [ ] **Oturum başına maliyet** (5 dakikalık bir konuşma: STT + LLM + TTS + değerlendirme). bench sırasında ölçülür, sunumda kullanılır.
- [ ] **Hackathon kuralları:** Yarışma günü açıklanacak. Bu yüzden önceden **kod yazılmaz**; yalnızca bu dosya, içerik (senaryolar, sözlükler, klipler, görseller, altın transkriptler, ses seti) ve bench sonuçları hazırlanır. Kod 0. saatte bu dosyadan başlar. Kurallar önceden hazırlanmış kodu serbest bırakırsa bench script'leri doğrudan repoya alınır.
- [ ] **Jüri kriterleri:** Yarışma günü açıklanınca demo akışı (bölüm 15) ve sunum bu kriterlere göre son kez ayarlanır.

---

## 18. Test stratejisi (zorunlu, atlanamaz)

> **İlke:** Demo sahnede çökmemeli ve karnedeki her sayı doğru olmalı. Bu ürünün iddiası "yapay zekâ öyle dedi değil, ölçüm". Ölçümün kendisi test edilmezse bu iddia boşa düşer.

### 18.1 Test katmanları ve komutlar

| Katman | Araç | Ne test edilir | Komut | Ne zaman çalışır |
|---|---|---|---|---|
| **Unit** | vitest | `lib/metrics/*`, `normalize`, `evidence`, `pcm16`, `vad`, prompt oluşturucular, JSON şema doğrulayıcıları, `config` eşikleri | `npm run test:unit` | Her değişiklikte |
| **Contract** | vitest + msw | Her sağlayıcı adaptörünün (freya-tts, freya-stt, freya-ws, whisper, openai-realtime, elevenlabs, llm) doğru isteği atması ve **kayıtlı gerçek cevapları** (fixture) doğru parse etmesi | `npm run test:contract` | Her değişiklikte |
| **Integration** | vitest (Next route handler'ları doğrudan çağrılır) | `/api/character`, `/api/tts`, `/api/transcribe`, `/api/evaluate`, `/api/sessions` uçları; mock sağlayıcılarla, hata yolları dahil | `npm run test:int` | Her değişiklikte |
| **E2E** | Playwright (Chromium, `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`) | Kullanıcı akışları uçtan uca, mock LLM/TTS ile | `npm run test:e2e` | Her milestone sonunda |
| **Eval** | vitest + gerçek LLM (opt-in) | Karakterin rolde kalması, JSON geçerliliği, değerlendiricinin iyi/kötü konuşmayı ayırması | `npm run test:eval` | M2, M3, M5 sonunda |
| **Live smoke** | vitest + gerçek API'ler (opt-in, `LIVE=1`) | Freya TTS/STT/WS, whisper, LLM gerçekten cevap veriyor mu? Gecikme ölçümü | `npm run test:live` | Her milestone sonunda + sahneden önce |
| **Bench** | node script'leri | Sağlayıcı karşılaştırmaları (bölüm 18.5) | `npm run bench` | Hackathondan önce + M5 |

`npm run check` = `tsc --noEmit` + `eslint` + `test:unit` + `test:contract` + `test:int`. **Bu komut yeşil değilse milestone bitmemiştir.**
Canlı testler (`eval`, `live`, `bench`) API kredisi harcadığı için `check`'e dahil değildir, ama milestone tablosunda nerede çalışacakları yazılıdır.

### 18.2 Zorunlu test listesi (minimum)

**Metrikler (`tests/unit/metrics/`)**: her biri için normal durum + sınır durum + boş girdi:

- `wpm`: 60 kelime / 30 sn konuşma → 120. Karakterin konuştuğu süre paydaya **girmemeli**.
- `pauses`: 2,0 sn boşluk sayılmaz, 2,1 sn sayılır. Turlar arası boşluk sayılmaz.
- `fillers`: "Iıı, şey, yani" → strong 3. "Aslında haklısınız" → weak 1, strong 0. Büyük harf ve noktalama farkı sonucu değiştirmemeli. **Türkçe I/ı ve İ/i dönüşümü:** "IIı" → "ııı" olmalı, "ııı"/"iii" karışmamalı.
- `interruptions`: karakter 10,0–14,0 sn arası konuşuyor; kullanıcı 10,2'de başlarsa → 0 (300 ms tolerans), 12,0'de başlarsa → 1, 14,5'te başlarsa → 0.
- `silence`: `agliyor` turu 20,0'de bitti, ilk kullanıcı kelimesi 21,4 → 1,4 sn, "acele".
- `jargon`: "entübe ettik", "Entübasyon", "prognozu" → 3 eşleşme. "tüp" → 0.
- `monotony`: sabit 200 Hz → std ≈ 0 → "monoton". 150–300 Hz arası → "canlı". `null` örnekler atlanır.
- `gaze`: 10 örnekten 7'si true → 0,7. Kullanıcı konuşmuyorken alınan örnekler sayılmaz.
- `moodCurve`: mood değerleri doğru zamanlara eşleşiyor.

**Kanıt doğrulama (`tests/unit/evidence.test.ts`):**

- Birebir alıntı → bulundu. Noktalama ve büyük/küçük harf farkı → bulundu. Bir kelimesi değişmiş alıntı (≥ %85 benzerlik) → bulundu. **Uydurma alıntı → bulunamadı** ve `evidenceFound: false`. Karakterin cümlesinden alıntı (kullanıcının değil) → bulunamadı.

**Ses yardımcıları:** `pcm16`: 48 kHz sinüs → 16 kHz, örnek sayısı ⅓, değerler int16 aralığında, little-endian. `vad`: sessizlik → olay yok; 1 sn ses + 700 ms sessizlik → `speech_start` + `speech_end`.

**Freya'ya özel:**
- `freya-tags`: her `emotion` için doğru etiket ekleniyor. ElevenLabs/OpenAI adaptörüne giden metinde Freya etiketi **kalmıyor**.
- `freya-ws` tur birleştirme: kayıtlı mesaj dizisi (`final: "Babanızın"`, `partial: "durumu kö"`, `final: "durumu kötüleşti"` …) + VAD `speech_end` → tur metni `"Babanızın durumu kötüleşti"`. Yeni turda `final` tamponu sıfırlanıyor. `FREYA_TURN_SETTLE_MS` içinde gelen `final` metne ekleniyor.
- `freya-stt` hataları: `403` (kredi yok) ve `429` (hız limiti) → yedeğe düşüş ve kullanıcıya anlamlı mesaj. `400` (15 MB üstü dosya) → dosya bölünerek ya da whisper ile işleniyor.
- `ws-proxy`: tarayıcıdan gelen bağlantıda URL'de token yok; proxy Freya'ya `Authorization` başlığıyla bağlanıyor; Freya bağlantısı koparsa tarayıcıya `error` iletiliyor.

**LLM çıktı doğrulama:** `CharacterTurn` ve `Evaluation` için zod şemaları. Geçersiz JSON → 1 yeniden deneme → güvenli cevap. `mood` aralık dışı → kırpılır. `text` 2 cümleden uzun → kısaltılır.

**Contract (`tests/contract/`)**: Her sağlayıcı için **gerçek bir cevabı bir kez kaydet** (`tests/fixtures/providers/*.json`, `*.wav`) ve adaptörün onu doğru parse ettiğini doğrula. Freya WS için kayıtlı mesaj dizisi (`freya-ws-frames.json`) oynatılıp `partial/final` olaylarının sırası test edilir.

**Integration (`tests/int/`)**:

- `/api/character`: geçerli tur · LLM bozuk JSON · LLM zaman aşımı (6 sn) · rolden çıkma ifadesi → yeniden üretim.
- `/api/tts`: Freya 500 → ElevenLabs'a düşüş → OpenAI'ye düşüş → hepsi düşerse 503 + anlamlı hata.
- `/api/transcribe`: whisper fixture'ı → `words` dizisi dolu. Freya seçiliyse ve kelime damgası yoksa whisper'a düşüş.
- `/api/evaluate`: uydurma alıntılı LLM cevabı → ilgili madde kanıtsız işaretleniyor.
- `/api/realtime-token` ve WS proxy: anahtar **yanıtta ve tarayıcıya giden hiçbir yerde görünmüyor** (güvenlik testi).

**E2E (`tests/e2e/`, mock sağlayıcılar)**:

1. **E2E-1 Yazılı mod:** senaryo seç → vaka → yazılı moda geç → 4 mesaj → Bitir → karne sayfası açılıyor, SPIKES listesi var, zamana dayalı metrikler "ölçülmedi".
2. **E2E-2 Sesli mod (sahte mikrofon):** `tests/fixtures/audio/zk-demo.wav` mikrofon olarak verilir → transkript görünür → karakter cevabı oynatılır → karne üretilir.
3. **E2E-3 Sahne modu:** `sahne-tanit` + `fillers-heavy.wav` → karnede dolgu sayısı > 0.
4. **E2E-4 Yedek:** canlı STT bağlantısı kesilir (mock hata) → yazılı moda otomatik geçiş bildirimi.
5. **E2E-5 Eğitmen:** karnede bir adım değiştirilir → Onayla → rozet görünür.

**Eval (`tests/eval/`, gerçek LLM, her biri N=5 tekrar)**:

- **Karakter:** 5 hazır kullanıcı cümlesine karşı karakter: %100 geçerli JSON, 0 rolden çıkma, jargon cümlesine `mood` düşüşü, empati cümlesine `mood` artışı (en az 4/5).
- **Değerlendirici:** `tests/fixtures/transcripts/` altında elle yazılmış 3 altın transkript:
    - `good.json` (SPIKES'ın 6 adımı da var) → en az 5 adım "yapildi".
    - `bad.json` (P ve I yok, jargonlu, acele) → P ve I "yapilmadi", jargon önerisi var.
    - `partial.json` → beklenen adımlar kısmen.
    - Bütün kanıtlar `validateEvidence`'ten geçmeli (uydurma alıntı oranı %0 hedef, en fazla %5).

### 18.3 Mock sağlayıcılar
`LLM_PROVIDER=mock`, `TTS_PROVIDER=mock`, `LIVE_STT_PROVIDER=mock`, `POSTCALL_STT_PROVIDER=mock`. Mock'lar deterministiktir: `fixtures/`tan cevap döndürür. **Unit, integration ve E2E testleri internetsiz çalışmalıdır.** Bu, sahnede internet koparsa `DEMO_REPLAY` modunun da temelidir.

### 18.4 Test ses seti (`tests/fixtures/audio/`, 16 kHz mono wav + elle yazılmış doğru transkript `.txt`)

| Dosya | İçerik | Ne için |
|---|---|---|
| `clean-short.wav` | Dolgusuz, 10 sn, sakin konuşma | Temel STT doğruluğu, WPM |
| `fillers-heavy.wav` | "Iıı, şey, yani, hani…" yoğun, 20 sn | Dolgu korunuyor mu? |
| `long-pauses.wav` | 3 adet 3 sn'lik duraklama | Duraklama metriği |
| `jargon.wav` | "entübe ettik, prognoz kötü" | Jargon + STT tıbbi terimleri doğru yazıyor mu? |
| `fast.wav` | Hızlı konuşma | WPM üst sınırı |
| `monotone.wav` / `lively.wav` | Düz ve canlı tonlama | Monotonluk |
| `zk-demo.wav` | Demo senaryosunun kullanıcı tarafı (~60 sn) | E2E-2, gecikme |

Kayıtları 3 kişiden alın (farklı ses tonları), isimlendirme `<dosya>_<kişi>.wav`. Bir `noisy` kaydı (fillers-heavy metni, gürültülü ortamda) da ekleyin. **Okunacak metinler ve kayıt adımları Ek B'de.** Dosyaları repoya ekleyin, toplam boyut 10 MB'ı geçmesin.

### 18.5 Sağlayıcı karşılaştırma (bench) — hackathondan önce çalıştırılacak

| Script | Ölçüm | Karşılaştırılanlar | Karar |
|---|---|---|---|
| `bench-fillers` | Doğru transkriptteki dolgu kelimelerinin yüzde kaçı STT çıktısında korunmuş (prompt'lu / prompt'suz) | freya-stt · whisper-1 · gpt-4o-transcribe · Freya WS | Dolgu metriği hangi kaynaktan hesaplanacak |
| `bench-postcall-stt` | WER (kelime hata oranı), kelime zaman damgası var mı, süre | freya-stt · whisper-1 | `POSTCALL_STT_PROVIDER` |
| `bench-live-stt` | Konuşma bitişinden **nihai** transkripte kadar geçen süre (p50/p90), WER | Freya WS · OpenAI Realtime | `LIVE_STT_PROVIDER` |
| `bench-tts` | İlk ses süresi (TTFB, p50/p90), toplam süre, 3 duygusal cümlenin dinleme notu (1–5, 3 kişi), etiketli/etiketsiz karşılaştırma | Freya `tts-1` ve `tts-1-hd` × 6 ses · ElevenLabs v3 · OpenAI TTS | `TTS_PROVIDER`, `FREYA_TTS_MODEL`, karakter sesleri |
| `bench-roundtrip` | Kullanıcı susması → karakterin ilk sesi (uçtan uca) | Seçilen kombinasyon | Gecikme bütçesi tutuyor mu (< 2,5 sn)? |
| `bench-cost` | 5 dakikalık örnek oturumun toplam maliyeti (STT + LLM + TTS + değerlendirme), sağlayıcıların fiyat sayfalarına göre | Seçilen kombinasyon | Sunumdaki "oturum başına maliyet" |

Her script sonucu `docs/bench-results.md` dosyasına tablo olarak yazar. Her ölçüm **en az 10 tekrar** yapılır ve p50 ile p90 değerleri raporlanır.

### 18.6 Kapsama hedefi ve rapor

- `lib/metrics`, `lib/evidence`, `lib/audio/pcm16`, `lib/audio/vad`: **satır kapsaması ≥ %90**.
- Bütün proje: ≥ %60 (arayüz bileşenleri hariç tutulabilir).
- Ajan her milestone sonunda şu formatta rapor verir:
  ```
  M2 TEST RAPORU · unit 48/48 · contract 9/9 · int 14/14 · e2e 2/2 · eval karakter 5/5, değerlendirici 3/3
  kapsama: metrics %94 · genel %67 · bilinen sorunlar: …
  ```

---

## Ek A. Hackathon öncesi kontrol listesi

> **Durum (24 Kasım Salı akşamı):** Hackathon kuralları yarışma günü açıklanacak. Bu yüzden önceden **kod yazılmıyor**; yalnızca içerik, testler ve kararlar hazırlanıyor. Freya API anahtarı 25 Kasım Çarşamba alınacak. Hackathon 28–29 Kasım.

### Çarşamba, 25 Kasım: Hesaplar ve kayıtlar

- [ ] **1.** Freya API anahtarını al.
- [ ] **2.** Freya panelinden şunları kontrol et ve `docs/freya-notlar.md` dosyasına yaz. Doküman zaten okundu; ses listesi, etiketler ve WS şeması belli (proje.md bölüm 3.1).
    - model API'lerine (TTS + STT, **Closed Beta**) erişim gerçekten açık mı?
    - kredi bakiyesi, fiyatlar ve hız limitleri (429)
    - TTS `model` değeri olarak `tts-1` mi `freya-tts` mi çalışıyor? (tek bir curl testiyle dene)
    - 6 sesi (leyla, zeynep, alev, ali, alper, mustafa) dinle: Elif ve Murat için aday seç
    - WS'ye bir kez bağlanıp gelen mesajları kaydet (`freya-ws-frames.json`)
- [ ] **3.** OpenAI hesabına kredi yükle ve **aylık harcama limiti** koy.
- [ ] **4.** Yedekler için ElevenLabs ve Gemini API anahtarlarını al.
- [ ] **5.** **Test ses setini kaydet** (Ek B'deki rehber): 3 kişi × 9 dosya, her birinin yanına doğru transkripti içeren `.txt`.

### Perşembe, 26 Kasım: Testler ve kararlar

- [ ] **6.** `bench-fillers`: hangi STT "ııı, şey, yani" kelimelerini koruyor? (freya-stt · whisper-1 prompt'lu/prompt'suz · gpt-4o-transcribe · Freya WS)
- [ ] **7.** `bench-postcall-stt`: freya-stt ve whisper-1'i Türkçe hata oranıyla (WER) karşılaştır. Zaman damgası için whisper-1 kesin (freya-stt vermiyor).
- [ ] **8.** `bench-live-stt`: Freya WS ve OpenAI Realtime'da konuşma bitişinden nihai transkripte geçen süreyi ölç.
- [ ] **9.** `bench-tts`: Freya (`tts-1` ve `tts-1-hd`, `[deep breath]`/`[pause]` etiketli ve etiketsiz), ElevenLabs v3 ve OpenAI TTS'i ilk ses süresi (TTFB) ve 3 kişilik dinleme notuyla (1–5) karşılaştır. Aynı 3 duygusal cümleyi kullan; Elif ve Murat seslerini burada seç.
- [ ] **10.** `bench-cost`: 5 dakikalık bir oturumun toplam maliyetini hesapla (jüri soracak).
- [ ] **11.** Her ölçümü **en az 10 kez** yap, p50 ve p90 değerlerini `docs/bench-results.md` dosyasına yaz.
- [ ] **12.** proje.md'nin 17. bölümündeki açık kararları kapat ve `.env.example` dosyasını güncelle.

> Kurallar önceden kod yazmayı yasaklarsa bench script'leri sayılmaz, çünkü bunlar ürünün parçası değil, ölçüm araçları. Yine de kurallar açıklanınca repoya almadan önce kontrol edin.

### Perşembe–Cuma: İçerik

- [ ] **13.** İki Zor Konuşma senaryosunun metnini son haline getir: vaka özeti, karakter, gizli bilgiler, tetikleyiciler (proje.md bölüm 11).
- [ ] **14.** Senaryoları bir hemşirelik hocasına kontrol ettir. Mümkünse kısa bir görüş/alıntı ya da pilot niyet beyanı al.
- [ ] **15.** SPIKES adımlarının her biri için 3'er Türkçe örnek cümle yaz.
- [ ] **16.** Dolgu ve jargon sözlüklerini genişlet (`fillers.tr.json`, `jargon.tr.json`).
- [ ] **17.** Değerlendirici testleri için 3 altın transkript yaz: `good` (6/6 SPIKES), `bad` (P ve I yok, jargon, acele), `partial`.
- [ ] **18.** 7 duygu klibini indir ve isimlendir: `sigh_soft`, `sigh_heavy`, `sob`, `cry_short`, `angry_exhale`, `hmm`, `gasp`. Lisanslarını `LICENSES.md` dosyasına yaz.
- [ ] **19.** Karakter görsellerini hazırla: 7 duygu × 2 karakter (Elif, Murat). İnsan yüzü yerine sade bir illüstrasyon ya da soyut bir avatar da olabilir.

### Cuma, 27 Kasım: Sunum ve hazırlık

- [ ] **20.** Sunum dosyasını güncelle: mimari slaytına Freya'yı ekle; bench sonuçlarını, oturum başına maliyeti ve varsa hocanın görüşünü koy.
- [ ] **21.** 3–4 dakikalık demo metnini yaz; kimin ne söyleyeceğini ve jüriden gönüllüyü nasıl seçeceğinizi belirleyin.
- [ ] **22.** Jüri sorularına cevap hazırla: maliyet, KVKK/gizlilik, değerlendirmenin doğruluğu, rakipler (İngilizce koçlar, standart hasta simülasyonu), iş modeli, neden Türkçe.
- [ ] **23.** Ekip görev dağılımını netleştirin: **A** ses hattı, **B** zekâ (prompt'lar, metrikler, testler), **C** ürün yüzü (ekranlar, karne, sunum). Uyku vardiyalarını planlayın.
- [ ] **24.** Bilgisayarlara Node.js (LTS), Git, VS Code, Chrome ve ffmpeg kurulu olsun. Kodlama ajanı hazır, proje.md ve `images/` klasörü elinizin altında olsun.

### Cuma akşamı: Çanta

- [ ] **25.** Yaka mikrofonu veya kulaklık mikrofonu, artı bir yedek.
- [ ] **26.** Harici hoparlör (karakterin sesi jüriye duyulmalı).
- [ ] **27.** Mobil hotspot ve yeterli internet kotası.
- [ ] **28.** Şarj aletleri, uzatma kablosu, USB-C hub, HDMI adaptörü.
- [ ] **29.** Bütün API anahtarları bir şifre yöneticisinde. `.env` dosyası repoya **girmez**.
- [ ] **30.** Test ses seti, klipler, görseller, altın transkriptler ve bench sonuçları bir USB bellekte ve bulutta yedekli.

### Yarışma günü, 0. saat

- [ ] **31.** Kuralları ve jüri kriterlerini oku. Demo akışını ve sunumu gerekirse bu kriterlere göre ayarla.
- [ ] **32.** Kodlama ajanına proje.md ve `images/` klasörünü ver, `docs/bench-results.md` dosyasını da ekle. İlk iş: M0 (kurulum + test altyapısı).

---

## Ek B. Test ses seti kayıt rehberi

### Gerekenler

- **Kayıt aracı:** Audacity (ücretsiz, audacityteam.org) ya da telefonun ses kayıt uygulaması.
- **Mikrofon:** Mümkünse hackathonda kullanacağınız mikrofon.
- **Ortam:** Sessiz bir oda. Bir dosya (`noisy`) bilerek gürültülü bir ortamda kaydedilecek.

### Adımlar

1. Metni önce bir kez sesli oku, sonra kayda başla.
2. **Doğal konuş:** metindeki "ııı", "şey" gibi dolgu kelimelerini gerçekten söyle.
3. **Audacity'de:** sol alttaki Proje hızı 16000 olsun → Dosya > Dışa Aktar > WAV, Kanal: **Mono**.
   **Telefonla kaydettiysen:** `ffmpeg -i kayit.m4a -ac 1 -ar 16000 fillers-heavy_fatih.wav`
4. Her kaydın yanına **aynı isimde bir `.txt`** dosyası koy. İçine **gerçekten söylediğin** metni yaz, dolgu kelimeleri dahil. Okuduğun metinden saptıysan (fazladan bir "yani" gibi) onu da yaz.
5. Dolgu kelimelerini hep aynı yazımla yaz: `ııı`, `şey`, `yani`, `hani`, `eee`.
6. 3 kişi aynı metinleri okusun. İsimlendirme: `<dosya>_<kişi>.wav`, örneğin `fillers-heavy_fatih.wav`.
7. Klasör: `tests/fixtures/audio/`. Toplam boyut 10 MB'ı geçmesin.

### Okunacak metinler

**1. `clean-short`** (≈10 sn, sakin, dolgusuz)
> Merhaba, ben servis hemşiresiyim. Babanızın durumu hakkında sizinle konuşmak istiyorum. Uygunsanız şuraya oturalım.

**2. `fillers-heavy`** (≈20 sn, dolgu yoğun)
> Iıı, şey, babanızın durumu hakkında, yani, biraz konuşmamız gerekiyor. Hani dün akşam, ııı, nefes almakta zorlanmaya başladı. Aslında biz de, şey, beklemiyorduk yani. Eee, şimdi doktorumuz, ııı, sizinle görüşecek.

**3. `long-pauses`** (üç yerde 3 saniye sus, içinden say)
> Size söylemem gereken bir şey var. *(3 sn)* Babanızın durumu bu gece kötüleşti. *(3 sn)* Şu an yoğun bakımda, bir makine nefes almasına yardım ediyor. *(3 sn)* Önümüzdeki iki gün çok önemli.

**4. `jargon`** (tıbbi terimler)
> Hastamızı gece entübe ettik, şu an ventilatöre bağlı. Sepsis tablosu var, prognoz şimdilik belirsiz. Sedasyon altında, hemodinamisi stabil değil.

**5. `fast`** (≈10 sn, olabildiğince hızlı)
> Babanız iki gün önce zatürreyle yattı, bu gece durumu kötüleşti, yoğun bakıma aldık, makineye bağladık, doktor ameliyatta, çıkınca sizinle görüşecek, sorunuz varsa bana sorabilirsiniz.

**6. `monotone`** (tek düze, robot gibi) ve **7. `lively`** (vurgulu, duygulu): aynı metni iki farklı tonla oku.
> Bitirme projemizde veri setimiz yetersizdi. Ben ekipte veri toplamaktan sorumluydum. Üç hastaneyle görüştüm ve iki ayda veriyi üç katına çıkardık. Sonunda modelimizin doğruluğu yüzde on iki arttı.

**8. `zk-demo`** (≈60 sn, demo senaryosunun kullanıcı tarafı)
Bir arkadaşın Elif'i (hasta yakını) oynasın, sen hemşire olarak cevap ver. **Yalnızca kendi sesini** kaydet.
> Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı? *(bekle)* Babanızın durumu hakkında size ne anlatıldı? *(bekle)* Iıı, size üzücü bir haber vermem gerekiyor. Babanız bu gece kendi başına yeterince nefes alamadı, şu an bir makine nefes almasına yardım ediyor. *(4–5 sn sus: Elif ağlıyor)* Bunu duymak çok zor, biliyorum. Buradayım. *(bekle)* Doktorumuz saat beşte sizinle görüşecek. Aklınıza takılan bir şey var mı?

**9. `noisy`**: 2. metni (`fillers-heavy`) koridor ya da kafeterya gibi gürültülü bir ortamda tekrar oku.

**Süre:** kişi başına ≈15 dakika (3 kişi × 9 dosya).
