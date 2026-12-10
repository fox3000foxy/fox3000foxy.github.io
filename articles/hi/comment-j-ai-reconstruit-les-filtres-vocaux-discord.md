---
title: "मैंने Discord के वॉइस फ़िल्टर्स को दोबारा ज़िंदा करने की कोशिश की"
description: "बाल-बाल बचा हुआ एक पुराना कैटलॉग, 512 MB के ONNX मॉडल्स, एक नेटिव मॉड्यूल जिसका खंगालना था, घंटों के ऑडियो टेस्ट, और आख़िर में Flamingo, एक Vencord प्लगइन जो Discord के गुम हो चुके वॉइस फ़िल्टर्स को लौटा आता है।"
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "oWaaUCtCToRt4VEREabFNHik/XKjf5NX/UFLFhHTrx4ZUrufVRgmLQhI4/SyUCRuIWtyB8bYdMRKa6ployWoEg=="
---

कुछ दिन पहले, मैं उस आइडिया पर लौटा जो मेरे दिमाग में काफ़ी समय से चल रहा था: **Discord के पुराने वॉइस फ़िल्टर्स को दोबारा ढूँढना**। सिर्फ़ एक ऐसा interface नहीं बनाना जो उनकी तरह दिखे। मैं यह समझना चाहता था कि वे काम कैसे करते थे, और मुमकिन हो तो उन्हें दोबारा चलाना चाहता था।

![Discord के वॉइस फ़िल्टर्स का ऐतिहासिक interface, Discord documentation से लिया गया रेफ़रेंस इलस्ट्रेशन](assets/flamingo/discord-historical-interface.png)

*Discord का ऐतिहासिक interface, विज़ुअल रेफ़रेंस के तौर पर सेव किया गया। यह मौजूदा Flamingo प्लगइन का स्क्रीनशॉट नहीं है। स्रोत: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

थोड़ा context दूँ तो, Discord ने ऐस फ़िल्टर्स पर experiment किया था जो लाइव आवाज़ को बदल देते थे। कुछ तो classic audio effects थे, जबकि कुछ neural models इस्तेमाल करते थे। वह experiment गायब हो गया, पर मुझे वो आवाज़ें, वो previews और ख़ासकर उस समय जो files घूम रही थीं, सब याद थे।

![Flamingo फ़िल्टर: Vencord माइक्रोफ़ोन ब्लॉक को DSP या अलग MeanVC2 backend के लिए native engine में भेजता है।](assets/editorial/flamingo-architecture.svg)

*MeanVC2 मार्ग Discord की ऐतिहासिक neural pipeline की बहाली नहीं है।*


मुझे लगता था कि सबसे मुश्किल हिस्सा मॉडल्स ढूँढना होगा। असल में तो यह बस शुरुआत थी।

## वो कैटलॉग जिसे हम लगभग चूक ही गए थे

शुरुआत में हम उन ONNX files को ढूँढ रहे थे जिनके होने का हमें पता था, पर न सही URLs थे और न कोई काम आने वाला inventory। फिर हमें एक पुराना message मिला जिसमें मार्च 2025 के कैटलॉग की जानकारी थी। असल में यही वो चीज़ थी जिसने पूरी खोज को खोल दिया।

वहाँ आवाज़ों और मॉडल्स के associations थे, Discord द्वारा distribute की गई files के references के साथ। और सरप्राइज़: **कुछ URLs आज भी काम कर रहे थे**।

हम चार मॉडल्स हासिल कर पाए:

| मॉडल | लगभग साइज़ | काम |
| --- | ---: | --- |
| `asr_large` | 383 MB | speech से features निकालना |
| `pitch_small_3` | 11.6 MB | आवाज़ की pitch estimate करना |
| `energy_small_1` | 5.3 MB | energy से जुड़ी जानकारी निकालना |
| `vocoder_large_2` | 112.4 MB | audio signal दोबारा बनाना |

