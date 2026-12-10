---
title: "PiperBot: serverless वॉइस सिंथेसिस से Discord bot को आवाज़ देना"
description: "एक मशीन पर स्थायी ONNX cache से लेकर WebAssembly में Piper API और Cloudflare Workers पर Discord endpoint तक।"
date: 2026-12-09
tags:
  - discord
  - tts
  - serverless
  - wasm
  - cloudflare
  - vercel
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "Mg44HaAT0PQKx+m3+skXA1phJmLWj9YlgqfYauSGXg9hJcAHuFQDpjkeeWMu1oysJcCWasLZMSN72Cu3qqfGmA=="
---

Discord bot से टेक्स्ट को ऑडियो फ़ाइल में बदलवाना देखने में बहुत सामान्य लगता है। लेकिन `/infer run` जैसे कमांड के पीछे कई छिपे काम होते हैं: आवाज़ें ढूँढ़ना, मॉडल डाउनलोड करना, टेक्स्ट का phonemization करना, ONNX चलाना, WAV बनाना और फिर फ़ाइल Discord को भेजना, वह भी बिना किसी मशीन को लगातार व्यस्त रखे।

मैंने [PiperBot](https://github.com/fox3000foxy/piperbot) के साथ इसी रास्ते को तलाशा। परियोजना की शुरुआत TypeScript bot के रूप में हुई, जो मेमोरी में रखे ONNX session के साथ नेटिव Piper इंजन इस्तेमाल करता था। बाद में इसमें HTTP API जुड़ी, फिर serverless रूप आया जिसमें इंजन और Discord bot दो अलग-अलग एनवायरनमेंट में वितरित हैं।

समयरेखा काफ़ी कुछ बताती है। 15 अक्टूबर को ही मैं हर synthesis पर पूरा इंजन दोबारा शुरू करने से बचने की कोशिश कर रहा था। अगले दिन HTTP API आई। 14 नवंबर को मैंने बिल्कुल अलग रास्ता आज़माया: WebAssembly में eSpeak phonemization, Vercel पर ONNX WASM inference और Cloudflare Worker में सत्यापित Discord interactions।

![PiperBot मार्ग: कतार वाला native Piper inference या Worker और WASM API से Discord interaction।](assets/editorial/piperbot-architecture.svg)

*दोनों मार्गों में runtime, deployment और cache के अलग समझौते हैं।*

## पहला चरण: हर वाक्य के लिए Piper दोबारा शुरू न करना

Bot का पहला संस्करण `discord.js` के साथ चलने वाली एक स्थायी TypeScript प्रक्रिया है। यह `/infer run`, `/models`, `/dataset list` और `/help` जैसे कमांड देता है। उपयोगकर्ता मॉडल चुनता है, टेक्स्ट दर्ज करता है और synthesis के कई पैरामीटर बदल सकता है: `length_scale`, `noise_scale`, `noise_w`, कई आवाज़ों वाले मॉडल के लिए speaker, वाक्यों के बीच का मौन या वॉल्यूम।

मुख्य बात इंजन की जीवन-अवधि थी। Piper बुलाने का एक आसान तरीका है कि हर टेक्स्ट के लिए नई प्रक्रिया शुरू की जाए। यह काम करता है, लेकिन महँगे चरण बार-बार दोहराता है: स्टार्टअप, मॉडल लोड करना और runtime को शुरू करना। इसके उलट, नेटिव `pipertts` एकीकरण ONNX session खुला रखता है। परियोजना लॉग में warm inference लगभग 260 ms दर्ज हुआ, जबकि तुलना के लिए इस्तेमाल CLI-आधारित तरीके में करीब 2,5 सेकंड लगे। यह नतीजा इसी संदर्भ और कॉन्फ़िगरेशन का है, Piper का सामान्य benchmark नहीं।

मॉडल आवाज़ों की सूची से खोजे जाते हैं और ज़रूरत पड़ने पर Hugging Face से डाउनलोड होते हैं। फ़ाइलें RAM में रखी जाती हैं, और यह जगह उपलब्ध हो तो `/dev/shm` में। Cache पाँच मिनट की निष्क्रियता तक इस्तेमाल की गई आवाज़ रखता है, फिर eviction से संबंधित फ़ाइलें हटा देता है। इससे हर मॉडल को अनिश्चित समय तक मेमोरी में रखे बिना बार-बार के अनुरोध तेज़ होते हैं।

```text
Commande Discord
      |
      v
Queue FIFO --> voix résolue --> modèle en cache RAM
                                |
                                v
                         session ONNX
                                |
                                v
                              WAV
```

मैंने FIFO queue चुनी, जो एक समय में केवल एक synthesis करती है। यह जानबूझकर लगाई गई सीमा है, parallelization की तकनीक नहीं। इससे लोड अधिक अनुमानित रहता है और एक ही प्रक्रिया में कई भारी inferences के बीच प्रतिस्पर्धा नहीं होती। इसके बदले अनुरोध अपनी बारी का इंतज़ार करते हैं। Bot में queue के लिए 60 सेकंड की प्रतीक्षा-सीमा है: अगर अनुरोध शुरू होने से पहले इस अवधि को पार कर जाए, तो उसे अनिश्चित समय तक अटके रहने के बजाय रद्द कर दिया जाता है।

## Discord और इंजन को अलग करने के लिए छोटी API

16 अक्टूबर को रिपॉज़िटरी में लोकल HTTP API जुड़ी। यह `/health`, `/models`, `/speakers` और `/synthesize` उपलब्ध कराती है। इससे दो ज़िम्मेदारियाँ अलग होती हैं: Discord इंटरफ़ेस interactions संभालकर नतीजे दिखाता है; inference सेवा ऑडियो तैयार करती है।

यह अलगाव serverless की बात आने से पहले भी उपयोगी है। API को bot से स्वतंत्र रूप से जाँचा जा सकता है। यह Discord के अलावा दूसरे क्लाइंट को भी जवाब दे सकती है। Synthesis के लिए handler मॉडल खोजता है, टेक्स्ट की जाँच करता है और विकल्प लोड की गई आवाज़ को देता है। जवाब सीधे WAV होता है, जबकि एक header inference का समय बताता है।

Queue अब भी क्रमिक है। यह ऐसा implementation detail नहीं जिसे मैं छिपाना चाहूँ: अगर सेवा अपनी क्षमता से अधिक काम पाएगी, तो latency बढ़ेगी। Queue के पास saturation strategy और परिचालन बजट होना चाहिए, सिर्फ़ अनुरोध जमा करते रहना नहीं।

इस चरण में bot और API एक ऐसी प्रक्रिया में रहते हैं, जिसे शुरू करके चलाए रखना पड़ता है। निजी परियोजना के लिए यह उचित हो सकता है। लेकिन मैं यह भी देखना चाहता था कि क्या प्रोसेसिंग को माँग पर चलने वाले फ़ंक्शनों में भेजा जा सकता है।

## Vercel का रास्ता: Piper चलाने के बजाय उसके पुर्ज़े कंपाइल करना

[piper-vercel](https://github.com/fox3000foxy/piper-vercel) रिपॉज़िटरी एक अलग आर्किटेक्चर तलाशती है। नेटिव मॉड्यूल लोड करने के बजाय Vercel फ़ंक्शन WebAssembly में कंपाइल किया गया eSpeak phonemizer इस्तेमाल करता है, फिर Piper मॉडल चलाने के लिए WASM backend के साथ `onnxruntime-web` का उपयोग करता है।

प्रक्रिया कुछ ऐसी बनती है:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

«WASM उपलब्ध है» और «पैकेज serverless फ़ंक्शन में वैसे ही काम करता है» के बीच का अंतर समझने में मेहनत लगी। Phonemization पैकेज में एक नेटिव `.node` bridge भी है, जो लक्षित runtime के अनुकूल नहीं है। इसलिए कोड उस bridge को लोड किए बिना WASM इंटरफ़ेस इस्तेमाल करता है, eSpeak डेटा स्पष्ट रूप से शुरू करता है और उसकी डायरेक्टरी संरचना `/tmp` में कॉपी करता है, जो इस एनवायरनमेंट में लिखने योग्य है।

इतिहास में क्रमिक चरण दिखते हैं: WASM में पहला Piper inference, फिर केवल WASM phonemizer पर जाना, पूरा eSpeak डेटा जोड़ना और फिर कई आवाज़ों तथा मॉडलों का समर्थन। WASM फ़ाइलें और phonemization डेटा फ़ंक्शन bundle में शामिल हैं। मॉडल आवाज़ों की सूची से खोजे जाते हैं और ज़रूरत पर Hugging Face से डाउनलोड होते हैं।

कोड मेमोरी में ONNX sessions रखता है और अधिकतम दो आवाज़ों तक सीमित LRU cache इस्तेमाल करता है। मेमोरी असीमित नहीं है, और cold function को synthesis से पहले मॉडल डाउनलोड और initialize करना पड़ सकता है। बदलती जीवन-अवधि वाले एनवायरनमेंट में मेमोरी cache एक अवसरवादी optimization है: इससे गर्म अनुरोध तेज़ होते हैं, लेकिन यह मानकर नहीं चलना चाहिए कि हर invocation के बाद cache बचा रहेगा।

PCM को WAV में बदलने का काम भी API करती है। इसमें RIFF header, mono 16-bit format और मॉडल कॉन्फ़िगरेशन से मिली sample rate होती है। इस कार्यान्वयन में ऑडियो प्रतिक्रिया क्रमशः तैयार नहीं होती: inference पहले पूरा नतीजा बनाता है और फिर handler पूरी फ़ाइल लौटाता है।

## Discord interactions पाने के लिए Worker

तीसरा हिस्सा [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker) है, जो Hono के साथ Cloudflare Worker है। लगातार Gateway connection रखने के बजाय यह Discord के Interactions Endpoint URL का उपयोग करता है। Discord HTTP घटनाएँ Worker को भेजता है।

मुख्य बात Ed25519 सत्यापन है। Worker raw body और signature headers पढ़ता है, फिर interaction को parse और process करने से पहले Discord की public key से signature जाँचता है। इससे अपेक्षित signed mechanism से न आई requests अस्वीकार की जा सकती हैं। लेकिन इससे application token या inference API की पहुँच जैसे अन्य configuration secrets की सुरक्षा की ज़रूरत खत्म नहीं होती।

किसी कमांड के लिए Worker पहले एक deferred acknowledgement देकर जल्दी जवाब देता है, फिर `waitUntil` के साथ बाकी काम शुरू करता है। यह API से मॉडल की परिभाषा लेता है, टेक्स्ट और पैरामीटर synthesis endpoint को भेजता है, WAV bytes प्राप्त करता है और webhook के ज़रिए Discord के जवाब को अपडेट करता है। इस आर्किटेक्चर में Worker खुद मॉडल नहीं चलाता: वह Vercel पर होस्ट की गई synthesis API का समन्वय करता है।

```text
Discord
  | POST signé
  v
Cloudflare Worker
  | vérification Ed25519
  | accusé de réception rapide
  +-----------------------> API Vercel
                              | WASM phonemizer
                              | ONNX Runtime Web
                              v
                         audio WAV
  <--------------------- Worker modifie le message
```

`/models` और `/dataset` के जवाबों को बटनों से पेजिनेट किया जा सकता है। Pagination की स्थिति किसी स्थायी ऐप्लिकेशन session में रखने के बजाय बटन के `custom_id` में encode की जाती है। हालांकि इतिहास पूरी तरह अनुपस्थित नहीं है: नतीजे में अदृश्य वर्णों के साथ encode किया गया एक trace रहता है, जिसे «Stats» बटन decode करके मॉडल, speaker, कुछ पैरामीटर और कुल अवधि जैसी जानकारी दिखा सकता है।

यह एक दिलचस्प विचार है, लेकिन इसे सटीकता से बताना चाहिए। यह न तो स्थायी database है, न गोपनीयता की तकनीक। जानकारी interaction के content में होती है और Discord message से जुड़ी रहती है। यह तरीका Worker की ओर से इस presentation state के लिए session table रखने से बचाता है।

## एक और serverless प्रयोग से जुड़ाव

यह आर्किटेक्चर मुझे [Konosuba RPG](/blog/konosuba-rpg) की याद दिलाता है, जिसका ज़िक्र मैंने दूसरे लेख में किया है। दोनों मामलों में Discord किसी endpoint पर signed HTTP interactions भेज सकता है और ऐप्लिकेशन लगातार Gateway connection बनाए रखने वाली प्रक्रिया पर निर्भर नहीं रहता। ये दोनों परियोजनाएँ दिखाती हैं कि हर क्लिक के लिए स्थायी ऐप्लिकेशन state के बिना interactions कैसे बनाई जा सकती हैं।

तुलना वहीं खत्म होती है जहाँ ज़रूरतें अलग हैं। Konosuba RPG combat state फिर से निकालकर एक image बनाता है; PiperBot किसी दूसरी सेवा से audio inference माँगता है और एक फ़ाइल लौटाता है। मैं यह दावा नहीं करता कि Konosuba RPG PiperBot या इस TTS pipeline का उपयोग करता है। यह HTTP interactions के आर्किटेक्चर की समानता है, दोनों परियोजनाओं के बीच तकनीकी निर्भरता नहीं।

## Serverless के समझौते

Serverless इंफ़्रास्ट्रक्चर का रूप बदलता है, भौतिक सीमाएँ नहीं। Cold function को अपना एनवायरनमेंट लोड करना, संभवतः मॉडल प्राप्त करना और WASM इंजन initialize करना पड़ता है। Warm function मेमोरी cache दोबारा इस्तेमाल कर सकता है, लेकिन यह सुनिश्चित storage नहीं है। भारी मॉडल डाउनलोड समय, ज़रूरी मेमोरी और artifacts का आकार भी बढ़ा सकता है।

Concurrency के बारे में भी सोचना पड़ता है। पहला नेटिव संस्करण FIFO queue में synthesis को स्पष्ट रूप से क्रमिक करता था। Serverless API में voice cache और inference फ़ंक्शन ऐसे एनवायरनमेंट में रहते हैं जिसे दोबारा इस्तेमाल किया जा सकता है, लेकिन इसे सभी instances में वैश्विक क्रमिकता या साझा मेमोरी का वादा नहीं समझना चाहिए। प्लेटफ़ॉर्म कई स्वतंत्र instances बना सकते हैं, और हर ऑफ़र के quotas तथा सीमाएँ लागू होती हैं।

इसलिए मैं इस संयोजन को मुफ़्त और असीमित इंफ़्रास्ट्रक्चर के रूप में नहीं दिखाना चाहता। मुफ़्त ऑफ़र प्रयोग को अधिक सुलभ बनाते हैं, लेकिन उनके बजट, शर्तें और सीमाएँ होती हैं, जो बदल भी सकती हैं। मॉडल डाउनलोड करने में नेटवर्क लगता है, execution में कंप्यूटिंग संसाधन और Discord के अपने जवाब तथा attachment आकार के नियम हैं।

डेटा सुरक्षा के सवाल भी हैं। Serverless प्रक्रिया में synthesize किया जाने वाला टेक्स्ट Vercel API से होकर इंजन तक जाता है। डिप्लॉयमेंट, लॉग और प्रदाताओं की शर्तों को समझे बिना संवेदनशील डेटा वहाँ नहीं भेजना चाहिए। केवल फ़ंक्शन का अल्पकालिक होना यह गारंटी नहीं देता कि सामग्री कभी log नहीं हुई।

## इस परियोजना में मुझे क्या पसंद है

PiperBot एक सुलभ विचार के इर्द-गिर्द कई अलग-अलग फैसलों को जोड़ता है: समुदाय की आवाज़ें देखना और उन्हें सीधे Discord में आज़माना। स्थायी नेटिव प्रक्रिया दिखाती है कि मॉडल लोड रखकर क्या फ़ायदा है। HTTP API दिखाती है कि इंटरफ़ेस और इंजन को कैसे अलग किया जाए। Vercel प्रोटोटाइप दिखाता है कि नेटिव bridge को WebAssembly components से बदला जा सकता है, हालांकि इसके लिए एक अलग integration path अपनाना पड़ता है। Worker दिखाता है कि bot स्थायी connection रखे बिना interactions संभाल सकता है।

ये एक-दूसरे की जगह लेने वाले तीन संस्करण नहीं हैं। नेटिव संस्करण स्थायी runtime dependency वाला TypeScript bot है। लोकल API एक integration point जोड़ती है। Vercel/Cloudflare संस्करण काम को कई सेवाओं में बाँटता है। हर विकल्प अलग समझौते लाता है: मेमोरी, cold start, मॉडल डाउनलोड, रखरखाव और डेटा की दृश्यता।

मैं «serverless» का नारा बेचने के बजाय ये समझौते दिखाना पसंद करता हूँ। स्थायी ऐप्लिकेशन सर्वर के बिना आर्किटेक्चर सुविधाजनक हो सकता है, लेकिन फ़ंक्शनों को अब भी कंप्यूटिंग चाहिए, मॉडल कहीं से आने चाहिए और किसी को पूरे सिस्टम का रखरखाव करना होगा।

परियोजना के अलग-अलग हिस्सों को देखने के लिए ये रिपॉज़िटरी हैं: [PiperBot](https://github.com/fox3000foxy/piperbot), [Vercel synthesis API](https://github.com/fox3000foxy/piper-vercel) और [Cloudflare Discord endpoint](https://github.com/fox3000foxy/piper-interactions-worker)। 15 और 16 अक्टूबर, फिर 14 नवंबर के इतिहास से साफ़ दिखता है कि आर्किटेक्चर एक ही बार में नहीं बना। प्रयोग का यही सफ़र मुझे खास तौर पर दिलचस्प लगता है।
