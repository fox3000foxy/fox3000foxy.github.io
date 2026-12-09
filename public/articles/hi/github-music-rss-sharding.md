---
title: "अपनी संगीत लाइब्रेरी को होस्ट करने के लिए मैंने GitHub का इस्तेमाल कैसे किया"
description: "RSS फ़ीड, static फ़ाइलें, manifest और sharding: application server के बिना संगीत वितरण के एक architecture की कहानी।"
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "uVf9spAj348xP5XC8Bspa6KUaHLeDgDjovb3S5NHqCc3VNDwl3ueMm31WLR4ZxJSoeVbzBBFULbFmTay67joyw=="
---

मुझे संगीत सुनते हुए कोड लिखना बहुत पसंद है। और ऐसी समस्याओं के हल ढूँढ़ना भी, जिन्हें शायद मैं कहीं ज़्यादा आसानी से सुलझा सकता हूँ।

इस बार मैं ऐसी संगीत लाइब्रेरी के साथ प्रयोग करना चाहता था जिसे RSS-संगत player से सुना जा सके, और जिसके लिए सिर्फ audio फ़ाइलें उपलब्ध कराने के मकसद से application server का रखरखाव न करना पड़े।

मुझे इस विचार में सबसे अच्छी बात यह लगती है कि music player, catalog और file server को एक ही उत्पाद होना जरूरी नहीं। इन्हें अलग रखा जा सकता है और आपस में बात करने के लिए खुले formats इस्तेमाल किए जा सकते हैं।

सोचिए, ऐसी recordings का संग्रह जिसे प्रसारित करने का आपको अधिकार है, अलग-अलग players से उपलब्ध हो, किसी proprietary music platform पर खाता बनाने या library management software की subscription लेने की जरूरत न हो। Catalog को आसानी से कहीं और ले जाया जा सकता है, फ़ाइलें standard format में रहती हैं और player बदला जा सकता है।

RSS ही क्यों? क्योंकि podcast player catalog प्राप्त करना, metadata दिखाना और उससे जुड़ी फ़ाइलें डाउनलोड करना पहले से जानता है। मुझे यह सब फिर से बनाने की जरूरत नहीं थी।

## ऐसा catalog जो सिर्फ एक XML फ़ाइल है

![संगीत RSS शार्डिंग: मेनिफेस्ट कैटलॉग फ़ीड बनाता है जो स्थिर ऑडियो शार्ड का संदर्भ देते हैं।](assets/editorial/music-rss-sharding.svg)

*कैटलॉग पहले बनता है; फ़ीड और ऑडियो स्थिर फ़ाइलें हैं।*


Podcast का RSS feed ऐसी entries रखता है जिनमें title, metadata और audio फ़ाइल का संदर्भ देने वाला `enclosure` element होता है। Player XML प्राप्त करता है, फिर दिए गए पते से फ़ाइल माँगता है।

इसलिए catalog और storage पूरी तरह अलग रखे जा सकते हैं। Feed देने वाले server के पास audio फ़ाइलें होना भी जरूरी नहीं।

मेरे प्रोजेक्ट में एक Python script JSON manifest, `tracks.json`, से RSS बनाती है। Manifest में library का ब्यौरा रहता है और feed तैयार करने के लिए जरूरी जानकारी मिलती है। इस्तेमाल किया गया audio format M4A है, जिसका MIME type `audio/mp4` बताया जाता है।

## शुरुआत shards से नहीं हुई थी

10 नवंबर को पहला version एक source repository और RSS feed पर आधारित था। इसके बाद मैंने audio storage को catalog से अलग करने के लिए Cloudflare R2 आज़माया। इसी चरण में JSON manifest भी आया, ताकि हर update पर पूरा state बिना सोचे-समझे दोबारा न बनाना पड़े।

फिर मैं VLC पर काम करने लगा। मैंने XSPF playlist, title में artist का नाम रखने वाला एक खास feed और metadata दिखाने के अलग-अलग तरीके आज़माए। Player का व्यवहार हमेशा मेरी उम्मीद के मुताबिक नहीं था: कुछ columns feed की जानकारी के बजाय audio फ़ाइल के analysis पर निर्भर थे।