कुल मिलाकर लगभग **512 MB**। पज़ल के बड़े हिस्से हमारे पास आ गए थे, पर उन्हें सही तरीक़े से जोड़ने का नुस्क़ा अभी बाक़ी था।

मैंने references और उनके SHA-256 fingerprints भी सेव करने चाहे। कुछ files Wayback Machine से verify हो पाईं, पर सब नहीं। मक़सद यह document करना था कि हमें क्या मिला, यह दावा करना नहीं कि archiving पूरी है।

## असली engine को ढूँढना

सिर्फ़ मॉडल्स काफ़ी नहीं थे। यह पता होना ज़रूरी था कि उन्हें किस order में call करना है, audio को कैसे prepare करना है, दो blocks के बीच states को कैसे संभालना है और Discord filter कैसे चुनता था।

`discord-datamining` के पुराने manifests को खंगालते हुए हमें Discord के एक Windows client के लिए `discord_voice_filters` मॉड्यूल का distribution मिला। उसके अंदर: एक नेटिव `.node` file, ONNX Runtime, DirectML, और client से जुड़ने के लिए JavaScript।

यहीं पर कहानी में Ghidra आया। हमने मॉड्यूल को disassemble और decompile करना शुरू किया ताकि functions, constants और processing paths समझ आ सकें। यह ज़ाहिर है कि असली source code नहीं है: decompiler द्वारा बनाया गया pseudo-C हमेशा binary की एक व्याख्या ही रहता है। पर इससे बहुत ठोस starting points मिलते हैं।

हमें ख़ासकर voice vectors मिले, DSP effects के constructors, development filters के references और vocoder के दोहराव वाले states। बाइनरी में छुपे कुछ नाम तो known कैटलॉग में भी नहीं थे। इसका मतलब यह नहीं कि उन्हें सार्वजनिक रूप से distribute किया गया था, बस इतना कि मॉड्यूल के इस version में वे मौजूद थे।

## वो पल जब हमें आख़िरकार कुछ सुनाई दिया

हमने ONNX Runtime से पहला test engine खड़ा किया, फिर reference recordings इस्तेमाल करके WAV files बनाए। **Skye** पहले ऐस नतीजों में से था जिसे हम साफ़ सुन पाए।

पर generate हुआ WAV file कामयाब reconstruction नहीं होता। उसकी duration सही हो सकती है, आवाज़ पहचानी जा सकती है, फिर भी वह असली filter से बहुत अलग हो सकता है। इसलिए हमने captures, spectrograms और waveforms की तुलना शुरू की, और सबसे ज़रूरी बात, नतीजों को कान से सुनना शुरू किया।

कुछ मंज़र ख़ासे अजीब थे। **Villain** का एक version sound तो बना रहा था, पर उसका render वैसा नहीं था जो हम ढूँढ रहे थे। **Ghost** सिर्फ़ reverb से कहीं ज़्यादा complex था। **Space Bunny** कुछ measurements पर करीब लग रहा था, पर यह perceptual equivalence साबित करने के लिए काफ़ी नहीं था। और कुछ comparisons इसीलिए ग़लत थीं क्योंकि recordings समय में align ही नहीं थे।

इसने मुझे एक बात याद दिलाई: audio में **कोई benchmark कान से सुनने का विकल्प नहीं है**। एक correlation या औसत spectrum उम्मीद जगा सकता है, पर अगर result बुरा सुनाई देता है तो वह बुरा ही है।

## आठ DSP effects और सात neural आवाज़ें

आख़िरकार हमने काम को **15 फ़िल्टर्स** के इर्द-गिर्द व्यवस्थित किया: आठ DSP effects और सात neural आवाज़ें। DSP के लिए मक़सद processing को C++ में दोबारा बनाना था, reproducible tests के साथ। आवाज़ों के लिए model का cost, loading, latency और audio की continuity को भी संभालना था।

