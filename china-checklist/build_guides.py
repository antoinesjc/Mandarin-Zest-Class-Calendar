"""Builds the China Travel Checklist guide pages (guides/<slug>.html) from GUIDES below.
Mandarin Zest, Dec 2026. Edit the content here, then run: python3 build_guides.py
Every page is plain static HTML (good for search engines and for moving the site to Cloudflare later)."""
import html, json, pathlib

CHECKED = "20 December 2026"
APP = "https://app.mandarinzest.com/"
E = html.escape

GUIDES = {
 "pay": {
  "title": "How to set up Alipay and WeChat Pay as a foreigner",
  "short": "Alipay and WeChat Pay", "blurb": "Pay by phone with your own bank card",
  "lead": "In China, almost everyone pays by scanning a QR code with their phone. Cash still works, but many small shops, taxis and ticket machines expect Alipay or WeChat Pay. The good news: both now accept foreign bank cards, and setting them up takes about 15 minutes.",
  "need": ["Your passport", "Your phone number from home (no Chinese number needed)", "A Visa, Mastercard, JCB, Diners Club or Discover card (WeChat also takes UnionPay)", "Wi-Fi, and about 15 minutes per app"],
  "steps": [
   ("Do it at home, a week or two before you fly", "Setting up on hotel Wi-Fi in China, or at the airport, is where most problems start. Give yourself time in case your bank needs to confirm the card."),
   ("Install Alipay and WeChat", "Download both from your usual app store. You don't need a Chinese bank account or a Chinese phone number."),
   ("Sign up with your own phone number", "Choose your country code and enter your number. You'll get a text message with a code."),
   ("Verify your identity", "Each app asks for a photo of your passport's photo page. Check that your name and passport number were read correctly."),
   ("Add your bank card", "In Alipay, add the card from the payment settings. In WeChat, go to Me → Services → Wallet, then add your card."),
   ("Approve it with your bank", "Your bank may send a text or an app notification to confirm the card. Accept it, or the first payment will fail."),
   ("Pay in China", "Either scan the shop's QR code and type the amount, or open your payment code and let the cashier scan it. Both need an internet connection."),
  ],
  "tip": "Set up both apps. Alipay works almost everywhere, but some small shops only show a WeChat QR code, and WeChat is how people will message you anyway.",
  "fixes": [
   ("The card is declined", "Check your bank's app for a blocked payment or a confirmation request, then try again. If it still fails, try your other card or the other app."),
   ("The payment code won't load", "Both apps need data to show a code. Turn on your eSIM or connect to Wi-Fi, then pull down to refresh."),
   ("Fees", "Payments up to ¥200 are free. Above ¥200, a 3% fee applies to the whole amount, so a ¥250 bill costs ¥7.50 extra."),
   ("Red envelopes and transfers", "With a foreign card, you can pay shops but you can't send red envelopes or transfer money to friends."),
  ],
  "phrases": [("可以用支付宝吗？", "kěyǐ yòng Zhīfùbǎo ma?", "Can I pay with Alipay?"), ("可以用微信吗？", "kěyǐ yòng Wēixìn ma?", "Can I pay with WeChat?"),
              ("我扫你还是你扫我？", "wǒ sǎo nǐ háishi nǐ sǎo wǒ?", "Do I scan you, or do you scan me?"), ("多少钱？", "duōshao qián?", "How much is it?")],
  "related": ["internet", "metro", "food"],
 },
 "internet": {
  "title": "How to stay online in China: eSIM, VPN or local SIM",
  "short": "eSIM and VPN", "blurb": "Keep WhatsApp, Google and Instagram working",
  "lead": "Google, WhatsApp, Instagram and many other foreign apps are blocked on Chinese networks. That includes hotel Wi-Fi and Chinese SIM cards. You have three options, and the best one is to sort it out before you leave home.",
  "need": ["A phone that supports eSIM and isn't locked to your carrier", "Your travel dates, to pick a data plan", "Wi-Fi at home to install everything"],
  "steps": [
   ("Option 1: a roaming travel eSIM (the easiest)", "A travel eSIM from a provider outside China routes your data abroad, so your usual apps keep working on mobile data without anything else. Buy a China or Asia plan before you fly."),
   ("Install the eSIM at home", "Scan the QR code or follow the provider's link while you're on Wi-Fi. Don't switch it on yet if the plan starts counting from activation."),
   ("Switch it on when you land", "In your phone's settings, turn on the eSIM line and data roaming for it. Check that maps and messages load before you leave the airport."),
   ("Option 2: a VPN, for Wi-Fi and Chinese SIMs", "On hotel Wi-Fi or a Chinese SIM, you'll need a VPN to reach foreign apps. Install and test it at home: VPN websites and app store pages are blocked once you're in China. Free VPNs rarely work, so choose a paid one, and keep the eSIM as your backup."),
   ("Option 3: a Chinese SIM card", "You can buy one at the airport with your passport. It's cheap and fast, and you get a Chinese number, but foreign apps are blocked on it unless you use a VPN."),
  ],
  "tip": "Officially, only approved VPNs are allowed in China, although travellers commonly use them. A roaming eSIM avoids the question for mobile data.",
  "fixes": [
   ("No data after landing", "Check that the eSIM line is on, that data roaming is on for it, and that it's the line selected for mobile data."),
   ("The VPN won't connect", "Try another server or protocol in the app. VPNs that worked last month can stop working, which is why an eSIM is the safer plan."),
   ("Payment apps and VPNs", "Some Chinese apps behave oddly with a VPN on. If Alipay or DiDi won't load, turn the VPN off for a moment."),
  ],
  "phrases": [("有Wi-Fi吗？", "yǒu Wi-Fi ma?", "Is there Wi-Fi?"), ("Wi-Fi密码是多少？", "Wi-Fi mìmǎ shì duōshao?", "What's the Wi-Fi password?"),
              ("我的手机没有网", "wǒ de shǒujī méiyǒu wǎng", "My phone has no internet"), ("在哪里可以充电？", "zài nǎlǐ kěyǐ chōngdiàn?", "Where can I charge my phone?")],
  "related": ["pay", "arrival", "didi"],
 },
 "arrival": {
  "title": "How to fill in China's arrival card online",
  "short": "Online arrival card", "blurb": "Skip the paper form at the airport",
  "lead": "Most foreign visitors need to fill in an arrival card when they enter China. You can do it online before you fly, for free, with China's National Immigration Administration (NIA). It takes 10 to 15 minutes and saves you a queue at the airport.",
  "need": ["Your passport", "Your flight or train number and arrival date", "The full address of your first hotel or host in China", "A phone number and email address"],
  "steps": [
   ("Pick an official channel", "Use the NIA website (s.nia.gov.cn), the NIA 12367 app, or the 12367 mini-program inside WeChat or Alipay. All of them are free."),
   ("Fill it in a few days before you fly", "Doing it shortly before departure means your travel details won't change afterwards."),
   ("Upload your passport photo page", "The form reads your name, date of birth and passport number from the photo. Check every field and correct anything it misread."),
   ("Add your travel details", "Enter how you're arriving, your flight or train number, the city and port where you'll enter, and your arrival date."),
   ("Add where you're staying", "Give the purpose of your trip and the full, exact address of your hotel or host."),
   ("Save the QR code", "When you submit, you get a QR code. Take a screenshot so you can show it at immigration even without data."),
  ],
  "tip": "The official arrival card is free. Websites that charge a fee to \"process\" it are not the NIA: use only the official channels above.",
  "fixes": [
   ("The online form doesn't work", "No problem: you can still fill in the card at the port of entry when you arrive."),
   ("Your plans change", "Small changes aren't a problem at immigration, but if your flight or first address changes a lot, fill in a new card."),
   ("Who doesn't need one", "Some travellers are exempt, for example passengers transiting within 24 hours without leaving the airport. If unsure, fill it in."),
  ],
  "phrases": [("我是来旅游的", "wǒ shì lái lǚyóu de", "I'm here as a tourist"), ("我住在这个酒店", "wǒ zhù zài zhège jiǔdiàn", "I'm staying at this hotel"),
              ("我待两个星期", "wǒ dāi liǎng ge xīngqī", "I'm staying for two weeks")],
  "related": ["registration", "internet", "pay"],
 },
 "trains": {
  "title": "How to book a high-speed train in China as a foreigner",
  "short": "High-speed trains", "blurb": "Book on 12306 and board with your passport",
  "lead": "China's high-speed trains are fast, clean and on time, and they're often the best way between cities. As a foreigner, you book with your passport, and on the day, your passport is your ticket.",
  "need": ["Your passport", "A bank card, or Alipay or WeChat Pay", "The Railway 12306 app or the 12306 English website, or Trip.com"],
  "steps": [
   ("Choose where to book", "The official Railway 12306 app (switch it to English in the \"Me\" tab) or the English website at 12306.cn/en has no booking fee. Trip.com is fully in English and handy, but adds a service fee."),
   ("Register and verify your passport early", "On 12306, sign up with your passport. Identity verification can be instant, or take a few days if it's checked by hand, so do it well before you need a ticket."),
   ("Book when tickets open", "Tickets go on sale 15 days before departure, counting the travel day. Popular routes, weekends and Chinese holidays sell out fast."),
   ("Use your name exactly as in your passport", "One ticket per passport per train. The passport you scan at the station must be the one you booked with."),
   ("Get to the station early", "Arrive 30 to 45 minutes before departure. There's a passport check and a security check at the entrance, then find your waiting hall and gate on the screens."),
   ("Board with your passport", "There's nothing to print. Some gates read foreign passports; if yours doesn't, use the staffed lane, marked 人工通道. Keep your passport handy, you'll scan it again at the exit."),
  ],
  "tip": "Your seat details (car and seat number) are in the app. Car numbers are shown on the platform floor, so you can wait right where your car will stop.",
  "fixes": [
   ("Verification is stuck", "Book on Trip.com instead, or verify at a station ticket window with your passport."),
   ("The train is sold out", "Try nearby times, a different class, or 12306's waitlist option. Trip.com can also add you to a waitlist."),
   ("You can't find your ticket at the gate", "Go to the staffed lane or the ticket window with your passport and your booking in the app."),
  ],
  "phrases": [("人工通道在哪里？", "réngōng tōngdào zài nǎlǐ?", "Where's the staffed lane?"), ("这是几号车厢？", "zhè shì jǐ hào chēxiāng?", "What car number is this?"),
              ("二等座", "èrděngzuò", "Second class seat"), ("我要去上海", "wǒ yào qù Shànghǎi", "I'm going to Shanghai")],
  "related": ["metro", "didi", "attractions"],
 },
 "didi": {
  "title": "How to use DiDi in China as a foreigner",
  "short": "DiDi rides", "blurb": "China's Uber, without speaking Chinese",
  "lead": "DiDi is China's Uber, and it's the easiest way to get a taxi in most cities. You don't need a Chinese phone number: the simplest way is to use DiDi inside Alipay, where it charges the card you've already added.",
  "need": ["Alipay set up with your bank card (see the payment guide)", "Mobile data", "Your destination's name or address, ideally in Chinese"],
  "steps": [
   ("Open DiDi inside Alipay", "In Alipay, search for \"DiDi\" or 滴滴 and open the DiDi mini-program. Allow location access. WeChat has a DiDi mini-program too."),
   ("Set your pick-up point", "Check the pin on the map. At big stations and airports, DiDi often suggests a specific pick-up spot: use it."),
   ("Enter your destination", "Type it in English or paste the Chinese name or address. Pasting the Chinese address from your hotel booking is the most reliable."),
   ("Choose a car and confirm", "Pick a car type and confirm the price estimate. The app shows the driver's car, colour and plate number."),
   ("Check the plate before you get in", "Make sure the plate number matches the one in the app."),
   ("Pay automatically", "When you arrive, the fare is charged to your Alipay card. No cash needed."),
  ],
  "tip": "Drivers often call when they're close. If you don't speak Chinese, use the in-app chat, which can translate messages, or just wait at your pin.",
  "fixes": [
   ("The driver keeps calling", "Send a chat message such as 我在门口 (I'm at the entrance) and stay where your pin is."),
   ("The standalone DiDi app is all in Chinese", "Use the mini-program inside Alipay or WeChat instead, which is easier for foreign visitors."),
   ("No cars available", "Try another car type, or move to a bigger street. At peak times, airport and station taxi queues are a good backup."),
  ],
  "phrases": [("我在门口", "wǒ zài ménkǒu", "I'm at the entrance"), ("请到这个地址", "qǐng dào zhège dìzhǐ", "Please take me to this address"),
              ("你的车牌号是多少？", "nǐ de chēpái hào shì duōshao?", "What's your plate number?"), ("在这里停就可以", "zài zhèlǐ tíng jiù kěyǐ", "You can stop here")],
  "related": ["pay", "metro", "internet"],
 },
 "metro": {
  "title": "How to take the metro in China with your phone",
  "short": "Metro QR code", "blurb": "Scan your phone at the gates",
  "lead": "Chinese metros are cheap, fast and signposted in English. Instead of buying a ticket each time, you can scan a QR code from Alipay at the gates, using the card you've already added.",
  "need": ["Alipay set up with your bank card", "Mobile data", "The name of the station you're going to"],
  "steps": [
   ("Open the transit code in Alipay", "In Alipay, search for \"Transit Code\" or 乘车码."),
   ("Choose your city", "Select the city you're in and activate its code. You only do this once per city."),
   ("Scan in at the gate", "Hold the QR code over the scanner at the gate. Turn your screen brightness up if it doesn't read."),
   ("Scan out at your destination", "Scan the same code at the exit gate. The fare is charged when you leave."),
   ("Change lines by following the signs", "Lines have numbers and colours. Transfers are signed in Chinese and English."),
  ],
  "tip": "Some cities also have their own metro app or mini-program. If the Alipay code isn't offered for your city, the station's ticket machines take cash and mobile payment.",
  "fixes": [
   ("The gate won't read your code", "Refresh the code, turn up the brightness, and try again. If it still fails, ask the staff at the service desk."),
   ("You forgot to scan out", "Go to the service desk at the station with your phone. They can fix the trip."),
   ("No data underground", "Open the code before you go down, or use a ticket machine."),
  ],
  "phrases": [("去天安门坐几号线？", "qù Tiān'ānmén zuò jǐ hào xiàn?", "Which line goes to Tiananmen?"), ("在哪里换乘？", "zài nǎlǐ huànchéng?", "Where do I change lines?"),
              ("出口在哪里？", "chūkǒu zài nǎlǐ?", "Where's the exit?"), ("下一站是哪里？", "xià yí zhàn shì nǎlǐ?", "What's the next stop?")],
  "related": ["pay", "didi", "trains"],
 },
 "attractions": {
  "title": "How to book attractions and museums in China",
  "short": "Booking attractions", "blurb": "Real-name tickets, passports and sell-outs",
  "lead": "Many famous sights and museums in China only sell tickets online, in advance, in your name. Some sell out days ahead, and you can't just turn up and buy at the gate. Here's how it works, with the Forbidden City as the example.",
  "need": ["Every visitor's passport number and name, exactly as printed", "WeChat or the attraction's official website", "The same passports on the day of your visit"],
  "steps": [
   ("Check how each sight sells tickets", "Look up the official website or WeChat mini-program before your trip. Many popular sights need a reservation, even when entry is free."),
   ("Note when tickets are released", "The Forbidden City releases tickets at 20:00 Beijing time, seven days before the visit date, and it's closed on Mondays except public holidays. Work out what that time is where you'll be."),
   ("Book with each visitor's passport", "Every visitor needs their own real-name ticket, with their passport number and name in the same order as in the passport."),
   ("Book as soon as sales open", "For the most popular sights, tickets for weekends, summer and Chinese holidays can be gone within minutes."),
   ("Bring the same passport", "At the entrance, staff scan or check the passport you booked with. That's your ticket."),
  ],
  "tip": "Forbidden City tickets cost ¥60 from April to October and ¥40 from November to March. Tiananmen Square is free, but you still need a real-name reservation.",
  "fixes": [
   ("Everything is sold out", "Check again at the next release time, look for official tour packages, or visit another sight that day and try again tomorrow."),
   ("The booking page is only in Chinese", "Use your phone's camera translation, or book on the official English website when there is one."),
   ("You typed your name wrong", "Contact the attraction through its official channel before your visit. A name that doesn't match your passport can be refused at the gate."),
  ],
  "phrases": [("我预约了", "wǒ yùyuē le", "I have a reservation"), ("门票多少钱？", "ménpiào duōshao qián?", "How much is a ticket?"),
              ("几点关门？", "jǐ diǎn guānmén?", "What time do you close?"), ("入口在哪里？", "rùkǒu zài nǎlǐ?", "Where's the entrance?")],
  "related": ["trains", "metro", "pay"],
 },
 "registration": {
  "title": "Staying with friends in China? How to register with the police",
  "short": "Registering your stay", "blurb": "The 24-hour rule for private homes",
  "lead": "Every foreigner in China has to register where they're staying. In a hotel, the hotel does it for you at check-in. If you stay with friends, family, or in a private rental, you or your host must register within 24 hours of arriving.",
  "need": ["Your passport", "The full address where you're staying", "Your host's details (and their help, ideally)"],
  "steps": [
   ("Hotels: nothing to do", "Show your passport at check-in. Hotels and licensed guesthouses register foreign guests with the police themselves."),
   ("Private homes: register within 24 hours", "In a friend's home, a family home or a private rental, you or your host must register within 24 hours of arriving at that address."),
   ("Register online with NIA 12367", "Registration for stays outside hotels can be done online through the National Immigration Administration's 12367 app or mini-program."),
   ("Or go to the local police station", "Your host can take you to the nearest police station (派出所) with your passport. Ask your host which office covers their address."),
   ("Keep the confirmation", "Save a screenshot or keep the paper slip. Register again each time you move to a new private address."),
  ],
  "tip": "Ask your host before you arrive. Many people have done it before and know their local police station.",
  "fixes": [
   ("You forgot to register", "Do it as soon as you can. Going late is better than not going at all."),
   ("Your host doesn't know the process", "Try the online registration on NIA 12367, or ask at the nearest police station."),
   ("Short-term rentals", "Some platforms and hosts handle registration, others don't. Ask the host before you book."),
  ],
  "phrases": [("我要办住宿登记", "wǒ yào bàn zhùsù dēngjì", "I need to register my stay"), ("我住在朋友家", "wǒ zhù zài péngyou jiā", "I'm staying at a friend's place"),
              ("派出所在哪里？", "pàichūsuǒ zài nǎlǐ?", "Where's the police station?")],
  "related": ["arrival", "internet", "pay"],
 },
 "food": {
  "title": "How to order food by scanning a QR code in China",
  "short": "Ordering by QR code", "blurb": "Scan, pick and pay at the table",
  "lead": "In many Chinese restaurants, there's no paper menu: you scan a QR code on the table, order on your phone, and often pay there too. It's quick once you know how, and the photos make it easy to point at what you want.",
  "need": ["Alipay or WeChat set up with your bank card", "Mobile data", "Your phone's camera translation, for the menu"],
  "steps": [
   ("Find the QR code", "It's usually on a sticker or stand on your table, with your table number."),
   ("Scan it with Alipay or WeChat", "Open the scanner in either app. The menu opens as a mini-program inside the app."),
   ("Pick your dishes", "Tap the + next to each dish. Most menus have photos. Use camera translation if there's no English."),
   ("Check the options", "Some dishes ask you to choose a size or a spice level before adding them."),
   ("Send the order and pay", "Confirm your order. Some places ask you to pay now, others at the end."),
  ],
  "tip": "If the mini-program asks for a Chinese phone number, or something doesn't work, just ask the staff for a menu: 有菜单吗？",
  "fixes": [
   ("The order won't go through", "Check your data, then try scanning with the other app. Or wave over the staff and point at the photos."),
   ("You want it less spicy", "Look for 不辣 (not spicy) or 微辣 (mildly spicy) in the options, or say it to the staff."),
   ("Paying at the end", "Say 买单 (mǎidān) to ask for the bill, then scan the shop's code or show your payment code."),
  ],
  "phrases": [("有菜单吗？", "yǒu càidān ma?", "Do you have a menu?"), ("有英文菜单吗？", "yǒu Yīngwén càidān ma?", "Do you have an English menu?"),
              ("我不吃辣", "wǒ bù chī là", "I don't eat spicy food"), ("微辣", "wēi là", "Mildly spicy"), ("买单", "mǎidān", "The bill, please")],
  "related": ["pay", "internet", "didi"],
 },
}

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Mandarin Zest</title>
<meta name="description" content="{desc}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">{ld}</script>
</head>
<body>
<div class="wrap">
  <section class="appbar" aria-label="Mandarin Zest app">
    <img src="../img/post.png" alt="">
    <div><b>Land in China ready to talk</b><p>Learn the phrases for taxis, hotels and restaurants in the Mandarin Zest app, with flashcards and audio.</p></div>
    <a class="btn" href="{app}" target="_blank" rel="noopener">Try the app free ↗</a>
  </section>

  <section class="card">
    <a class="back" href="../index.html" target="_blank" rel="noopener">← China Travel Checklist</a>
    <h1 style="margin-top:12px">{title}</h1>
    <p class="lead">{lead}</p>
    <p class="small" style="margin:10px 0 0">Last checked: {checked}</p>
    <div class="need"><b>What you need</b><ul>{need}</ul></div>
  </section>

  <section class="card">
    <h2>Step by step</h2>
    <ol class="steps">{steps}</ol>
    <div class="tip">{tip}</div>
  </section>

  <section class="card">
    <h2>If something goes wrong</h2>
    {fixes}
  </section>

  <section class="card">
    <h2>Say it in Chinese</h2>
    <p class="small" style="margin:-4px 0 12px">Tap to hear each phrase.</p>
    <div class="phr">{phrases}</div>
  </section>

  <section class="card">
    <h2>More guides</h2>
    <div class="rel">{related}</div>
  </section>

  <section class="cta">
    <img src="../img/post.png" alt="">
    <div><b style="font-size:20px">Don't just survive China. Talk to people.</b>
      <p>The Mandarin Zest app has travel phrases, flashcards and graded readers about real life in China. Then practise out loud with a teacher in our live speaking club.</p></div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <a class="btn" href="{app}" target="_blank" rel="noopener">Try the app free ↗</a>
      <a class="btn ghost" href="https://www.mandarinzest.com/mandarin-zest-app" target="_blank" rel="noopener">See the app ↗</a>
    </div>
  </section>
  <p class="note">Apps and rules in China change often. We check this guide regularly, but always confirm with official sources before you travel.</p>
