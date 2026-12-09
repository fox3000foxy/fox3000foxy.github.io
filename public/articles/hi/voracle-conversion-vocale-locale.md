---
title: "Voracle: लोकल वॉइस कन्वर्ज़न, प्रयोगशाला से Android और Chromium तक"
description: "Flamingo के ऑडियो शोध को MeanVC2, Vocos, Android और Chromium के साथ लोकल वॉइस कन्वर्ज़न तक कैसे आगे बढ़ाया।"
date: 2026-12-09
tags:
  - audio
  - android
  - chromium
  - wasm
  - cpp
  - open-source
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "jM1IcjQf/IpEmjpIbmLTua/R3ToRvt1zXNdHjvDqVz/wwQ6EbZ1sGlY7p+TY1VpbCVdy1bOzPWxlYBo1rLXfLg=="
---

बाहर से देखने पर वॉइस फ़िल्टर आसान लग सकता है: आवाज़ चुनें, बोलें और ध्वनि बदल जाए। लेकिन WAV बनाने वाले मॉडल से लेकर सहज live conversion तक कई चीज़ें एक साथ सही बैठनी चाहिए: sample rate, processing windows, मॉडल की recurrent states, buffers, audio devices और प्लेटफ़ॉर्म की सीमाएँ।

[Voracle](https://github.com/fox3000foxy/Voracle) Android और Chromium पर लोकल वॉइस कन्वर्ज़न तलाशने की मेरी परियोजना है। यह उस शोध कार्य पर आधारित है जिसका ज़िक्र मैंने [Flamingo पर अपने लेख](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) में किया था, लेकिन दोनों परियोजनाओं को अलग समझना ज़रूरी है। Flamingo का मकसद Discord से जुड़े वॉइस फ़िल्टर खोजकर उन्हें एकीकृत करना था। Voracle लोकल कन्वर्ज़न ऐप्लिकेशन है, जिसमें सार्वजनिक रिपॉज़िटरी के वर्णित संस्करण में MeanVC2 इंजन और Vocos vocoder है।

यह अंतर महत्वपूर्ण है। किसी परियोजना से विचार, परीक्षण विधियाँ या अनुभव लेना यह नहीं दर्शाता कि मॉडल, आवाज़ें और pipelines एक जैसे हैं। मैं Voracle को उसी आधार पर पेश करना चाहता हूँ जो यह करता है और जो अब भी प्रयोगात्मक है, बिना ऐसी fidelity का दावा किए जिसका यह वादा नहीं करता।

## लक्ष्य: प्रोसेसिंग डिवाइस पर ही रखना

![Voracle स्थानीय ऑडियो पाइपलाइन: माइक्रोफ़ोन ब्लॉक preprocessing, MeanVC2, Vocos और output buffer से गुजरते हैं।](assets/editorial/voracle-architecture.svg)

*Android और Chromium सामान्य चरण साझा करते हैं, लेकिन उनके ऑडियो पथ अलग हैं।*


Voracle का मुख्य वादा है कि audio inference लोकल रूप से होता है। माइक्रोफ़ोन डिवाइस में इंस्टॉल इंजन तक आवाज़ पहुँचाता है; बदले हुए samples monitoring या प्लेटफ़ॉर्म के तय audio input point पर वापस जाते हैं।

इससे conversion के लिए आवाज़ के हर हिस्से को किसी दूरस्थ सर्वर पर भेजने की ज़रूरत नहीं पड़ती। Latency, Android पर offline प्रयोग और ऑडियो ट्रांसफ़र कम रखने के लिहाज़ से यह दिलचस्प है। इसका अर्थ यह नहीं कि कोई डाउनलोड नहीं होता: Chromium extension में मॉडल पहले उपयोग पर डाउनलोड होते हैं और ब्राउज़र के सत्यापित cache में रखे जाते हैं।

सामान्य रूप में इसकी मानसिक रूपरेखा कुछ ऐसी है:

```text
Microphone
   |
   v
capture audio et blocs continus
   |
   v
prétraitement et extraction de caractéristiques
   |
   v
conversion MeanVC2 avec profil de voix
   |
   v
vocodeur Vocos et reconstruction
   |
   v
buffer de sortie -> monitoring ou périphérique virtuel compatible
```

क्लाइंट के अनुसार processing chain बदल सकती है। नेटिव Android इंजन, Chromium extension और प्रयोगात्मक Web studio में ज़रूरी नहीं कि वही filters, resamplers या buffering strategies हों। समान आर्किटेक्चर का मतलब यह नहीं कि व्यवहार हर bit में एक जैसा होगा।

## Flamingo के साथ शुरू हुआ काम

[Flamingo पर लेख](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) में मैं ऑडियो फ़िल्टर समझने, outputs की तुलना करने और शोध के प्रयोग को उपयोगी integration में बदलने की कठिनाइयों का वर्णन करता हूँ। सबसे अहम सीख यह थी कि अच्छा सुनाई देने वाला नतीजा इस बात का प्रमाण नहीं है कि सिस्टम real time में काम करता है या किसी reference को हूबहू दोहराता है।

WAV सुनने में ठीक लग सकता है, लेकिन blocks के बीच देरी छिपी रह सकती है। Benchmark का औसत समय अच्छा हो सकता है, पर playback में रुकावटें आ सकती हैं। कानों को समानता दिलचस्प लग सकती है, लेकिन इससे यह साबित नहीं होता कि मूल implementation फिर से बनाया गया है।

Voracle उसी कार्यप्रणाली वाली सावधानी अपनाता है, लेकिन Discord के मूल neural pipeline को वापस बनाने का प्रयास जारी नहीं रखता। Voice profiles और MeanVC2/Vocos मॉडल एक अलग backend हैं। परियोजना का उद्देश्य अपने प्लेटफ़ॉर्म की सीमाओं के भीतर उपयोगी वॉइस कन्वर्ज़न देना है, न कि यह कहना कि हर आवाज़ किसी पुराने फ़िल्टर से बिल्कुल मेल खाती है।

## Android और Chromium क्यों?

मुझे ऐसी परियोजनाएँ खास पसंद हैं जो हर किसी को जटिल Python server इंस्टॉल करने के लिए मजबूर किए बिना ऑडियो का प्रयोग सुलभ बनाती हैं। Android और Chromium इसके लिए दो बिल्कुल अलग एनवायरनमेंट देते हैं।

Android पर C++ इंजन ऐप्लिकेशन में एकीकृत है। README में 48 kHz पर mono capture, 20 ms के blocks, CPU पर inference और activity की स्थिति बदलने पर audio stream बनाए रखने के लिए foreground service का वर्णन है। ऐप्लिकेशन नतीजे को लोकल रूप से monitor कर सकती है। इसमें processing और playback पर असर डालने वाली सेटिंग्स भी हैं, जैसे वॉल्यूम, conversion parameters और संस्करण के अनुसार noise reduction।

Chromium में extension ब्राउज़र के स्तर पर virtual microphone की तरह काम कर सकती है, उन साइटों पर जहाँ input audio को स्पष्ट रूप से चुना जा सकता है। यह पूरे सिस्टम का सामान्य audio device नहीं है। इसे किसी स्थिर जगह पर extract करना, extension लोड करने के लिए developer mode चालू करना, microphone access देना और फिर संबंधित साइट में Voracle चुनना पड़ता है। संगतता साइट और उसके audio inputs सूचीबद्ध करने के तरीके पर भी निर्भर करती है।

ये बातें मॉडल के diagram से कम रोमांचक लग सकती हैं, लेकिन यही तय करती हैं कि कोई वास्तव में परियोजना का उपयोग कर पाएगा या नहीं। «ब्राउज़र में काम करता है» का अर्थ «कंप्यूटर के हर ऐप्लिकेशन में काम करता है» नहीं है।

## Audio blocks और निरंतरता

Live sound लगातार आता है, लेकिन मॉडल अलग-अलग windows पर काम करते हैं। Window बनाने के लिए पर्याप्त samples जमा करने होते हैं, दो calls के बीच states बनाए रखनी होती हैं और ऐसा output तैयार करना होता है जो हर block पर फिर से शुरू होता हुआ न लगे।

Voracle के audio code में browser path samples capture और render करने के लिए AudioWorklet का उपयोग करता है। Conversion का काम worker को सौंपा जाता है, जबकि circular buffer input और output की रफ़्तार के अंतर को संभालता है। Worklet खास तौर पर underruns, खोए हुए samples और इंतज़ार में रखे audio की मात्रा पर नज़र रखता है।

Prebuffer एक समझौता है। यह बहुत छोटा हो, तो थोड़ा धीमा inference डेटा की कमी और सुनाई देने वाला खाली अंतर पैदा कर सकता है। बड़ा हो, तो playback अधिक स्थिर होता है लेकिन latency बढ़ती है। गति में बहुत हल्का बदलाव buffer को अपने लक्ष्य पर वापस लाने में मदद कर सकता है, लेकिन यह पर्याप्त तेज़ inference या block boundaries को सही ढंग से संभालने का विकल्प नहीं है।

इंजन कई calls तक चलने वाली जानकारी भी रखता है: मॉडल caches, हाल का audio context, window overlap और vocoder state। उन्हें बार-बार reset करने से continuity टूट सकती है। दूसरी ओर, उन्हें असंगत तरीके से बनाए रखने से दो sessions या configurations आपस में मिल सकती हैं। इसी वजह से आवाज़, मॉडल या parameters बदलने को pipeline transition की तरह संभालना चाहिए, न कि इंटरफ़ेस में सिर्फ़ label बदलने की तरह।

## RTF: उपयोगी है, लेकिन काफ़ी नहीं

Audio performance मापने के लिए मैं RTF यानी *Real-Time Factor* का उपयोग करता हूँ। इसका तरीका है processing time को संसाधित ऑडियो की अवधि से भाग देना। 0,5 RTF का अर्थ है कि एक सेकंड के ऑडियो को मापी गई परिस्थितियों में संसाधित करने में लगभग आधा सेकंड लगा। Real time के साथ चलने के लिए आम तौर पर RTF का 1 से कम होना ज़रूरी है, लेकिन इससे सहज सुनने की गारंटी नहीं मिलती।

पहला sample आने से पहले की latency, processing times का वितरण, prebuffer, runtime pauses और फ़ोन पर साथ चल रहे दूसरे कामों को भी ध्यान में रखना चाहिए। औसतन 0,8 RTF वाला इंजन भी ऐसे spikes दे सकता है जो block संसाधित करने के लिए उपलब्ध समय से लंबे हों। पूरी फ़ाइल पर अच्छा score यह भी नहीं बताता कि स्क्रीन बंद होने या सिस्टम द्वारा microphone access बाँटे जाने पर ऐप कैसा व्यवहार करती है।

नेटिव सर्वर audio blocks के processing time और RTF के माप दिखाता है, जिससे इन स्थितियों को देखना आसान होता है। ये आँकड़े मॉडल, steps की संख्या, डिवाइस और configuration पर निर्भर करते हैं। इसलिए मैं इन्हें «किसी भी फ़ोन पर real-time conversion» के सार्वभौमिक वादे की तरह पेश नहीं करता।

निरंतरता एक अनुभूति का गुण भी है। शब्दों की शुरुआत, मौन, pitch में बदलाव और blocks के बीच transitions सुनने चाहिए। Flamingo में बताए गए प्रयोगों के दौरान मैंने इसी तरह की बारीकियों को गंभीरता से लेना सीखा।

## WASM प्रयोग: एक रास्ता, बराबरी की गारंटी नहीं

रिपॉज़िटरी में WebAssembly studio से जुड़ा काम भी है। यह रास्ता दिलचस्प है, क्योंकि इससे सामान्य नेटिव इंस्टॉलेशन के बिना ब्राउज़र में ONNX graphs चलाए जा सकते हैं। Studio एक dedicated worker लोड करता है, मॉडल के चरण चलाता है और नतीजे को monitoring interface से जोड़ता है।

लेकिन रिपॉज़िटरी का दस्तावेज़ स्पष्ट कहता है कि यह विकल्प प्रयोगात्मक है। Input filters और output resampling नेटिव इंजन जैसे नहीं हैं, और उससे audio parity सत्यापित नहीं की गई है। WASM probe अलग-अलग synthetic inputs के साथ अनेक graphs चला सकता है और जाँच सकता है कि outputs finite हैं। इससे पुष्टि होती है कि इस परीक्षण में graphs उपयोग योग्य संख्याएँ बनाते हैं। यह अपने-आप पूरी conversion, acoustic fidelity या नेटिव C++ इंजन जैसे live microphone अनुभव को सत्यापित नहीं करता।

मैं यह अंतर बार-बार बताना पसंद करता हूँ: «मॉडल WASM में चलता है» एक चरण है; «पूरी pipeline नेटिव की तरह काम करती है» दूसरा। व्यापक निष्कर्ष निकालने से पहले streaming states, resampling, vocoder reconstruction, buffers और नियंत्रित audio fixtures को एक साथ जोड़ना होगा।

## Android पर virtual microphone की सीमा

Android की एक और अधिक स्पष्ट सीमा है: सिस्टम microphone access और ऐप्लिकेशनों के बीच उसके उपयोग को नियंत्रित करता है। ऐप ऑडियो capture करके लोकल रूप से चला सकती है, लेकिन किसी दूसरी ऐप में virtual microphone भेजना हर डिवाइस पर एक समान सामान्य सुविधा नहीं है।

रिपॉज़िटरी कुछ Samsung डिवाइस के लिए Shizuku और stream को arm करने तथा शुरू करने की स्पष्ट कार्रवाई के साथ एक प्रयोगात्मक virtual route बताती है। इस संदर्भ में भी Android capture sessions को इस तरह बाँट सकता है कि एक साथ capture संभव न हो। README चेतावनी देता है कि दिखने में संगत हर डिवाइस पर इस रास्ते की गारंटी नहीं है।

इस सुविधा को सार्वभौमिक system audio output के रूप में पेश नहीं करना चाहिए। लोकल monitoring अलग सुविधा है। Virtual microphone route प्रयोगात्मक है, डिवाइस और उसकी capture policy पर निर्भर करता है और इन पाबंदियों को हटाता नहीं है। Monitoring के परीक्षण के दौरान acoustic feedback से बचने के लिए headset की सलाह दी जाती है।

## मॉडल, cache और वितरण

मॉडल इस अनुभव का बड़ा हिस्सा हैं। Chromium extension का पहला उपयोग GitHub से लगभग 176 Mio के मॉडल डाउनलोड करता है। इसके बाद फ़ाइलें लोकल cache से दोबारा इस्तेमाल होती हैं और उनके checksums की जाँच की जाती है। यह हर मॉडल को हाथ से डाउनलोड करवाने से सुविधाजनक है, लेकिन शुरुआती डाउनलोड बड़ा है।

प्रकाशित Android संस्करण में मॉडल APK के साथ शामिल हैं, इसलिए इंस्टॉल होने के बाद यह offline काम कर सकता है। इस सुविधा से package का आकार बढ़ता है। Source से build करने के लिए इंजन द्वारा अपेक्षित मॉडल और embeddings तैयार करने होते हैं। Graphs, आवाज़ों, embeddings और third-party libraries के licenses अलग-अलग हो सकते हैं: फ़ाइलें फिर से वितरित करने से पहले notices देखना ज़रूरी है।

सार्वजनिक रिपॉज़िटरी में नेटिव इंजन, Android ऐप्लिकेशन, Chromium extension, catalog और Web experiments का कोड उपलब्ध है। इसमें release से जुड़ी सावधानियाँ और संगतता की सीमाएँ भी बताई गई हैं। मुझे यह स्पष्ट करना महत्वपूर्ण लगता है कि software तक पहुँच होने का अर्थ हर मॉडल के weights को दोबारा वितरित करने का स्वतः अधिकार नहीं है।

## क्या जारी हुआ है और क्या अभी तलाशना बाकी है

Voracle सार्वजनिक रूप से उपलब्ध है और Android तथा Chromium के लिए इंस्टॉलेशन के ठोस तरीके बताता है। रिपॉज़िटरी और उसके releases [GitHub](https://github.com/fox3000foxy/Voracle) पर देखे जा सकते हैं। इससे working tree में मौजूद हर रास्ता सत्यापित सुविधा नहीं बन जाता।

जारी Chromium client ब्राउज़र स्तर पर virtual microphone का उपयोग कर सकता है, जिसकी चयन और compatibility संबंधी सीमाएँ ऊपर बताई गई हैं। Android ऐप लक्षित डिवाइसों पर conversion और local monitoring देती है; उसका शुरुआती APK debug-signed है, production के लिए Play Store पर हस्ताक्षरित package नहीं। Samsung का virtual routing विकल्प अब भी शर्तों पर निर्भर प्रयोग है।

स्वतंत्र WASM studio को भी प्रयोगात्मक बताया गया है। अलग-अलग graphs चलाने वाले probes पूरी pipeline के validation नहीं हैं। नेटिव और WASM संस्करणों की गुणवत्ता, latency या buffering व्यवहार अपने-आप एक जैसे नहीं होते।

मैं यह अंतर साफ़-साफ़ बताना पसंद करता हूँ। जो README जारी सुविधाओं और चल रहे काम को अलग रखता है, वह परीक्षण करने, योगदान देने या दूसरा समाधान चुनने के लिए बेहतर आधार देता है। यह किसी पूर्ण वादे से कम नाटकीय है, लेकिन कहीं अधिक उपयोगी है।

## एक खुला रहने वाला लोकल प्रयोग

Voracle में मुझे यह चुनौती पसंद है कि आधुनिक audio chain को रोज़मर्रा के एनवायरनमेंट में कैसे चलाया जाए। इसके components का अध्ययन किया जा सकता है, नेटिव इंजन आज़माया जा सकता है, Android ऐप की तुलना की जा सकती है और browser experiments की जाँच की जा सकती है। Conversion के फैसले किसी दूरस्थ API के पीछे छिपे नहीं हैं: वे सार्वजनिक कोड में हैं और मुख्य inference लोकल रूप से होता है।

परियोजना समझौतों को मिटाती नहीं है। मॉडल जगह लेते हैं, फ़ोन के संसाधन सीमित हैं, ब्राउज़र capture के अपने नियम लगाता है और Android microphone पर नियंत्रण रखता है। Hosting offers और downloads की भी सीमाएँ हैं; «open source» का अर्थ «असीमित इंफ़्रास्ट्रक्चर» या «हर मॉडल पर कोई शर्त नहीं» नहीं होता।

मेरे लिए इसका लक्ष्य अब भी प्रेरक है: वॉइस कन्वर्ज़न को अधिक सुलभ बनाना, जहाँ तक संभव हो प्रोसेसिंग लोकल रखना और जो वास्तव में काम करता है उसे दस्तावेज़ित करना। Flamingo से मिला अनुभव सीखने का अनमोल अवसर था, लेकिन Voracle अब अपने इंजनों, इंटरफ़ेस और सीमाओं वाली एक अलग परियोजना है।

सोर्स, दस्तावेज़ और releases [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle) में हैं। मेरे ऑडियो शोध की शुरुआत समझने के लिए [Flamingo पर लेख](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) भी देखें।