Determinism पर हमने बहुत सोचा। किसी reconstructed function को reference से compare करते वक़्त बिल्कुल same outputs मिलना बहुत काम का हो सकता है। पर final engine में कुछ व्यवहार को कृत्रिम रूप से freeze करना render की quality बिगाड़ भी सकता है। इसलिए हमने tests की ज़रूरतों को असली listening की ज़रूरतों से अलग रखा।

Performance पर भी यही बात लागू होती है। **1 से कम RTF** का मतलब है कि एक सेकंड का audio एक सेकंड से कम compute time में process हो रहा है, पर इससे live experience अच्छी होने की गारंटी नहीं मिलती। Jitter, startup, buffers और blocks के बीच के transitions उतने ही मायने रखते हैं। हमने threads, models के preloading और कई backends के साथ experiments किए।

## अगर इसे असली Discord प्लगइन बना दिया जाए?

एक point पर demo WAV files काफ़ी नहीं रहे। मैं Discord के अंदर से filter select करना चाहता था, उसका preview सुनना चाहता था और microphone पर उसे असल में इस्तेमाल करना चाहता था।

तो हम **Vencord** integration पर गए। इसमें PCM capture पर काम करना, audio path में inject करना, WebRTC के साथ interaction, microphone menu का interface, और samples process करने वाले एक नेटिव server को संभालना शामिल था।

पहला बड़ा पड़ाव DSP effects को चलाना था। Neural आवाज़ों के लिए हमने आख़िर में Discord के असली neural pipeline पर निर्भर रहने के बजाय अलग **MeanVC2** backend चुना। यह फ़र्क़ समझना ज़रूरी है: यह project filters का experience तो लौटा आता है, पर मौजूदा neural engine ऐतिहासिक engine की हूबहू नकल नहीं है।

हमने installation को भी automake किया: platform के हिसाब से runtime download, SHA-256 verification, ज़रूरी resources की installation, और जो files पहले से मौजूद हों उन्हीं का दोबारा इस्तेमाल। मक़सद यह था कि पहली कोशिश से पहले किसी को सारे models और binaries के साथ हाथ से जुगलबंदी न करनी पड़े।

## प्रकाशन से ठीक पहले वाला bug, बेशक

Publish करने से ठीक पहले neural आवाज़ें Windows पर चल रही थीं, पर कुछ DSP effects ने नेटिव server को **code 3** पर terminate कर दिया। समस्या Space Bunny में नहीं थी।

Server **startup पर Skye** को load करने की कोशिश कर रहा था, चाहे हम सिर्फ़ एक DSP effect ही चाहते हों। पर Discord के पुराने neural models installer अब download नहीं करता था, क्योंकि आवाज़ें तब MeanVC2 इस्तेमाल करती थीं। नतीजा: server एक भी effect process करने से पहले ही बंद हो जाता था।

Fix आख़िर में काफ़ी simple था: इस server में पुराने neural engine का initialization हटा दिया गया, और जो DSP माँगा जाए उसे इस्तेमाल के समय load किया जाने लगा। यह उस तरह का bug है जो मिलने के बाद तो बिल्कुल obvious लगता है, पर अगर पहले गिरते हुए filter को संदेह की नज़र से देख रहे हों तो बहुत समय खा सकता है।

## शनिवार 5 दिसंबर: असली मॉड्यूल से बात करवाना

शनिवार को हमने वक़्त का एक बड़ा हिस्सा एक quite basic सवाल के जवाब में लगाया: **Discord के असली मॉड्यूल से audio output कैसे निकालें, जब Discord आसपास ही न हो?** कागज़ पर सिर्फ़ `.node` load करना और exposed functions को call करना था। Ground पर मॉड्यूल को पूरा Electron environment और कुछ ख़ास नेटिव dependencies चाहिए थीं।