</div>
<script>
(function () {{
  document.addEventListener("click", function (e) {{
    var b = e.target.closest("[data-say]"); if (!b || !window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(b.dataset.say); u.lang = "zh-CN"; u.rate = 0.85;
    var v = speechSynthesis.getVoices().filter(function (x) {{ return /^zh[-_]CN/i.test(x.lang); }})[0]; if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }});
  function report() {{ try {{ parent.postMessage({{ mz:"height", h:Math.ceil(document.documentElement.scrollHeight + 4) }}, "*"); }} catch (e) {{}} }}
  if (window.ResizeObserver) new ResizeObserver(report).observe(document.body);
}})();
</script>
</body>
</html>
"""

def say(zh, py, en):
    return (f'<button type="button" class="say" data-say="{E(zh)}"><span class="pl"></span><span><span class="zh">{E(zh)}</span> '
            f'<span class="py">{E(py)}</span><span class="en">{E(en)}</span></span></button>')

out = pathlib.Path(__file__).parent / "guides"
for slug, g in GUIDES.items():
    ld = {"@context": "https://schema.org", "@type": "HowTo", "name": g["title"], "description": g["lead"],
          "step": [{"@type": "HowToStep", "name": t, "text": d} for t, d in g["steps"]]}
    page = PAGE.format(
        title=E(g["title"]), desc=E(g["lead"][:155]), app=APP, lead=E(g["lead"]), checked=CHECKED,
        ld=json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"),
        need="".join(f"<li>{E(x)}</li>" for x in g["need"]),
        steps="".join(f'<li><b class="t">{E(t)}</b><p>{E(d)}</p></li>' for t, d in g["steps"]),
        tip=E(g["tip"]),
        fixes="".join(f'<div class="fix"><b>{E(t)}</b><p>{E(d)}</p></div>' for t, d in g["fixes"]),
        phrases="".join(say(*p) for p in g["phrases"]),
        related="".join(f'<a href="{r}.html" target="_blank" rel="noopener">{E(GUIDES[r]["short"])}<span>{E(GUIDES[r]["blurb"])}</span></a>' for r in g["related"]),
    )
    (out / f"{slug}.html").write_text(page)
# for the checklist page: slug -> [short, blurb]
(out / "index.json").write_text(json.dumps({k: [v["short"], v["blurb"]] for k, v in GUIDES.items()}, ensure_ascii=False))
print("built", len(GUIDES), "guides")