आखिरकार मैंने अलग-अलग variants हटा दिए और सिर्फ RSS रखा। शुरुआती commits के कुछ घंटे बाद storage architecture भी बदल चुका था।

## Storage को हिस्सों में क्यों बाँटें?

कुछ audio फ़ाइलों वाली static site संभालना मुश्किल नहीं है। लेकिन library बड़ी होने पर दूसरे सवाल उठते हैं: deployment का आकार, फ़ाइलें प्राप्त करने में लगने वाला समय और छोटे-से बदलाव के लिए पूरा catalog फिर से प्रकाशित करने की लागत।

मैंने shards पर आधारित architecture आज़माया। Shard library का एक partition होता है, जो बाकी हिस्सों से स्वतंत्र रहता है। मौजूदा code में हर समूह में 100 tracks हैं और प्रति समूह लगभग 250 MB का अनुमान है। यह सिर्फ अनुमान है, क्योंकि फ़ाइलों के आकार अलग-अलग होते हैं।

Track का नंबर तय करता है कि वह किस partition में जाएगा। नई track जोड़ने पर पहले से प्रकाशित tracks को फिर से बाँटा नहीं जाता। यह जरूरी है: जिस URL को player ने याद रखा है, वह सिर्फ नया title आने से नहीं बदलना चाहिए।

## कई catalogs के बजाय एक manifest

केंद्रीय manifest ही सत्य का मुख्य स्रोत बना रहता है। मुख्य feed में अलग-अलग partitions के संदर्भ होते हैं; हर partition का अपना RSS fragment भी हो सकता है।

पढ़ने के अनुरोध का जवाब देने के लिए लगातार चल रहे database की जरूरत नहीं है। Catalog पहले से बनाया जाता है और फिर client static फ़ाइलें पढ़ता है।

मुझे यह ज़िम्मेदारियों का बँटवारा बहुत पसंद है: जटिल काम हर visit पर नहीं, बल्कि build के समय होता है।

## Updates को स्वचालित करना

GitHub Actions manifest के दो versions की तुलना करके बदले हुए partitions पहचान सकता है। आकार में बदलाव, नई entry या deletion से सिर्फ संबंधित हिस्सों का targeted rebuild शुरू हो सकता है।

Workflows में sparse checkout का भी इस्तेमाल होता है, ताकि build के लिए जरूरी फ़ाइलें ही प्राप्त हों। नतीजा static artifact के रूप में तैयार होता है, और हर publication repository के इतिहास में सभी binary फ़ाइलें फिर से कॉपी नहीं करनी पड़तीं।

इस architecture ने मुझे खास तौर पर source storage, catalog और वितरित artifacts के बीच फर्क करना सिखाया। ये तीन अलग ज़िम्मेदारियाँ हैं, भले ही शुरुआत में एक जैसी लगें।

## वे बारीकियाँ जिनमें उम्मीद से ज़्यादा समय लगा

किसी partition का पहला deployment एक काफी साधारण समस्या सामने लाया: फ़ाइलों के नाम। Spaces, Unicode और square brackets का अर्थ Git और glob expressions में एक जैसा नहीं होता।

इतिहास में फ़ाइलें प्राप्त करने के कई तरीके दिखते हैं, जिनमें `git archive` और `git cat-file` शामिल हैं। Partial clone पर कुछ तरीके बहुत धीमे थे। आखिरकार code sparse checkout पर लौट आया और special characters को स्पष्ट रूप से संभालने लगा।

प्रकाशन की दस repositories का इतिहास देखने पर मुझे तीन शुरुआती prototypes मिले, जिनमें लगभग एक ही समय पर समान सुधार आए थे। बाकी सात repositories इस चरण के बाद ही बनीं। पहली publication repository में दस commits हैं, अगली दो में नौ-नौ और आखिरी सात में सिर्फ दो-दो।