हमने Wine के अंदर कई रास्ते आज़माए, N-API calls explore किए, कैटलॉग initialize करने का तरीक़ा ढूँढा और समझा कि कुछ runs **code -3** पर क्यों रुक जाते हैं। Signature modifications और CPU mode से गुज़रकर ही एक काम करने लायक environment मिला। मक़सद यह modified binary distribute करना नहीं था, बल्कि एक **oracle** बनाना था, मतलब एक reference जिससे हम अपने आने वाले engine को compare कर सकें।

Skye select करने के बाद पहला non-silent PCM signal एक असली मोड़ था। पर output अभी भरोसेमंद नहीं था। कुछ tests में 10 ms की audio window के लिए 10 ms से ज़्यादा compute time लग रहा था। मतलब हम लगातार पीछे खिसक रहे थे। और जब processing asynchronous हो, तो सिर्फ़ JavaScript side के call का time मापने से ज़्यादा कुछ पता नहीं चलता।

आख़िर में हमने एक ही reference file, **Record 17**, पर असली आठों DSP effects record किए, और मॉड्यूल को 48 kHz पर 480 samples के blocks के साथ खिलाया। यह प्रति block 10 ms audio के बराबर है। Capture को भरोसेमंद बनाने के लिए harness ने जान-बूझकर blocks के बीच 25 ms का gap रखा। Outputs सुनने लायक थीं, पर इससे यह बिल्कुल साबित नहीं होता कि इन्हें real time में चलाया जा सकता है।

यह बारीकी पूरे project में बार-बार सामने आई: सही audio file का मतलब यह नहीं कि हमारे पास Discord call के लिए तैयार engine है।

## पहली reconstructions: बहुत सारे WAV, काफ़ी भटकाहट

शुरुआत में हम मूलतः एक ऐसा effect दोबारा बनाने की कोशिश कर रहे थे जो कान से पहचाना जा सके। **Robot**, जिसे हम DR01D भी कहते थे, कई versions से गुज़रा, तब जाकर एक भरोसेमंद render मिला। पाँचवाँ version सुनकर accept हुआ। पर हमें पता था कि random number generator और कुछ resonators अब भी नेटिव मॉड्यूल वाले नहीं थे।

फिर **Deep Fried** आया। यहाँ मामला लगभग उलटा था: result जल्दी काम करता हुआ लग रहा था, पर output level बहुत ज़्यादा था। Reference WAV पर हमने लगभग 0.627 RMS और 0.99 के करीब peak मापा। Saturation से पहले comfortable headroom रखना हो तो यह ideal नहीं था। हमने इसे एक काम करने वाले prototype की तरह रखा, यह note करते हुए कि एक quality pass ज़रूरी है।

**Cave** की शुरुआत एक standalone C++ reverb के रूप में हुई, Schroeder-जैसी structure, delay lines और allpass diffusers के साथ। यह गुफ़ा में गूँजती आवाज़ जैसा लग रहा था, पर Discord engine के exact coefficients और topology साबित नहीं हुए थे। इन दोनों दावों को अच्छी तरह अलग रखना चाहिए: "यह Cave जैसा लगता है" और "हमने Cave का port बना दिया"।

**Megaphone** ज़्यादा सीधा-सादा रहा। हमने limiter वाले version की तुलना कर पाए और कान से validation मिला। इस point पर हमारे prototypes में चार DSP काम करने वाले माने गए: Robot, Deep Fried, Cave और Megaphone।

फिर आया Ghost।

## Ghost, या एक अच्छी लगने वाली ग़लत फ़िक्र के चक्कर में वक़्त गँवाना

पहले मैंने सोचा था कि Ghost को modulated delays, थोड़े diffusion और reverb से करीब लाया जा सकता है। पहले version का render reference से बिल्कुल नहीं मिला। तो हमने दूसरा version आज़माया, ज़्यादा spectral वाला, FFT के साथ, magnitudes की memory और random phases के साथ। वो भी नहीं चला।

