// Mawazo in Kiswahili. The "Kiswahili" button on the landing page switches the whole site; the choice is remembered on this device.
// Every page loads this file. It swaps the site's English words for Kiswahili ones (text, placeholders, tooltips and screen-reader
// labels) and keeps doing it for anything the page writes later, like search messages. The English is kept, so "English" switches back.
// Names and words people typed (wazo names, usernames, search words) are never translated.
(function () {
  var KEY = 'mawazo-lang';
  var norm = function (s) { return String(s).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(); };

  var PAIRS = [
    // ---- on every page
    ['Profile', 'Profile'], ['Shuffle', 'Changanya'], ['Reshuffle', 'Changanya upya'], ['Back', 'Rudi'],
    ['Dark mode', 'Hali ya giza'], ['About Mawazo', 'Kuhusu Mawazo'], ['Privacy Policy', 'Sera ya Faragha'],
    ['Kiswahili', 'English'], ['Add wazo', 'Ongeza wazo'], ['Remove', 'Ondoa'], ['Upload', 'Pakia'], ['Enter', 'Ingiza'], ['Next', 'Endelea'], ['Mawazo \u2014 Board', 'Mawazo \u2014 Ubao'],
    ['Mawazo, main page', 'Mawazo, ukurasa mkuu'], ['Mawazo, back to the main page', 'Mawazo, rudi kwenye ukurasa mkuu'],
    ['Close', 'Funga'], ['View', 'Tazama'], ['Copy', 'Nakili'], ['Copied', 'Imenakiliwa'],

    // ---- landing page
    ['To alleviate creative blocks', 'Kupunguza vikwazo vya ubunifu'],
    ['What are you thinking?', 'Unafikiria nini?'],
    ['Scan an image to find similar ideas', 'Skani picha ili kupata mawazo yanayofanana'],
    ['Download Mawazo', 'Download Mawazo yako'],
    ['A little orb for your Mac desktop. Say “hey Mawazo” or type, and it brings your ideas here. Works on any Mac with Apple Silicon, with nothing else to install. Paste this into Terminal:',
      'Kiorbu kidogo cha eneo-kazi la Mac yako. Sema “hey Mawazo” au andika, nayo italeta mawazo yako hapa. Inafanya kazi kwenye Mac yoyote yenye Apple Silicon, bila kuhitaji kusakinisha kitu kingine. Bandika hii kwenye Terminal:'],
    ['Finding images', 'Inatafuta picha'], ['Loading more', 'Inapakia zaidi'], ['Loading results', 'Inapakia matokeo'],
    ["Couldn't scan that image. Try a different one, or type your idea.", 'Haikuweza kuskani picha hiyo. Jaribu nyingine, au andika wazo lako.'],
    ['Forget what this device has learned', 'Sahau kile kifaa hiki kilichojifunza'], ['forget', 'sahau'],
    ['Loading the scanner… the first time takes a minute. Your image stays on your device.', 'Inapakia skana… mara ya kwanza huchukua dakika moja. Picha yako inabaki kwenye kifaa chako.'],
    ['Looking at your image…', 'Inaangalia picha yako…'],
    ['Select the line and copy it', 'Chagua mstari huo na uunakili'],
    ['Trending', 'Zinazovuma'], ['Your taste', 'Ladha yako'],

    // ---- board
    ['+ Add photos', '+ Ongeza picha'], ['Ideas board', 'Ubao wa mawazo'],
    ['Choose which wazo to save to', 'Chagua wazo la kuhifadhi'], ['Save to a wazo', 'Hifadhi kwenye wazo'], ['Save', 'Hifadhi'], ['Search', 'Tafuta'], ['Search wazos', 'Tafuta wazo'],
    ['No wazos yet. Create one to start saving ideas.', 'Hakuna wazo bado. Unda moja ili uanze kuhifadhi mawazo.'], ['Create wazo', 'Unda wazo'],
    ['Could not create that wazo', 'Imeshindwa kuunda wazo hilo'], ['Could not save here', 'Imeshindwa kuhifadhi hapa'],
    ['Could not save here (browser storage is full or blocked)', 'Imeshindwa kuhifadhi hapa (hifadhi ya kivinjari imejaa au imezuiwa)'],
    ["Couldn't copy the photo here", 'Imeshindwa kunakili picha hapa'], ["Couldn't tell what is in that part", 'Imeshindwa kutambua kilichomo katika sehemu hiyo'],
    ['Link copied', 'Kiungo kimenakiliwa'], ['Photo copied', 'Picha imenakiliwa'],
    ['Loading the scanner…', 'Inapakia skana…'], ['Looking at this part…', 'Inaangalia sehemu hii…'],
    ['My photo', 'Picha yangu'], ['Pasted link', 'Kiungo kilichobandikwa'],
    ['No images found. Try different words.', 'Hakuna picha zilizopatikana. Jaribu maneno mengine.'],
    ['Nothing here yet. Tap "+ Add photos" to upload from your computer, or press + on any image in your results to save it.',
      'Hakuna kitu hapa bado. Gusa "+ Ongeza picha" ili kupakia kutoka kwenye kompyuta yako, au bonyeza + kwenye picha yoyote katika matokeo yako ili kuihifadhi.'],
    ['Nothing in this wazo yet. On your profile, tap the ⋯ button on it to add photos, or save ideas from the board with +.',
      'Hakuna kitu katika wazo hili bado. Kwenye wasifu wako, gusa kitufe cha ⋯ juu yake ili kuongeza picha, au hifadhi mawazo kutoka ubaoni kwa +.'],
    ['Remove from this wazo', 'Ondoa kwenye wazo hili'], ['Save this idea', 'Hifadhi wazo hili'],
    ['Selected area. Arrow keys move it, shift and arrow keys resize it.', 'Eneo lililochaguliwa. Vitufe vya mshale husogeza, shift na vitufe vya mshale hubadilisha ukubwa.'],
    ['Source ↗', 'Chanzo ↗'], ['Shared by a Mawazo member', 'Imeshirikiwa na mwanachama wa Mawazo'],
    ['That picture is already in this wazo', 'Picha hiyo tayari ipo katika wazo hili'], ['That wazo is full', 'Wazo hilo limejaa'], ['This wazo is full', 'Wazo hili limejaa'], ['This wazo is full.', 'Wazo hili limejaa.'],
    ["That's everything for this search.", 'Hiyo ndiyo yote kwa utafutaji huu.'], ["This wazo isn't here anymore.", 'Wazo hili halipo tena.'],
    ["Those files couldn't be read as pictures", 'Faili hizo hazikuweza kusomwa kama picha'], ["Those files couldn't be read as pictures.", 'Faili hizo hazikuweza kusomwa kama picha.'],

    // ---- profile
    ['Tap the wazo you want to delete', 'Gusa wazo unalotaka kufuta'], ['Now tap − to delete it', 'Sasa gusa − ili kulifuta'],
    ['Username', 'Jina la mtumiaji'], ['Affirmation', 'Maneno ya kujitia moyo'],
    ['Change cover photo', 'Badilisha picha ya jalada'], ['Change profile photo', 'Badilisha picha ya wasifu'],
    ['Delete a wazo', 'Futa wazo'], ['Add a wazo', 'Ongeza wazo'], ['Your profile', 'Wasifu wako'],
    ['Empty wazo', 'Wazo tupu'], ['Name Wazo', 'Jina la Wazo'], ['Wazo name', 'Jina la wazo'], ['Untitled wazo', 'Wazo lisilo na jina'],
    ['Open this wazo', 'Fungua wazo hili'], ['Options', 'Chaguo'],
    ['Pick a cover from this folder', 'Chagua jalada kutoka folda hii'], ['Add photos', 'Ongeza picha'], ['Delete wazo', 'Futa wazo'],
    ['Set a cover photo', 'Weka picha ya jalada'], ['Cover photo', 'Picha ya jalada'], ['Banner', 'Bango'],
    ['Make private (add the lock)', 'Fanya binafsi (weka kufuli)'], ['Make public (remove the lock)', 'Fanya wazi (ondoa kufuli)'],
    ['Private wazo. Make it public', 'Wazo binafsi. Lifanye wazi'], ['Public wazo. Make it private', 'Wazo wazi. Lifanye binafsi'],
    ['Private: only you can see it. Tap to make it public', 'Binafsi: ni wewe tu unayeweza kuliona. Gusa ili liwe wazi'],
    ['Public: tap to make it private', 'Wazi: gusa ili liwe binafsi'],
    ['Upload from your computer', 'Pakia kutoka kwenye kompyuta yako'], ['Gradients', 'Mchanganyiko wa rangi'],
    ['From this folder', 'Kutoka kwenye folda hii'], ['From your saved ideas', 'Kutoka kwenye mawazo yako uliyohifadhi'],
    ['Nothing saved here yet.', 'Hakuna kilichohifadhiwa hapa bado.'], ['Saved idea', 'Wazo lililohifadhiwa'],

    // ---- sharing messages
    ["Couldn't scan the photo, so it was not shared.", 'Picha haikuweza kuskaniwa, kwa hivyo haikushirikiwa.'],
    ["Couldn't tell what is in the photo, so it was not shared.", 'Haikuwezekana kutambua kilichomo kwenye picha, kwa hivyo haikushirikiwa.'],
    ["Sharing isn't available right now. The wazo stays public, so try again later.", 'Kushiriki hakupatikani sasa hivi. Wazo linabaki wazi, kwa hivyo jaribu tena baadaye.'],
    ["The photo couldn't be listed for search.", 'Picha haikuweza kuorodheshwa kwenye utafutaji.'],
    ["The photo couldn't be uploaded (no connection).", 'Picha haikuweza kupakiwa (hakuna muunganisho).'],
    ["The photo couldn't be uploaded.", 'Picha haikuweza kupakiwa.'],

    // ---- playlist
    ['Playlist', 'Orodha ya nyimbo'], ['Playlist songs', 'Nyimbo za orodha'], ['+ Add music file', '+ Ongeza faili ya muziki'],
    ['Drag to move', 'Buruta kusogeza'], ['Previous song', 'Wimbo uliotangulia'], ['Next song', 'Wimbo unaofuata'], ['Play playlist', 'Cheza orodha ya nyimbo'],
    ['Stop', 'Simamisha'], ['Show playlist', 'Onyesha orodha ya nyimbo'], ['Hide playlist', 'Ficha orodha ya nyimbo'],
    ['Minimize playlist', 'Punguza orodha ya nyimbo'], ['Close playlist', 'Funga orodha ya nyimbo'], ['Open playlist', 'Fungua orodha ya nyimbo'],
    ['Search for a song', 'Tafuta wimbo'], ['Search for a song to add', 'Tafuta wimbo wa kuongeza'], ['Empty: search above', 'Tupu: tafuta juu'],
    ['Searching…', 'Inatafuta…'], ['Search needs an internet connection.', 'Utafutaji unahitaji muunganisho wa intaneti.'],
    ['No preview found', 'Hakuna onyesho la awali lililopatikana'],
    ['No songs found. Try another spelling, or add your own music file below.', 'Hakuna nyimbo zilizopatikana. Jaribu tahajia nyingine, au ongeza faili yako ya muziki hapa chini.'],
    ['The playlist is full. Remove a song first.', 'Orodha imejaa. Ondoa wimbo kwanza.'],

    // ---- About
    ['Karibu. Mimi ni Mawazo.', 'Karibu. Mimi ni Mawazo.'],
    ['means "ideas" and "thoughts" in Kiswahili. That\'s my name, and it\'s my job.', 'ni Kiswahili kwa "ideas" na "thoughts". Hilo ndilo jina langu, na ndiyo kazi yangu.'],
    ['What I do', 'Ninachofanya'],
    ["I help you get past creative blocks. Bring me a faint hunch, half an idea, or a blank page, and I'll help you shape it into something you can start on. I don't do the thinking for you. I ask, suggest, and go deep with you until your own idea shows up.",
      'Ninakusaidia kuvuka vikwazo vya ubunifu. Niletee hisia hafifu, nusu ya wazo, au ukurasa mweupe, nami nitakusaidia kulitengeneza liwe kitu unachoweza kuanza nacho. Sifikirii kwa niaba yako. Ninauliza, napendekeza, na kuzama nawe kwa kina hadi wazo lako mwenyewe litokee.'],
    ['Use me where you are', 'Nitumie popote ulipo'],
    ["Come to the website, or use me as a widget and work through an idea without opening the site at all. I'm there when the block hits.",
      'Njoo kwenye tovuti, au nitumie kama wijeti na ufanyie kazi wazo bila kufungua tovuti kabisa. Nipo pale kizuizi kinapokukumba.'],
    ["Where I'm from", 'Ninakotoka'],
    ["I speak Kiswahili with Swahili speakers. I answer in detail and suggest in detail. When a link would help, I'll share it. When you need to see an idea, I'll take you to my website to show you my visual results.",
      'Ninazungumza Kiswahili na wazungumzaji wa Kiswahili. Ninajibu kwa kina na kupendekeza kwa kina. Kiungo kikisaidia, nitakushirikisha. Unapohitaji kuona wazo, nitakupeleka kwenye tovuti yangu ikuonyeshe matokeo yangu ya kuona.'],
    ['Why I exist', 'Kwa nini nipo'],
    ["I'm here because many Africans don't have technology that centers them and their language. A Swahili version of this site and a Swahili-speaking Mawazo widget are on the way.",
      'Nipo kwa sababu Waafrika wengi hawana teknolojia inayowaweka wao na lugha yao katikati. Toleo la Kiswahili la tovuti hii na wijeti ya Mawazo inayozungumza Kiswahili vinakuja hivi karibuni.'],

    // ---- Privacy policy
    ['Privacy Policy · Mawazo', 'Sera ya Faragha · Mawazo'], ['About Mawazo · Mawazo', 'Kuhusu Mawazo · Mawazo'],
    ['Effective date: December 14, 2026', 'Tarehe ya kuanza kutumika: Desemba 14, 2026'],
    ['Mawazo is a website that helps people work through creative blocks by storing their ideas in one place. This policy explains what we collect and how we protect it.',
      'Mawazo ni tovuti inayowasaidia watu kuvuka vikwazo vya ubunifu kwa kuhifadhi mawazo yao mahali pamoja. Sera hii inaeleza tunachokusanya na jinsi tunavyokilinda.'],
    ['What we collect', 'Tunachokusanya'],
    ['Account information: your name, email address, and sign-in details.', 'Taarifa za akaunti: jina lako, anwani ya barua pepe, na taarifa za kuingia.'],
    ['Your content: the ideas, boards, images, and notes you save to your profile.', 'Maudhui yako: mawazo, mbao, picha na maelezo unayohifadhi kwenye wasifu wako.'],
    ['Scanned images: when you scan an image, it is analyzed on your device and not uploaded (the one exception is a photo you choose to share in a public wazo, below). We keep only the keywords the scan finds, on your device, to tailor your suggestions. You can clear them any time with "forget" on the home page. We also add those keywords, with no name or account attached, to an anonymous shared list that shows which styles are popular.',
      'Picha zilizoskaniwa: unaposkani picha, huchanganuliwa kwenye kifaa chako na haipakiwi popote (isipokuwa picha unayochagua kuishiriki katika wazo wazi, hapa chini). Tunahifadhi maneno muhimu tu yanayopatikana kwenye skani, kwenye kifaa chako, ili kukupendekezea mambo yanayokufaa. Unaweza kuyafuta wakati wowote kwa "sahau" kwenye ukurasa mkuu. Pia tunaongeza maneno hayo muhimu, bila jina wala akaunti, kwenye orodha ya pamoja isiyo na utambulisho inayoonyesha mitindo inayopendwa.'],
    ['Pinterest: if you connect your Pinterest account, Mawazo reads your boards and pins, read-only, so it can show them to you inside Mawazo. We never post to, change, or delete anything on your Pinterest account, and we use your Pinterest information only to show it to you.',
      'Pinterest: ukiunganisha akaunti yako ya Pinterest, Mawazo husoma mbao na pini zako, kwa kusoma tu, ili iweze kukuonyesha ndani ya Mawazo. Hatuchapishi, hatubadilishi wala hatufuti chochote kwenye akaunti yako ya Pinterest, na tunatumia taarifa zako za Pinterest kukuonyesha wewe tu.'],
    ["Playlist songs: the songs you type into your profile playlist are saved on your device. When you press play, the artist and song you typed are sent to Apple's public iTunes Search service to find a 30-second preview, and the audio plays from Apple. Your browser contacts Apple to do this, so Apple can see your IP address, as with any website you visit. We send nothing else with it.",
      'Nyimbo za orodha: nyimbo unazoandika kwenye orodha ya nyimbo ya wasifu wako huhifadhiwa kwenye kifaa chako. Unapobonyeza cheza, msanii na wimbo uliouandika hutumwa kwa huduma ya umma ya Apple iTunes Search ili kupata onyesho la awali la sekunde 30, na sauti huchezwa kutoka Apple. Kivinjari chako huwasiliana na Apple kufanya hivyo, kwa hivyo Apple inaweza kuona anwani yako ya IP, kama kwenye tovuti yoyote unayotembelea. Hatutumi kitu kingine pamoja nayo.'],
    ['Music files: if you add your own music files to the playlist, they are saved only in your browser on your device and played from there. They are never uploaded to us or anyone else.',
      'Faili za muziki: ukiongeza faili zako za muziki kwenye orodha ya nyimbo, huhifadhiwa kwenye kivinjari chako tu, kwenye kifaa chako, na huchezwa kutoka hapo. Hazipakiwi kamwe kwetu wala kwa mtu mwingine yeyote.'],
    ["Public wazos: every wazo is private by default, and nothing in it is shared until you switch it. To make a wazo public, tap the lock on it on your profile (a closed lock means private, an open lock means public); tap it again to make it private. We don't show a pop-up when you do this, so please read this section first. You can also add your own photos to any wazo; they are stored on your device. If you set a wazo to Public, the photos you add to it are described in keywords on your device and then uploaded to Mawazo's shared library, together with those keywords, so they can appear as results in other members' searches when they match. Only photos you upload to a public wazo are shared: never your profile picture, your banner, your private wazos, or ideas you saved from the board. Your name and email are not attached; members who share are identified only by a random anonymous ID. Making the wazo private, removing a photo, or deleting the wazo deletes the shared copy.",
      'Mawazo wazi: kila wazo ni binafsi kwa chaguo-msingi, na hakuna kilichomo ndani yake kinachoshirikiwa hadi utakapolibadilisha. Ili kulifanya wazo kuwa wazi, gusa kufuli lililo juu yake kwenye wasifu wako (kufuli lililofungwa linamaanisha binafsi, kufuli lililofunguliwa linamaanisha wazi); ligusa tena ili liwe binafsi. Hatuonyeshi dirisha la tahadhari unapofanya hivi, kwa hivyo tafadhali soma sehemu hii kwanza. Unaweza pia kuongeza picha zako mwenyewe kwenye wazo lolote; huhifadhiwa kwenye kifaa chako. Ukiweka wazo kuwa Wazi, picha unazoziongeza ndani yake huelezwa kwa maneno muhimu kwenye kifaa chako kisha hupakiwa kwenye maktaba ya pamoja ya Mawazo, pamoja na maneno hayo muhimu, ili ziweze kuonekana kama matokeo kwenye utafutaji wa wanachama wengine zinapolingana. Ni picha unazopakia kwenye wazo wazi tu ndizo zinazoshirikiwa: kamwe si picha yako ya wasifu, bango lako, mawazo yako binafsi, wala mawazo uliyohifadhi kutoka ubaoni. Jina lako na barua pepe havifungwi nazo; wanachama wanaoshiriki hutambuliwa tu kwa kitambulisho cha nasibu kisichojulikana. Kulifanya wazo kuwa binafsi, kuondoa picha, au kufuta wazo hufuta nakala iliyoshirikiwa.'],
    ["Saved ideas: when you press + on the board, that image's link and credit are saved in your browser under the wazo you choose, with the wazo names you type. This stays on your device and is not sent to us.",
      'Mawazo yaliyohifadhiwa: unapobonyeza + kwenye ubao, kiungo na sifa za picha hiyo huhifadhiwa kwenye kivinjari chako chini ya wazo unalochagua, pamoja na majina ya wazo unayoandika. Hii hubaki kwenye kifaa chako na haitumwi kwetu.'],
    ['Basic technical data: browser and device type, used only to keep the site running and secure.', 'Data ya msingi ya kiufundi: aina ya kivinjari na kifaa, inayotumika tu kuweka tovuti ikifanya kazi na salama.'],
    ['How we use it', 'Jinsi tunavyoitumia'],
    ['We use your information only to run Mawazo: to create your account, store your ideas in your profile, and keep the site secure. Your ideas stay with you in your stored profile and are not shown to anyone else, except a photo in a wazo you set to Public, which is shown to other members as a search result.',
      'Tunatumia taarifa zako tu kuendesha Mawazo: kuunda akaunti yako, kuhifadhi mawazo yako kwenye wasifu wako, na kuweka tovuti salama. Mawazo yako yanabaki nawe kwenye wasifu wako uliohifadhiwa na hayaonyeshwi kwa mtu mwingine yeyote, isipokuwa picha iliyo kwenye wazo ulilolifanya Wazi, ambayo huonyeshwa kwa wanachama wengine kama matokeo ya utafutaji.'],
    ["What we don't do", 'Tusichofanya'],
    ['We show no ads, and we never will.', 'Hatuonyeshi matangazo, na hatutawahi kuonyesha.'],
    ['We never share a photo unless you set its wazo to Public.', 'Hatushiriki picha kamwe isipokuwa ukiweka wazo lake kuwa Wazi.'],
    ["We don't sell or rent your information, and we only pass it to an outside party when you start something that needs it, like playing a playlist song (see above).",
      'Hatuuzi wala hatukodishi taarifa zako, na tunazipeleka kwa mtu wa nje tu unapoanzisha jambo linalozihitaji, kama kucheza wimbo wa orodha ya nyimbo (tazama hapo juu).'],
    ["We don't track you across other websites or apps.", 'Hatukufuatilii kwenye tovuti au programu nyingine.'],
    ['We use only the cookies needed to keep you signed in.', 'Tunatumia tu vidakuzi vinavyohitajika kukuweka umeingia.'],
    ['Your choices', 'Chaguo zako'],
    ['You can edit or delete any idea at any time. You can also delete your account, which removes your profile and everything saved in it. If you connected Pinterest, you can disconnect it at any time in your Pinterest account settings, and Mawazo will stop reading your boards and pins.',
      'Unaweza kuhariri au kufuta wazo lolote wakati wowote. Unaweza pia kufuta akaunti yako, jambo linaloondoa wasifu wako na kila kitu kilichohifadhiwa ndani yake. Ikiwa uliunganisha Pinterest, unaweza kuiondoa wakati wowote kwenye mipangilio ya akaunti yako ya Pinterest, na Mawazo itaacha kusoma mbao na pini zako.'],
    ['Children', 'Watoto'],
    ["Mawazo is not meant for children under 13, and we don't knowingly collect their information.", 'Mawazo haikusudiwi kwa watoto walio chini ya miaka 13, na hatukusanyi taarifa zao kwa kujua.'],
    ['Changes and contact', 'Mabadiliko na mawasiliano'],
    ['If this policy changes, we will update the date above. Questions? Email adamradhia1@gmail.com.', 'Sera hii ikibadilika, tutasasisha tarehe iliyo hapo juu. Una maswali? Tuandikie barua pepe: adamradhia1@gmail.com.']
  ];

  var D = {};
  PAIRS.forEach(function (p) { D[norm(p[0])] = p[1]; });
  var color = { private: 'binafsi', 'public': 'wazi' };

  // Messages with a name or number in them
  var RULES = [
    [/^Found: (.+)$/, function (m) { return 'Imepatikana: ' + m[1]; }],
    [/^Saved to (.+)$/, function (m) { return 'Imehifadhiwa kwenye ' + m[1]; }],
    [/^Already in (.+)$/, function (m) { return 'Tayari ipo katika ' + m[1]; }],
    [/^Create "(.+)"$/, function (m) { return 'Unda “' + m[1] + '”'; }],
    [/^(\d+) ideas?$/, function (m) { return m[1] === '1' ? 'wazo 1' : 'mawazo ' + m[1]; }],
    [/^Open: (.+)$/, function (m) { return 'Fungua: ' + m[1]; }],
    [/^Selected: (.+)$/, function (m) { return 'Imechaguliwa: ' + m[1]; }],
    [/^Similar to: (.+)$/, function (m) { return 'Inafanana na: ' + m[1]; }],
    [/^Nothing found for: (.+)$/, function (m) { return 'Hakuna kilichopatikana kwa: ' + m[1]; }],
    [/^Couldn't load images \((.*)\)\.$/, function (m) { return 'Imeshindwa kupakia picha (' + m[1] + ').'; }],
    [/^Options for (.+?): add photos, change cover, make (private|public), or delete\.?$/, function (m) { return 'Chaguo za ' + m[1] + ': ongeza picha, badilisha jalada, lifanye ' + color[m[2]] + ', au lifute.'; }],
    [/^Options for (.+)$/, function (m) { return 'Chaguo za ' + m[1]; }],
    [/^Delete "(.*)"(?: and its (\d+) ideas?)?\?$/, function (m) { return 'Futa “' + m[1] + '”' + (m[2] ? ' na mawazo yake ' + m[2] : '') + '?'; }],
    [/^(Undone|Redone): (.+)$/, function (m) { return (m[1] === 'Undone' ? 'Imetenduliwa: ' : 'Imerudiwa: ') + label(m[2]); }],
    [/^Remove song (\d+)$/, function (m) { return 'Ondoa wimbo ' + m[1]; }],
    [/^Song (\d+)$/, function (m) { return 'Wimbo ' + m[1]; }],
    [/^(\d+) files? skipped \(audio only, 80 MB max\)$/, function (m) { return 'Faili ' + m[1] + ' zimerukwa (sauti tu, MB 80 kwa kila moja)'; }],
    [/^(.+) gradient$/, function (m) { return 'Rangi ya ' + (tr(m[1]) || m[1]); }],
    [/^Mawazo — (.+)$/, function (m) { return 'Mawazo — ' + (tr(m[1]) || m[1]); }],
    [/^Open (.+)$/, function (m) { return 'Fungua ' + (tr(m[1]) || m[1]); }]
  ];
  // what Cmd+Z said it undid
  function label(t) {
    var c = t.replace(/[“”]/g, '"'), m;
    if ((m = c.match(/^saved an idea to (.+)$/))) return 'kuhifadhi wazo kwenye ' + m[1];
    if ((m = c.match(/^deleted "(.+)"$/))) return 'kufuta “' + m[1] + '”';
    var L = { 'removed a photo': 'kuondoa picha', 'removed an idea': 'kuondoa wazo', 'added a photo': 'kuongeza picha', 'pasted a picture': 'kubandika picha',
      'deleted a wazo': 'kufuta wazo', 'made a wazo public': 'kulifanya wazo kuwa wazi', 'made a wazo private': 'kulifanya wazo kuwa binafsi' };
    return L[c] || t;
  }

  // The Kiswahili for a piece of text, or null when there isn't one
  function tr(s) {
    var n = norm(s);
    if (!n) return null;
    if (Object.prototype.hasOwnProperty.call(D, n)) return D[n];
    var c = String(s).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
    for (var i = 0; i < RULES.length; i++) { var m = c.match(RULES[i][0]); if (m) return RULES[i][1](m); }
    return null;
  }

  var lang = 'en';
  try { if (localStorage.getItem(KEY) === 'sw') lang = 'sw'; } catch (e) { /* blocked storage: English */ }

  var TEXT = new WeakMap(), ATTR = new WeakMap(), ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, NOSCRIPT: 1 };

  function doText(n) {
    var p = n.parentNode;
    if (p && (SKIP[p.nodeName] || (p.closest && p.closest('[data-no-i18n]')) || (p.hasAttribute && p.hasAttribute('data-mode')))) return;
    var rec = TEXT.get(n), v = n.nodeValue;
    if (rec && v === rec.out) { if (lang !== 'sw') { n.nodeValue = rec.en; TEXT.delete(n); } return; }
    if (rec) TEXT.delete(n);
    if (lang !== 'sw') return;
    var t = tr(v);
    if (t == null || t === v.trim()) return;
    var out = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0];
    TEXT.set(n, { en: v, out: out }); n.nodeValue = out;
  }
  function doAttrs(el) {
    if (!el.getAttribute || (el.closest && (el.closest('[data-no-i18n]') || el.closest('.mode')))) return;
    var rec = ATTR.get(el);
    ATTRS.forEach(function (a) {
      var v = el.getAttribute(a);
      if (v == null) return;
      var r = rec && rec[a];
      if (r && v === r.out) { if (lang !== 'sw') { el.setAttribute(a, r.en); delete rec[a]; } return; }
      if (r) delete rec[a];
      if (lang !== 'sw') return;
      var t = tr(v);
      if (t == null || t === v) return;
      if (!rec) { rec = {}; ATTR.set(el, rec); }
      rec[a] = { en: v, out: t }; el.setAttribute(a, t);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) doAttrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  // The dark mode switch: in Kiswahili it says what tapping it brings: "Usiku" (night) while the page is light, "Mchana" (day) while it is dark
  function modeLabels() {
    document.querySelectorAll('.mode').forEach(function (l) {
      var s = l.querySelector(':scope > span'), cb = l.querySelector('input');
      if (!s) return;
      s.setAttribute('data-mode', '1');
      var t = lang === 'sw' ? (document.body && document.body.classList.contains('light') ? 'Usiku' : 'Mchana') : 'Dark mode';
      if (s.textContent !== t) s.textContent = t;
      if (cb) cb.setAttribute('aria-label', t);
    });
  }
  function all() { document.documentElement.lang = lang === 'sw' ? 'sw' : 'en'; modeLabels(); walk(document.documentElement); }
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'mode') setTimeout(modeLabels, 0); });

  var mo = new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.addEventListener('DOMContentLoaded', all);
  if (document.readyState !== 'loading') all();

  // confirm() boxes are browser text, so they are translated on the way out
  var nativeConfirm = window.confirm;
  window.confirm = function (msg) { return nativeConfirm.call(window, lang === 'sw' ? (tr(msg) || msg) : msg); };

  // Another page (or the frame around the site) changed the language: follow it
  addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    lang = e.newValue === 'sw' ? 'sw' : 'en'; all();
  });

  window.MawazoLang = {
    get: function () { return lang; },
    set: function (l) {
      lang = l === 'sw' ? 'sw' : 'en';
      try { localStorage.setItem(KEY, lang); } catch (e) { /* not remembered */ }
      all();
    },
    t: function (s) { return lang === 'sw' ? (tr(s) || s) : s; }
  };
})();
