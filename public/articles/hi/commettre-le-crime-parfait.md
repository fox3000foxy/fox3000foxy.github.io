---
title: "परफ़ेक्ट क्राइम कैसे करें (भगवान के लिए अपने commits साइन कीजिए)"
description: "GitHub पर तोड़फोड़, किसी और के नाम से commit और दस साल के करियर पर सवाल: signed commits क्यों ज़रूरी हैं।"
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "3WqvpeFrT+fbtS+ehaltyKecHnAUTR040PL/BtW0Di5BW8k1F0GwmfJnGzpYP35jNMeAXdhq11y5Ao4Mx4wAfA=="
---

ज़रा कल्पना कीजिए। आप पिछले दस साल से एक कंपनी में काम कर रहे हैं। उसका पूरा सोर्स कोड GitHub पर है। प्राइवेट रिपॉज़िटरी, सही permissions, CI, tests और production deployment workflows। सुरक्षा की कोई कमी नहीं दिखती। मुख्य branch `main` कहलाती है या `master`? छोड़िए, उससे फ़र्क ही क्या पड़ता है।

शुक्रवार शाम पाँच बजे। आप IDE बंद करते हैं और घर चले जाते हैं। आखिरकार वीकेंड!

रात 9:43 पर फ़ोन बजता है। बॉस का कॉल है।

“Production डाउन है! Customers कुछ भी नहीं खोल पा रहे! तुमने ये क्या कर दिया?”

आप GitHub खोलते हैं। मुख्य repository **खाली** है। न कोड, न tests, न documentation। बस production में deploy करने वाला workflow बचा है।

आखिरी commit खोलते हैं। **आपकी तस्वीर। आपका नाम। आपका ईमेल।**

क्या बकवास?! आप तो घर पर थे। ऑफिस का लैपटॉप बंद था। आपने कुछ push नहीं किया। पेज refresh करते हैं। वही नाम फिर दिखाई देता है।

दस साल तक जिस infrastructure को बनाया, उसी को मिटाने के मामले में अब आप सबसे बड़े संदिग्ध हैं।

## एक अजीब-सा workflow

GitHub Actions की history में outage से ठीक पहले चला एक scheduled workflow दिखता है। उसका YAML अब repository में नहीं है, लेकिन run history और logs अपनी retention अवधि तक मिल सकते हैं।

Logs में Git की विनाशकारी गतिविधियाँ हैं: नई history, मुख्य branch को बदलना और सिर्फ deployment workflow छोड़ना। फिर आपको `git config user.name` और `git config user.email` दिखते हैं। उनमें **आपका** नाम और ईमेल भरा हुआ है। किसी बाहरी सर्वर से script भी मँगाई गई है।

अब समझ आ गया कि हुआ कैसे। लेकिन किया किसने? कुछ audit events उपलब्ध नहीं हैं, और branch history फिर से लिखी जा चुकी है। बॉस जवाब माँग रहा है। आपके पास जवाब नहीं।

## चार साल पहले

मान लीजिए उस पुराने कर्मचारी का नाम **फ़िलिप** था। आदमी ठीक था, बस सुबह कभी देर से आता और कॉफी ब्रेक कुछ लंबा खींच देता। महामारी के दौरान कंपनी खर्च घटा रही थी। हमारी काल्पनिक कहानी में management ने इन्हीं छोटी बातों का बहाना बनाकर उसे कम खर्च में निकालने की कोशिश की।

फ़िलिप को एक महीने का notice मिला। उस दौरान उसके पास महत्वपूर्ण systems के access बने रहे। वह गुस्से में था, बेरोज़गारी से डर रहा था और उसे लगा कंपनी ने धोखा दिया।

उसने कोई नाटकीय विदाई संदेश नहीं लिखा। चुपचाप automation में एक ऐसा sabotage छोड़ गया जो आगे चलकर सक्रिय होने वाला था। फिर नौकरी छोड़ दी।

चार साल बीत गए। लोग बदले, dependencies बदलीं, workflows पुराने होते गए। किसी ने उस कोने की गहराई से जाँच नहीं की। फिर एक शुक्रवार रात वह जाल सक्रिय हो गया। Commit पर फ़िलिप का नाम नहीं था।

**आपका नाम था।**

यह कहानी काल्पनिक है, पर Git की यह कमज़ोरी वास्तविक है।

## Git को नहीं पता कि आप कौन हैं