तो हम फिर Ghidra में लौटे। असली processing path में spectral memory banks थे, internal states, और शुरू में कल्पित reverb से कहीं ज़्यादा complicated logic। उधर हमने यह सवाल भी उठाया कि क्या हमारी "native" capture असल में सही session पर सही filter लगा रही थी। harness के पहले audit से लगा कि नहीं। फिर baseline बनाम Ghost के एक isolated test ने दिखाया कि selection output को बदलती ज़रूर है। हमें अपनी interpretation सुधारनी थी, experience को खारिज नहीं करना था।

यह उन दिनों का काफ़ी representative मिसाल है। हम आगे बढ़ते, एक hypothesis बनाते, एक test उसे सही साबित करता हुआ लगता, फिर ज़्यादा controlled test पर conclusion बदलनी पड़ती। आख़िर में मैंने कहा कि Ghost को फ़िलहाल टालें और बाक़ी filters पूरे करने के बाद उस पर लौटें।

## Space Bunny और Tunetron: जब दो spectra दो अलग कहानियाँ सुनाएँ

**Space Bunny** और **Tunetron** ने एक और तरह की problem दी: जब official previews हमारे tests की same आवाज़ या same sentence इस्तेमाल नहीं करते, तो हम यह कैसे कहें कि हमारा render असली के सच में करीब है? उनके average spectra की सीधी तुलना करना आसान था, पर उसका नतीजा कमज़ोर साबित होता।

तो हमने **एक ही Record 17** पर native outputs record किए, एक baseline और अलग-अलग sessions के साथ। फ़र्क़ आँखें खोल देने वाला था। Tunetron के लिए, 500 से 1000 Hz के band में हमारे C++ render में लगभग 9.89% energy थी, जबकि native capture में 40.05%। Space Bunny में उस comparison पर RMS envelope का correlation 0.9647 तक पहुँचा, जो काफ़ी उम्मीदजनक था। पर यह अच्छा number भी यह कहने के लिए काफ़ी नहीं था कि आवाज़ें बिल्कुल एक जैसी सुनाई देती हैं।

हमने internal behaviors को भी ढूँढने की कोशिश की, जैसे pitch variations और reverb-style processing। पहले implementations में कुछ assumptions थीं जिन्हें हम पूरे भरोसे के साथ Discord को नहीं दे सकते थे। उन्हें trials की तरह रखा गया, जबरदस्ती final versions नहीं बनाया गया।

## तरीक़ा बदलना: "जैसा लगता है" से bit-exact तक

सबसे बड़े बदलावों में से एक यह था कि हम बड़े-बड़े audio engines को end-to-end compare करने के बजाय अलग-थलग native functions पर काम करने लगे। हमने deterministic harnesses बनाए, seeds और clock fix किए, internal states capture किए, और `float32` arrays की तुलना **bit पर bit** की।

वॉइस फ़िल्टर्स के लिए यह ज़रूरत से ज़्यादा लग सकता है, पर किसी specific error को पकड़ने में यह बहुत काम आया। जब एक FFT के 12,288 में से 12,288 values same हों, तो हमें पता है कि problem उस FFT में ढूँढने की ज़रूरत नहीं है। जब divergence किसी multiplication या envelope correction के बाद शुरू होती है, तो पता चलता है कि कहाँ देखना है।

Journal में इस तरह controlled corpus पर कई certifications दर्ज हैं: Tunetron, Deep Fried, Cave, फिर Ghost और Villain के कुछ हिस्से। Ghost में पहले एक modulation stage में **113,664 में से 110,927 values same** मिलीं। बचे हुए फ़र्क़ **IEEE 754 के signed zeros** थे। Operations का exact order बनाए रखने पर हम 113,664 में से 113,664 तक पहुँचे।

