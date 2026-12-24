// Left alone, a model reads the numbers back. A roast needs one sideways idea, so each kind of fact brings a few,
// said the way people say them. Sarvam 105B builds the roast around one: the scene, the numbers, the worry, the cap.
// In a Hindi voice "app" is heard as "आप", so it is always "food app" or the shop's own name.
// {slots} are filled by code from that person's own facts. None names a man or a woman, so they fit anyone.
// Each is { joke, worry, cap }: the picture, how the yearly line can end in it, and how the cap can call back to it.
export const IDEAS = {
  hinglish: {
    spread: [
      {
        joke: '{fun} उड़ाए। कोई एक आदत होती तो छूट जाती। तूने तो पूरा बाज़ार पकड़ रखा है।',
        worry: 'Loyalty किसी से नहीं, खर्चा सबपे।',
        cap: 'इस बार किसी एक को तो छोड़।',
      },
    ],
    shopping: [
      {
        joke: '{orders} online orders. Courier वाला अब bell नहीं बजाता। सीधा तेरा नाम पुकारता है।',
        worry: 'अलमारी भर गई, dialogue वही: "पहनने को कुछ है ही नहीं।"',
        cap: 'इस बार अलमारी खोल, phone नहीं।',
      },
      {
        joke: '{total} की online shopping. Cart कभी खाली नहीं होता, account हो जाता है।',
        worry: 'Discount में इतना बचाया, कि कुछ बचा ही नहीं।',
        cap: 'Sale ख़त्म हो जाएगी। होने दे।',
      },
    ],
    late: [
      {
        joke: '{clock}. उस वक़्त दुनिया में कोई तुझे message नहीं करता। सिर्फ़ {shop} बताता है कि order निकल चुका है।',
        worry: 'इतने में तूने बस notifications खरीदे हैं।',
        cap: '{shop} को भी सोने दे।',
      },
      {
        joke: '{clock}. Restaurant वाले बर्तन धो चुके थे, gas बंद थी। फिर screen पे तेरा नाम आया। किसी ने कुछ नहीं कहा, बस gas वापस on कर दी।',
        worry: 'किसी और का चूल्हा इसी से जलता है।',
        cap: 'Gas बंद है, तो बंद रहने दे।',
      },
      {
        joke: '{clock}. ये भूख नहीं थी। भूख map पे rider को zoom करके नहीं देखती।',
        worry: 'इतने में rider नहीं, पूरा map आ जाता।',
        cap: 'Map बंद, आँखें बंद।',
      },
      {
        joke: '{clock}. उस वक़्त तेरे लिए बस एक इंसान जाग रहा था। और उसे भी इसके पैसे मिलते हैं।',
        worry: 'नींद तेरी उड़ी, घर उनका बना।',
        cap: 'उसे भी सोने दे।',
      },
    ],
    saving: [
      {
        joke: 'खाना {food}. Investment {saved}. ये investment नहीं है। ये खुद को लिखा हुआ माफ़ीनामा है।',
        worry: 'इतना बड़ा माफ़ीनामा कोई bank नहीं लेता।',
        cap: 'इस बार sorry मत लिखना, बचा लेना।',
      },
      {
        joke: 'खाना {food}. Investment {saved}. इतना तो लोग tip में छोड़ देते हैं।',
        worry: 'और तेरा future अब भी tip पे चल रहा है।',
        cap: 'इस बार tip खुद को देना।',
      },
      {
        joke: '{food}. Invest तो तूने जमकर किया है, बस food app में। Returns उनके founder को मिल रहे हैं।',
        worry: 'उनका IPO तेरी जेब से निकल रहा है।',
        cap: 'Founder को थोड़ा struggle करने दे।',
      },
      {
        joke: '{sip} {saved}. नाम सही है, SIP. Investment का बस एक sip, बाकी पूरा खाना।',
        worry: 'Retirement पे भी बस एक sip ही मिलेगा।',
        cap: 'इस बार sip बड़ा, plate छोटी।',
      },
    ],
    burst: [
      {
        joke: '{burst} orders. आख़िरी order तक watchman ने register में लिखना बंद कर दिया। बस ऊपर तेरी खिड़की को देखा।',
        worry: 'इतने में तो watchman अपना flat ले लेता।',
        cap: 'Register में इस बार तेरा नाम आए, बाहर जाते हुए।',
      },
      {
        joke: '{least} के order के लिए एक इंसान ने helmet पहना, signal पे रुका, सीढ़ियाँ चढ़ा। फिर मुस्कुराकर पकड़ा दिया। उसे सब पता था।',
        worry: 'ये सामान का नहीं, न उठने का bill है।',
        cap: 'Helmet नहीं, इस बार चप्पल पहन।',
      },
      {
        joke: '{burst} orders. तेरे पास shopping list नहीं है। चीज़ें एक-एक करके याद आती हैं, और हर याद के लिए एक rider निकलता है।',
        worry: 'ये तेरी याददाश्त का किराया है।',
        cap: 'पहले list लिख। Paper free है।',
      },
      {
        joke: '{burst} orders. आख़िरी वाले पे rider को map नहीं चाहिए था। उसने बस पूछा, "अब क्या रह गया?"',
        worry: 'अब बस एक ही चीज़ रह गई है, पैसे।',
        cap: 'कुछ रह गया? रहने दे।',
      },
    ],
    gym: [
      {
        joke: '{fee} gym को। उस दिन exercise सिर्फ़ delivery वाले की हुई।',
        worry: 'Fit वो हो रहा है, bill तेरा है।',
        cap: 'इस बार सीढ़ियाँ तू उतर।',
      },
      {
        joke: '{fee}. तूने membership नहीं खरीदी। "कल से पक्का" की receipt खरीदी है।',
        worry: '"कल से" इतने में पड़ता है।',
        cap: 'और ये "कल से" नहीं, आज से।',
      },
      {
        joke: '{fee}. पैसे gym को मिले, इंसान food app को।',
        worry: 'Gym को तेरा नाम याद है, शक्ल नहीं।',
        cap: 'इस बार इंसान भी भेज देना।',
      },
    ],
    salary: [
      {
        joke: '{share}. Salary तेरे account में रहने नहीं आई थी। बस train बदल रही थी।',
        worry: 'इतना पैसा तेरे account से बस गुज़रता है।',
        cap: 'इस बार salary को थोड़ा रुकने दे।',
      },
      {
        joke: '{share}. शुरू के दिन राजा। उसके बाद philosophy: "पैसा ही सब कुछ नहीं होता।"',
        worry: 'फिर भी सब कुछ इसी से मँगाया।',
        cap: 'इस बार राजा कम, महीना लंबा।',
      },
      {
        joke: '{share}. "Credited" वाला message पूरा पढ़ा भी नहीं था, "debited" वाले line लगाकर खड़े थे।',
        worry: 'और वो line अब भी लगी हुई है।',
        cap: 'इस बार line में तू सबसे आगे।',
      },
    ],
    cashback: [
      {
        joke: '{fun} उड़ाए। {back} cashback आया। वो message देखकर एक second के लिए तुझे लगा, "smart हूँ मैं"। इतने पैसों में तूने वही एक second खरीदा है।',
        worry: 'एक second काफ़ी महँगा पड़ा।',
        cap: 'Smart लगना नहीं है, होना है।',
      },
      {
        joke: '{fun} उड़ाए। {back} cashback आया। बच्चे के हाथ में toffee पकड़ाते हैं ना, ताकि bill पे ध्यान न जाए? ये वही toffee है।',
        worry: 'Toffee ख़त्म, bill चालू।',
        cap: 'इस बार toffee नहीं, bill देख।',
      },
    ],
    regular: [
      {
        joke: '{shop}, {days} दिन। इतनी attendance तूने ज़िंदगी में और कहीं नहीं दी।',
        worry: 'बाकी हर जगह तू absent.',
        cap: 'इस बार थोड़ी छुट्टी मार।',
      },
      {
        joke: '{shop}, {days} दिन। एक दिन तू न दिखे, तो दुकान वाला ढूँढने निकल पड़ेगा।',
        worry: 'इतना पैसा गायब होता है, उसे कोई नहीं ढूँढता।',
        cap: 'दुकान वाला पूछे, तो बोलना busy हूँ।',
      },
      {
        joke: '{shop}, {days} दिन। वहाँ कोई order नहीं पूछता। तुझे मोड़ पे देखते ही काम शुरू हो जाता है।',
        worry: 'Loyalty तेरी, मकान उनका।',
        cap: 'इस बार मोड़ से पहले मुड़ जा।',
      },
    ],
    subs: [
      {
        joke: '{subs} subscriptions. इतने सारे apps, फिर भी dialogue वही: "देखने को कुछ है ही नहीं।"',
        worry: 'असली series तो तेरा statement है।',
        cap: 'इस बार statement देख, उसमें twist है।',
      },
      {
        joke: '{subs} subscriptions. तेरी ज़िंदगी में बस यही एक चीज़ है जो हर महीने time पे होती है।',
        worry: 'बाकी सब "अगले महीने से"।',
        cap: 'ये वाला "अगले महीने" सच में है।',
      },
    ],
    food: [
      {
        joke: '{orders} orders. Food app अब ये नहीं पूछता कि क्या चाहिए। बस पूछता है, "वही?"',
        worry: 'और जवाब हर बार "वही" था।',
        cap: 'इस बार food app पूछे "वही?", तो बोल, "नहीं।"',
      },
      {
        joke: '{orders} orders. तेरे घर में kitchen नहीं है। वो packet खोलने का कमरा है।',
        worry: 'Rent पूरा जाता है, gas अब भी नई है।',
        cap: 'Gas on करके देख, काटती नहीं।',
      },
      {
        joke: '{orders} orders. Rider को पता है तेरी कौन सी bell चलती है। पड़ोसी को तेरा नाम तक नहीं पता।',
        worry: 'पड़ोसी से दोस्ती free थी।',
        cap: 'इस बार bell पड़ोसी की बजा।',
      },
    ],
    weekend: [
      {
        joke: 'Weekday {wd}. Weekend का एक दिन {we}. पूरे हफ़्ते एक समझदार इंसान। Weekend आते ही वो इंसान छुट्टी पे चला जाता है।',
        worry: 'समझदारी की weekend पे duty नहीं लगती।',
        cap: 'इस बार उसकी छुट्टी cancel.',
      },
      {
        joke: 'Weekday {wd}. Weekend का एक दिन {we}. पूरे हफ़्ते का भाषण: "अब से control." Weekend उसी भाषण का bill भेजता है।',
        worry: 'भाषण free था, weekend नहीं।',
        cap: 'इस बार भाषण छोटा रख।',
      },
    ],
    cabs: [
      {
        joke: '{least} की ride. उसके लिए भी captain आया, phone किया, OTP माँगा, helmet दिया। इतनी इज़्ज़त तुझे और कहीं नहीं मिली।',
        worry: 'इज़्ज़त किराए पे ली है तूने।',
        cap: 'इस बार इज़्ज़त पैदल कमा।',
      },
      {
        joke: '{rides} rides. हर ride की वजह वही: "आज late हो गया।" तेरे calendar में बस "आज" ही होता है।',
        worry: 'Time भी नहीं बचा, पैसा भी नहीं।',
        cap: 'Alarm free है।',
      },
    ],
    small: [
      {
        joke: '{small} payments. हर बार वही line: "बस इतना ही तो है।" Statement ने सारे "बस इतना" जोड़कर रख दिए। {total}।',
        worry: '"बस इतना" साल में इतना होता है।',
        cap: 'और इस बार सच में, बस इतना।',
      },
      {
        joke: '{small} payments. कोई एक चुभी नहीं। मच्छर भी ऐसे ही पीता है।',
        worry: 'मच्छर ने अपना घर बना लिया।',
        cap: 'इस बार हाथ उठा।',
      },
    ],
  },
  tamil: {
    spread: [
      {
        joke: '{fun} செலவு. ஒரே ஒரு பழக்கம்னா விட்டுடலாம். நீ மொத்த bazaar-ஐயும் புடிச்சு வச்சிருக்க.',
        worry: 'Loyalty யாருக்கும் இல்ல, காசு மட்டும் எல்லாருக்கும்.',
        cap: 'இந்த தடவ யாராவது ஒருத்தர விடு.',
      },
    ],
    shopping: [
      {
        joke: '{orders} online orders. Courier-காரர் இப்பல்லாம் bell அடிக்கிறதில்ல. நேரா உன் பேர சொல்லிக் கூப்பிடுறாரு.',
        worry: 'Wardrobe full. ஆனா dialogue மட்டும் "போட ஒண்ணுமே இல்ல."',
        cap: 'இந்த தடவ wardrobe-அ திற, phone-அ இல்ல.',
      },
      {
        joke: '{total} online shopping. Cart எப்பவும் காலி ஆகுறதில்ல, account தான் ஆகுது.',
        worry: 'Discount-ல அவ்ளோ save பண்ணி, save மட்டும் ஆகல.',
        cap: 'Sale முடிஞ்சிடும். முடியட்டும்.',
      },
    ],
    late: [
      {
        joke: '{clock}. அந்த நேரத்துல உனக்கு யாரும் message பண்ண மாட்டாங்க. {shop} மட்டும் தான் order கிளம்பிடுச்சுன்னு சொல்லும்.',
        worry: 'இவ்ளோ குடுத்து நீ வாங்கினது notification மட்டும் தான்.',
        cap: '{shop}-யும் தூங்கட்டும், நீயும் தூங்கு.',
      },
      {
        joke: '{clock}. Hotel-ல பாத்திரம் கழுவி, stove-அ off பண்ணியாச்சு. அப்போ screen-ல உன் பேரு வந்துச்சு. யாரும் ஒண்ணும் பேசல.. மறுபடியும் stove-அ on பண்ணாங்க.',
        worry: 'அவங்க அடுப்பு எரியுறதே உன்னால தான்.',
        cap: 'Stove off-ன்னா off தான்.',
      },
      {
        joke: '{clock}. அது பசி இல்ல. பசில யாரும் rider-அ map-ல zoom பண்ணிப் பாக்க மாட்டாங்க.',
        worry: 'அந்த காசுக்கு rider இல்ல, map-ஏ வாங்கிருக்கலாம்.',
        cap: 'Map-அ மூடு, கண்ணையும் மூடு.',
      },
      {
        joke: '{clock}. அந்த நேரத்துல உனக்காக முழிச்சிருந்தது ஒரே ஒரு ஆள் தான். அவருக்கும் அதுக்கு காசு குடுக்கணும்.',
        worry: 'தூக்கம் போனது உனக்கு, வீடு கட்டுறது அவங்க.',
        cap: 'அவரையாவது தூங்க விடு.',
      },
    ],
    saving: [
      {
        joke: 'சாப்பாடு {food}. Investment {saved}. அது investment இல்ல. உனக்கு நீயே எழுதிக்கிட்ட மன்னிப்புக் கடிதம்.',
        worry: 'இவ்ளோ பெரிய மன்னிப்ப எந்த bank-உம் ஏத்துக்காது.',
        cap: 'இந்த தடவ sorry வேணாம், save பண்ணு.',
      },
      {
        joke: 'சாப்பாடு {food}. Investment {saved}. அவ்ளோ காச மத்தவங்க tip-ஆ வச்சுட்டுப் போவாங்க.',
        worry: 'உன் future இன்னும் tip-ல தான் ஓடுது.',
        cap: 'இந்த தடவ tip-அ உனக்கு வை.',
      },
      {
        joke: '{food}. நீ நல்லா தான் invest பண்ணிருக்க.. ஆனா food app-ல. Returns எல்லாம் அவங்க founder-க்கு.',
        worry: 'அவங்க IPO உன் pocket-ல இருந்து தான் வருது.',
        cap: 'Founder கொஞ்சம் கஷ்டப்படட்டும்.',
      },
      {
        joke: '{sip} {saved}. SIP-ன்னு பேரு சரியா தான் இருக்கு. ஒரு sip மட்டும் investment, மீதி எல்லாம் சாப்பாடு.',
        worry: 'Retirement-க்கும் ஒரு sip தான் மிஞ்சும்.',
        cap: 'இந்த தடவ sip பெருசு, plate சின்னது.',
      },
    ],
    burst: [
      {
        joke: '{burst} orders. கடைசி order வர்றப்போ watchman register எழுதுறதையே விட்டுட்டாரு. சும்மா மேல உன் ஜன்னல பாத்தாரு.',
        worry: 'அந்த காசுக்கு watchman-ஏ flat வாங்கிருப்பாரு.',
        cap: 'Register-ல இந்த தடவ உன் பேரு வரட்டும், வெளிய போனதுக்கு.',
      },
      {
        joke: '{least} order. அந்த சின்ன order-க்கு ஒரு ஆள் helmet போட்டு, signal-ல நின்னு, படி ஏறி வந்தாரு. சிரிச்சுக்கிட்டே குடுத்தாரு. அவருக்கு எல்லாம் தெரியும்.',
        worry: 'இது பொருளுக்கு bill இல்ல, எந்திரிக்காததுக்கு bill.',
        cap: 'Helmet வேணாம், செருப்ப மாட்டிக்கிட்டு நீயே போ.',
      },
      {
        joke: '{burst} orders. உன்கிட்ட shopping list இல்ல. ஒவ்வொண்ணா தான் ஞாபகம் வருது.. ஒவ்வொரு ஞாபகத்துக்கும் ஒரு rider.',
        worry: 'உன் ஞாபக சக்திக்கு வாடகை இது.',
        cap: 'மொதல்ல list எழுது. Paper free தான்.',
      },
      {
        joke: '{burst} orders. கடைசி தடவை rider-க்கு map தேவைப்படல. "இப்போ என்ன மறந்துட்ட?"-ன்னு மட்டும் கேட்டாரு.',
        worry: 'இப்போ மறந்தது ஒண்ணே ஒண்ணு தான்.. காசு.',
        cap: 'ஏதாவது மறந்துட்டியா? பரவால்ல, விடு.',
      },
    ],
    gym: [
      {
        joke: '{fee} gym-க்கு. அன்னைக்கு exercise பண்ணது ஒரே ஒரு ஆள் தான்.. delivery rider.',
        worry: 'Fit ஆகுறது அவரு, bill மட்டும் உனக்கு.',
        cap: 'இந்த தடவ படி நீ இறங்கு.',
      },
      {
        joke: '{fee}. நீ membership வாங்கல. "நாளைல இருந்து கண்டிப்பா"-க்கு receipt வாங்கிருக்க.',
        worry: '"நாளைல இருந்து"-க்கு இது தான் விலை.',
        cap: 'இது நாளைல இருந்து இல்ல, இன்னைல இருந்து.',
      },
      {
        joke: '{fee}. காசு gym-க்கு, ஆள் food app-க்கு.',
        worry: 'Gym-க்கு உன் பேரு தெரியும், முகம் தெரியாது.',
        cap: 'இந்த தடவ ஆளையும் அனுப்பு.',
      },
    ],
    salary: [
      {
        joke: '{share}. சம்பளம் உன் account-ல தங்க வரல. Train மாற வந்துச்சு.',
        worry: 'இவ்ளோ காசு உன் account வழியா சும்மா கடந்து போகுது.',
        cap: 'இந்த தடவ சம்பளத்த கொஞ்சம் உக்கார சொல்லு.',
      },
      {
        joke: '{share}. மொதல்ல ராஜா வாழ்க்கை. அப்புறம் தத்துவம்: "பணம் மட்டுமே வாழ்க்கை இல்ல."',
        worry: 'ஆனா எல்லாத்தையும் அந்த பணத்துல தான் வாங்கின.',
        cap: 'ராஜா வாழ்க்கை கம்மி, மாசம் நீளம்.',
      },
      {
        joke: '{share}. "Credited" message-அ படிச்சு முடிக்கல.. அதுக்குள்ள "debited" எல்லாம் வரிசைல நிக்குது.',
        worry: 'அந்த வரிசை இன்னும் முடியல.',
        cap: 'இந்த தடவ வரிசைல நீ மொதல்ல நில்லு.',
      },
    ],
    cashback: [
      {
        joke: '{fun} செலவு. {back} cashback. அந்த message பாத்து ஒரு second "நான் smart"-ன்னு நெனச்ச பாரு.. அந்த ஒரு second-க்கு தான் இவ்ளோ செலவு.',
        worry: 'ஒரு second ரொம்ப costly.',
        cap: 'Smart-ன்னு நெனைக்காத, smart-ஆ இரு.',
      },
      {
        joke: '{fun} செலவு. {back} cashback. குழந்தை bill-அ பாக்கக் கூடாதுன்னு கைல மிட்டாய் குடுப்பாங்கள்ல.. அதே மிட்டாய் தான் இது.',
        worry: 'மிட்டாய் முடிஞ்சு போச்சு, bill முடியல.',
        cap: 'இந்த தடவ மிட்டாய் வேணாம், bill-அ பாரு.',
      },
    ],
    regular: [
      {
        joke: '{shop}, {days} நாள். இவ்ளோ attendance நீ வாழ்க்கைல வேற எங்கயும் குடுத்ததில்ல.',
        worry: 'மத்த எல்லா இடத்துலயும் நீ absent.',
        cap: 'இந்த தடவ கொஞ்சம் leave போடு.',
      },
      {
        joke: '{shop}, {days} நாள். ஒரு நாள் நீ வரலன்னா கடைக்காரர் ஆள் அனுப்பித் தேடுவாரு.',
        worry: 'இவ்ளோ காசு காணாம போகுது, அத யாரும் தேடல.',
        cap: 'கடைக்காரர் கேட்டா busy-ன்னு சொல்லு.',
      },
      {
        joke: '{shop}, {days} நாள். அங்க யாரும் order கேக்குறதில்ல. நீ தெரு முனைல திரும்பும்போதே ஆரம்பிச்சிடுவாங்க.',
        worry: 'விசுவாசம் உன்னது, வீடு அவங்களது.',
        cap: 'இந்த தடவ முனைக்கு முன்னாடியே திரும்பு.',
      },
    ],
    subs: [
      {
        joke: '{subs} subscriptions. இத்தன app.. ஆனா dialogue ஒண்ணு தான்: "பாக்க ஒண்ணுமே இல்ல."',
        worry: 'உண்மையான series உன் statement தான்.',
        cap: 'இந்த தடவ statement-அ பாரு, செம twist இருக்கு.',
      },
      {
        joke: '{subs} subscriptions. உன் வாழ்க்கைல மாசா மாசம் சரியான நேரத்துக்கு நடக்குறது இது மட்டும் தான்.',
        worry: 'மீதி எல்லாம் "அடுத்த மாசத்துல இருந்து".',
        cap: 'இந்த "அடுத்த மாசம்" நெஜம்.',
      },
    ],
    food: [
      {
        joke: '{orders} orders. App இப்பல்லாம் "என்ன வேணும்"-ன்னு கேக்குறதில்ல. "அதே தானா?"-ன்னு தான் கேக்குது.',
        worry: 'ஒவ்வொரு தடவையும் பதில் "அதே" தான்.',
        cap: 'இந்த தடவ "அதே தானா?"-ன்னு கேட்டா "இல்ல"-ன்னு சொல்லு.',
      },
      {
        joke: '{orders} orders. உன் வீட்ல இருக்குறது kitchen இல்ல. Parcel பிரிக்கிற room.',
        worry: 'வாடகை குடுக்குற, ஆனா stove இன்னும் புதுசு.',
        cap: 'Stove-அ on பண்ணிப் பாரு, கடிக்காது.',
      },
      {
        joke: '{orders} orders. எந்த bell வேலை செய்யும்னு rider-க்குத் தெரியும். பக்கத்து வீட்டுக்கு உன் பேரே தெரியாது.',
        worry: 'பக்கத்து வீட்டு friendship free தான்.',
        cap: 'இந்த தடவ அவங்க bell-அ அடி.',
      },
    ],
    weekend: [
      {
        joke: 'Weekday {wd}. Weekend-ல ஒரு நாள் {we}. வாரம் பூரா பொறுப்பான ஆள். Weekend வந்தா அந்த ஆள் leave-ல போயிடுறாரு.',
        worry: 'பொறுப்புக்கு weekend-ல duty கிடையாது.',
        cap: 'இந்த தடவ அந்த leave cancel.',
      },
      {
        joke: 'Weekday {wd}. Weekend-ல ஒரு நாள் {we}. வாரம் பூரா "இனிமே control"-ன்னு speech. அந்த speech-க்கு weekend bill அனுப்புது.',
        worry: 'Speech free, weekend free இல்ல.',
        cap: 'இந்த தடவ speech-அ சின்னதா வை.',
      },
    ],
    cabs: [
      {
        joke: '{least} ride. அந்த சின்ன ride-க்கும் captain வந்து, phone பண்ணி, OTP கேட்டு, helmet குடுத்தாரு. இவ்ளோ மரியாதை உனக்கு வேற எங்கயும் கிடைச்சதில்ல.',
        worry: 'மரியாதைய வாடகைக்கு எடுத்திருக்க.',
        cap: 'இந்த தடவ மரியாதைய நடந்து சம்பாதி.',
      },
      {
        joke: '{rides} rides. ஒவ்வொரு ride-க்கும் அதே காரணம்: "இன்னைக்கு late ஆயிடுச்சு." உன் calendar-ல "இன்னைக்கு" மட்டும் தான் இருக்கு.',
        worry: 'Time-உம் மிஞ்சல, காசும் மிஞ்சல.',
        cap: 'Alarm free தான்.',
      },
    ],
    small: [
      {
        joke: '{small} payments. ஒவ்வொரு தடவையும் அதே dialogue: "இவ்ளோ தானே." Statement எல்லா "இவ்ளோ தானே"-வையும் கூட்டி வச்சிருக்கு. {total}.',
        worry: '"இவ்ளோ தானே", வருஷத்துக்கு இவ்ளோ.',
        cap: 'இந்த தடவ நெஜமாவே இவ்ளோ தான்.',
      },
      {
        joke: '{small} payments. எதுவுமே வலிக்கல.. கொசுவும் அப்படி தான் குடிக்கும்.',
        worry: 'கொசு வீடே கட்டிடுச்சு.',
        cap: 'இந்த தடவ கைய தூக்கு.',
      },
    ],
  },
};