इससे पता चलता है कि प्रोजेक्ट कैसे आगे बढ़ा: कुछ partitions पर architecture आज़माना, build की समस्याएँ ठीक करना और फिर उसी model को बाकी पर लागू करना। साझा template की वजह से दस अलग implementations का रखरखाव नहीं करना पड़ता।

अगले दिनों में मैंने synchronization के सुधार जारी रखे: ऐसा manifest जो अभी deployed commit से मेल नहीं खाता था, renumbering के बाद बने duplicates, और ऐसे updates जिन्हें अपेक्षित state और वास्तव में प्रकाशित state की तुलना करके शुरू करना था।

29 नवंबर को मैंने cover art पर भी दोबारा काम किया और 120-pixel thumbnails से 1080-pixel images पर गया। Migration commit के अनुसार audio data bit-दर-bit वैसा ही रहा।

3 दिसंबर तक source repository में 80 commits थे। सार्वजनिक catalog के 9 commits और दस publication repositories के 42 commits जोड़ें, तो बारह repositories में कुल 131 commits होते हैं। यह ऐसी प्रणाली नहीं थी जिसे मैंने पहली ही कोशिश में पूरी तरह सही बना लिया हो, बल्कि छोटे-छोटे सुधारों की एक श्रृंखला थी, जिससे आखिरकार एक सुसंगत architecture बना।

## लंबे समय तक चलने वाली library के लिए मैं क्या करूँगा

GitHub Pages पर आकार, traffic और उपयोग की सीमाएँ हैं। फ़ाइलों को कई sites में बाँटने का मतलब quotas से आगे जाने या सेवा की शर्तों को दरकिनार करने की अनुमति नहीं है। बड़ी library या स्थायी streaming service के लिए object storage या उपयुक्त निजी hosting बेहतर है।

संगीत की कोई फ़ाइल अपने पास होना और उसे फिर से वितरित करने का अधिकार होना, दोनों अलग बातें हैं। Source repository निजी होने से किसी public site पर प्रकाशित फ़ाइल निजी नहीं हो जाती। इस तरह का architecture केवल निजी recordings, संगत license वाली रचनाओं या उन फ़ाइलों के लिए होना चाहिए जिनके वितरण के अधिकार मिले हों।

## डिज़ाइन के फैसले के रूप में मुफ्त उपलब्धता

इस प्रयोग में मेरी दिलचस्पी उन components की संख्या घटाने में है जिनका रखरखाव और खर्च उठाना पड़ता है। RSS feed के लिए लगातार चलने वाला compute server जरूरी नहीं है। Static audio फ़ाइल को चलाने के लिए custom API की जरूरत नहीं होती।

छोटे और अधिकृत संग्रह के लिए उपयुक्त मुफ्त योजनाएँ काफी हो सकती हैं। बड़ी library के लिए यही architecture निजी hosting या object storage पर ले जाया जा सकता है। मूल सिद्धांत वही रहता है, भले ही storage और bandwidth की लागत बदल जाए।

यह एक तरह की स्वतंत्रता भी है: catalog किसी एक application तक सीमित नहीं रहता। पूरा सिस्टम फिर से बनाए बिना player या hosting बदली जा सकती है।

## मेरी सीख

इस प्रयोग की सबसे दिलचस्प बात खुद GitHub नहीं है। यह देखना है कि RSS जैसी पुरानी तकनीकें आधुनिक automation tools के साथ मिलकर आज भी कितनी उपयोगी हो सकती हैं।

एक manifest, XML generator और static फ़ाइलें मिलकर distribution system का बड़ा हिस्सा बना सकती हैं। हर समस्या के लिए API बनाने की जरूरत नहीं।

और यही उस तरह का ज्ञान है जिसे मैं खुशी से मुफ्त साझा करता हूँ: विचार और architecture के फैसले, ताकि दूसरे लोग उन्हें अपने प्रोजेक्ट में फिर से इस्तेमाल कर सकें।