यह तकनीकी रूप से कितना भी दिलचस्प हो, एक सवाल खड़ा करता है: क्या हमें एक zero-multiplication ज़रूर रखना चाहिए अगर वह sound नहीं बदलती? Reference engine के लिए हाँ, क्योंकि tests में वह काम आती है। Optimized version के लिए ज़रूरी नहीं, बशर्तें हम verify कर लें कि behavior और quality में कोई गिरावट नहीं आई। इसलिए हमने **bit-exact reference** और **optimized engine** में फ़र्क़ रखा।

Exact validations हमेशा तय शर्तों से जुड़ी रहीं: 48 kHz, 480 samples के blocks, fix की गई seed और clock, कभी-कभी capture की गई initialization tables। यह इस बात का सबूत नहीं कि हर sampling rate और हर configuration Discord से मिलती-जुलती है।

## Villain: render के पीछे छुपा pitch detector

Villain अच्छी मिसाल है कि इस नई method ने क्या-क्या करवाया। पहले versions reference से बहुत दूर थीं। हमने equalization में जुगलबंदी जारी रखने के बजाय pitch detector को अलग किया, उसके IIR filters को, peak search को, controller को और pitch shifter को।

हमें पता चला कि operations का order floating point के बारीक़ details तक मायने रखता था। गणितीय रूप से equivalent expression अलग bits दे सकती थी क्योंकि compiler या decompiler ने multiplications को दूसरे तरीक़े से group किया था। इन बातों को ठीक करने के बाद FFT, magnitude, envelope और controller stages की comparisons मिलने लगीं।

Journal आख़िर में **30,720 में से 30,720 samples same** की बात करता है, फिर एक standalone controller वाले लंबे corpus पर **245,760 में से 245,760**। इन tests पर यह मज़बूत सबूत है, पर यह दावा नहीं कि हमने हर संभावित input certify कर लिया है।

## Neural आवाज़ें: चार मॉडल, बहुत सारे states और latency की असली problem

Neural आवाज़ों के लिए असली pipeline बिल्कुल दूसरी किस्म का था। सभी models same windows या same frequencies पर काम नहीं करते थे। Features निकालनी थीं, pitch और energy estimate करनी थीं, vocoder के inputs बनाने थे और एक call से दूसरे call तक उसके states बनाए रखने थे।

Journal में vocoder के लिए **54 recurrent states** दर्ज हैं और feature windows जिन्हें sync करना था। Blocks के बीच एक offset की ग़लती audio file तो सुनने लायक दे सकती है, पर transitions ख़राब कर दे या timbre बदल दे।

सातों आवाज़ों को उनके embeddings के साथ explore किया गया। पहले renders शोध के लिहाज़ से काम के थे, पर fidelity का कोई general validation नहीं था। इस्तेमाल लायक versions के लिए हमने फिर एक दूसरे backend पर experiments शुरू किए, **MeanVC2** पर आधारित। Publish किए गए प्लगइन की neural आवाज़ों के लिए आख़िर में इसी को चुना गया।

Performance की तरफ़, हमने अलग-अलग configurations टेस्ट कीं: preloaded ONNX, threads की संख्या, WebAssembly, WebGPU और नेटिव server। कुछ experiments real time से कम throughput दे रहे थे, कुछ नहीं। हमारे experiments में WebGPU एक Windows configuration पर लगभग 0.6 RTF तक उतर गया, जबकि WASM कभी-कभी 2 RTF से ऊपर चला गया। ये आँकड़े machines, models और measurement protocol पर निर्भर करते हैं; ये कोई universal benchmarks नहीं हैं।

![ऑडियो खोज के दौरान experiments में किया गया spectrogram comparison](assets/flamingo/spectrogram-experiment.png)

*खोज के experiments से spectral comparison। यह analysis method को दिखाता है, हर filter की fidelity का सबूत नहीं।*