हर commit में `author` और `committer` नाम के fields होते हैं। ये **दावे** हैं, सत्यापित पहचान नहीं। Commit बनाने वाला व्यक्ति इनमें कोई भी नाम या ईमेल भर सकता है। GitHub ईमेल से किसी account को जोड़कर उसकी profile picture दिखा सकता है। इससे यह साबित नहीं होता कि उसी व्यक्ति ने कोड लिखा या push किया।

Push किसी user account, PAT, GitHub App, deploy key या workflow के `GITHUB_TOKEN` से authenticate हो सकता है। Audit logs सुराग दे सकते हैं, लेकिन उनसे हमेशा असली इंसान की पहचान साबित नहीं होती।

और हाँ, two-factor authentication आपके GitHub login को सुरक्षित बनाती है। वह commit के `author` और `committer` fields की सच्चाई की गारंटी नहीं देती।

## सबूत घटते हैं, शक बना रहता है

कंपनी GitHub से संपर्क करती है। कुछ logs बचे हो सकते हैं, कुछ की retention अवधि खत्म हो चुकी होगी। Account हटाने या GDPR के तहत डेटा मिटाने का अनुरोध करने से सभी सबूत अपने आप नहीं मिटते; कानूनी दावों के लिए अपवाद हैं। फिर भी चार साल बाद पूरी घटना को प्रमाण सहित जोड़ पाना मुश्किल हो सकता है।

आपके access बंद हो जाते हैं। सहकर्मी दूर रहने लगते हैं। वकील शामिल होते हैं। अब आपको उन लोगों को समझाना पड़ता है जिन्होंने कभी Git नहीं चलाया कि profile picture कोई forensic proof नहीं है।

**सिर्फ ऐसे commit attribution के आधार पर आपराधिक दोषसिद्धि नहीं होनी चाहिए।** निर्दोष माने जाने का अधिकार और ठोस सबूत ज़रूरी हैं। लेकिन करियर, पैसे और दस साल का भरोसा जाँच खत्म होने से पहले ही टूट सकता है।

## बचाव का एक तरीका: commits साइन करें

Git में GPG, SSH और X.509 (S/MIME) signatures का समर्थन है। Signed commit में content और metadata से जुड़ा cryptographic प्रमाण होता है जिसे निजी कुंजी से बनाया जाता है। GitHub जाँच के बाद `Verified` दिखा सकता है।

कोई आपका नाम और ईमेल कॉपी कर सकता है। लेकिन private key के बिना **आपकी वैध signature** नहीं बना सकता।

अलग SSH signing key बनाने के लिए:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

`~/.ssh/git_signing.pub` को GitHub के **SSH and GPG keys** में **Signing Key** के रूप में जोड़ें, फिर:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

GPG भी इस्तेमाल कर सकते हैं। Public key GitHub में जोड़कर Git configure करें:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

Private keys को सुरक्षित रखें; चोरी या compromise होने पर revoke करें।

## Push से पहले unsigned commits रोकें

Git का `pre-push` hook बाहर भेजे जाने वाले commits की जाँच कर सकता है:

```bash
git verify-commit COMMIT_HASH
```

स्थानीय SSH signature verification के लिए allowed signers file सेट करें:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

लेकिन local hooks को bypass किया जा सकता है। असली enforcement **server पर** होनी चाहिए। GitHub branch protection या rulesets में **Require signed commits** चालू करें। साथ ही pull request reviews, `CODEOWNERS`, force-push रोकना, न्यूनतम `GITHUB_TOKEN` permissions, अलग audit-log storage और जाँचे हुए backups ज़रूरी हैं। Admin और apps को दी गई छूट भी जाँचें।

## Verified का मतलब बेगुनाह नहीं

Signature यह साबित करती है कि किसी key ने commit साइन किया था। यह नहीं कि keyboard पर कौन बैठा था या बदलाव सुरक्षित था। Key चुराई जा सकती है, automation compromise हो सकती है।

Signatures हमारी कहानी में identity spoofing कठिन बनातीं। **वे अकेले sabotage नहीं रोक सकती थीं।** उसके लिए workflows की audit और permissions की सीमाएँ भी चाहिए थीं।

## सबक

कंपनियाँ: स्क्रीन पर दिखी पहचान को साबित पहचान मत मानिए। Branches, workflows, logs और backups सुरक्षित रखिए।

Developers: अपने काम को साइन कीजिए और keys बचाइए। अपनी GitHub तस्वीर को अपने खिलाफ़ आरोप मत बनने दीजिए।

Git hash किसी object की integrity बताता है, **लेखक की असली पहचान नहीं**।

नाम सबूत नहीं। ईमेल सबूत नहीं। अवतार सबूत नहीं।

**इसलिए, भगवान के लिए, अपने commits साइन कीजिए।**