सबसे निराशाजनक बात यह थी कि अच्छा औसत RTF recording की शुरुआत में आने वाली कटौतियों को नहीं रोकता। हमारे पास ऐसी files थीं जिनमें samples तो नहीं गिरते थे पर पहले कुछ seconds अटकते थे, और ऐसी तेज़ versions जिनका render पिछले preview से ज़्यादा एकसमान था। इसने हमें buffers, crossfades, persistent states और preloading की तरफ़ देखा, सिर्फ़ models को और तेज़ चलाने के चक्कर में पड़ने के बजाय।

## रविवार 6 और सोमवार 7: lab को Vencord प्लगइन में बदलना

यहीं से हमने असल में interface और integration बनाना शुरू किया। Git repository एक के बाद एक घने बदलावों की कहानी सुनाता है: microphone का context menu, filters की grid, voice cards, portraits, gradients, icons, prelisten, selection indicators और Discord settings का update।

मुझे ऐतिहासिक interface का mood लौटाना था, सिर्फ़ पंद्रह buttons दिखाना नहीं। तो हमने grid पर, आवाज़ों से जुड़े रंगों पर, portraits की layout पर जो cards से थोड़े बाहर निकलते हैं, और selection states पर काम किया। Details मायने रखती थीं: microphone पर star सिर्फ़ तब दिखे जब filter select हो, दायाँ menu तुरंत refresh हो, और compute settings का microphone के context menu में कोई काम नहीं।

सबसे बड़ी problem sound ही रही। Vencord UI तो बदल सकता है, पर **Discord call में transformed PCM inject करना** कहीं ज़्यादा मुश्किल था। हमने voice connections, raw recording callbacks, WebRTC के entry points और media filtering mechanisms explore किए। कुछ attempts samples पकड़ तो लेते थे, पर उन्हें सही path में वापस नहीं डाल पाते थे। कुछ camera या screen sharing को बिगाड़ देते थे।

तो हमने audio engines के बीच कई चक्कर लगाए, एक simple शर्त के साथ: एक voice filter को Discord call के बाक़ी हिस्से को नहीं तोड़ना चाहिए। प्लगइन की final version tested configuration में डिफ़ॉल्ट रूप से WebRTC इस्तेमाल करती है।

## सोमवार 7: engine को installable बनाना, बिना सब कुछ हाथ से किए

शुरुआत में engine चलाने के लिए सही paths, models, DSP tables और dependencies पता होना ज़रूरी था। Stella पर experiments के लिए यह चल जाता, पर Windows पर repository clone करने वाले किसी और के लिए बिल्कुल नहीं।

तो हमने GitHub Actions में multi-platform builds जोड़े, versioned archives और एक `SHA256SUMS` file। प्लगइन system के हिसाब से अपना runtime download करता है और files verify करता है। वह DSP के लिए ज़रूरी tables भी fetch करता है। बाद में MeanVC2 resources और उनकी dependencies की installation भी जोड़ी गई।

इसे लेकर Flamingo अभी भी एक click में installable नहीं है: Vencord को *userplugin* के साथ compile करना अब भी ज़रूरी है। पर कम से कम, एक बार प्लगइन आ जाने के बाद, हर ONNX model को सही folder में हाथ से रखने की नौबत नहीं आती।

## मंगलवार 8: आख़िरी kilometres हमेशा सबसे लंबे होते हैं

मंगलवार को हमने मूलतः उन्हें चीज़ों को मज़बूत किया जो अलग-अलग तो चल रही थीं। Menu सुंदर हो सकता है और engine अच्छे WAV बना रहा हो, पर असली call में दोनों साथ नहीं चल रहे थे।

हमने monitoring की continuity, microphone selection, audio block processing, filter states की conservation और error handling पर काम किया। MeanVC2 backend को प्लगइन की startup और audio calls से wire किया गया। हमने एक अलग desktop application पर भी experiments किए, पर वह preview की स्थिति में ही रहा, पूरे virtual microphone के बिना।

परेशानी का एक और source नेटिव runtime और neural engine का फ़र्क़ था। DSP filters चल सकते थे जबकि Python environment या कोई missing model होने से आवाज़ें fail हो जाती थीं, और उलटा भी। आख़िर में हमने processes अलग कर दिए ताकि filter बदलने पर बेकार के resets न हों।

इसी दौरान हमने error messages को असली feature की तरह treat करना शुरू किया। "Neural backend not connected yet" से यह समझना मुश्किल था कि problem download में है, ONNX session में, या process में ही। काम आने वाले diagnostics चाहिए थे, सिर्फ़ एक button जो कुछ नहीं करता, नहीं।

## बुधवार 9: release, और फिर आख़िरी crash

बुधवार सुबह हमारे पास आख़िरकार एक ऐसा integration था जो Windows पर काम कर रहा था। Neural आवाज़ें चल रही थीं, interface respond कर रहा था, resources अपने आप install हो रहे थे। पर DSP check करते समय Space Bunny ने नेटिव server को code 3 पर बंद कर दिया।

Startup खंगालने पर छुपी हुई dependency मिली: DSP server अब भी Skye को Discord के पुराने models से initialize कर रहा था, जबकि प्लगइन अब आवाज़ों के लिए MeanVC2 इस्तेमाल करता था। हमने वह बेकार initialization हटा दी, DSP effects रखे और binaries दोबारा बनाए।

फिर release **v1.0.1** publish हुई, Windows, Linux और macOS के archives, MeanVC2 resources और checksums के साथ। प्लगइन को Windows पर दोबारा test किया गया, फिर सार्वजनिक रूप से announce किया गया।

कुल मिलाकर, इन पाँच दिनों का मतलब एक बार में पंद्रह filters और एक interface लिखना नहीं था। हमने archive recovery, reverse engineering, measurements, listening, रद्दी में डाले गए prototypes, low-level fixes, Wine tests, Discord integration और packaging के बीच कदम-कदम पर काम किया। और अभी भी कई रास्ते खुले हैं। यही इस project को सुनाने लायक बनाता है।

## Flamingo v1.0.1

**9 दिसंबर 2026** को हमने [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1) publish किया, documented नेटिव engine और Vencord प्लगइन के साथ। Repository public है: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo)।

यह Discord का कोई official प्लगइन नहीं है, और यह भी कोई गारंटी नहीं कि हर filter 2025 वाले filter से bit by bit identical है। Vencord प्लगइन फ़िलहाल *userplugin* की तरह install होता है जिसे Vencord के साथ compile करना पड़ता है, एक standalone extension की तरह एक click में install नहीं होता। और neural models हमारा MeanVC2 backend इस्तेमाल करते हैं।

पर result सामने है: हम गुम हो चुके filters की यादों और एक पुराने कैटलॉग से एक C++ project तक पहुँचे, जिसमें audio effects हैं, आवाज़ें हैं, interface है और multi-platform releases।

मुझे सबसे ज़्यादा जिसने छुआ, वह कुछ दिनों में लिखा गया code भी नहीं था। वह गिनती है कि हमें कितनी बार सबूतों पर लौटना पड़ा: एक hash, एक manifest, एक native call, एक WAV, एक measurement, एक Windows test। इनके बिना "यह sound बना देता है" और "हमें असली काम करने का तरीक़ा मिल गया" को आसानी से एक समझ लिया जाता।

और काम अब भी बहुत बाक़ी है: acoustic fidelity सुधारना, latency घटाना, tests को मज़बूत करना और historical engine की बारीक़ियों को समझते रहना। पर एक पहली usable version के लिए यह भी कम कमाल नहीं है।

---

*तकनीकी स्रोत: [Flamingo repository](https://github.com/fox3000foxy/Flamingo), [v1.0.1 release](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [मॉड्यूल का ऐतिहासिक manifest](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json)। मॉडल्स और historical resources उनके मालिकों के अधिकारों के अधीन रहते हैं।*
