# Achely — Google Play listing (en-US), version 3.0

Package: `com.tigerbrandsglobal.flare` · Contains ads: No · In-app purchases: Yes (`pro_yearly`)

Baseline (Play Console, 24.7–18.12.2026): 38 store visitors, 10 acquisitions = 26.3% store conversion; 12 installs.
Title and short description today: "Achely: Migraine & Pain Diary" / "Log pain in 10 seconds. Weather-trigger insights and a doctor-ready report."
Price today (Play API, 19.12): `pro_yearly` base plan `yearly` = **$19.99/yr**, offer `yearly-trial` = **7-day free trial**, ACTIVE. Same as the brief: no price change needed.

**Nothing here is published.** Upload it together with the 3.0 web release (harelos.github.io/achely), not before: the screenshots show the 5-second logger, the PDF report and the trigger matrix, which the live app does not have yet.

---

## Title (29 / 30) — unchanged

Achely: Migraine & Pain Diary

(Option if you want the word "headache": `Achely: Migraine & Headache Log` is 31, too long; `Achely: Migraine Diary & Log` is 27.)

## Short description (78 / 80)

Log a migraine in 5 seconds. Low-glare dark mode. PDF reports for your doctor.

## Full description (2,304 / 4,000)

Log a migraine in 5 seconds, in a migraine-safe low-glare dark mode. Export clean PDF reports for your doctor. 100% private: your diary stays on your phone.

When your head is pounding, you can't read a bright white screen or fill in ten fields. Achely asks for two things: how bad it is, and where.

LOG AN ATTACK IN 5 SECONDS
• Slide the big 1–10 severity slider with your thumb
• Tap where it hurts: Left, Right, Forehead, Whole Head or Neck
• Tap Log attack. Done, it's saved.

ADD DETAILS LATER, ONE TAP EACH (OPTIONAL)
• Triggers: Poor Sleep, Stress, Dehydration, Screen, Weather, Caffeine, Food, Hormonal
• Medication taken: Ibuprofen, Acetaminophen, Naproxen, Aspirin, Triptan, or add your own
• About an hour later Achely asks "Did it help?" One tap: within 30 minutes, 1 hour, 2 hours, or not at all

MADE FOR LIGHT-SENSITIVE DAYS
• Warm, dark, low-glare screens with no pure white and no harsh blue light
• A Dim button darkens everything a step further
• Big text and big buttons

A REPORT YOUR DOCTOR CAN READ IN A MINUTE (PRO)
Pick 30, 60 or 90 days and Achely builds a clean PDF on your phone:
• Headache days per month and average severity
• A severity calendar: the worst attack of each day, colour-coded
• Your top 3 triggers, for example "Poor Sleep present in 48% of attacks"
• Medication response: which medication helped, and how fast
• Your full attack log in date order, ready to print or email to your neurologist

FREE, WITH NO LIMITS ON LOGGING
• Unlimited 5-second attack logging
• Your last 30 days: headache days, average severity and every attack
• Your top trigger
• No account and no ads

ACHELY PRO (yearly, 7-day free trial)
• Unlimited doctor PDF reports (30, 60 or 90 days)
• The full trigger matrix: every trigger in mild, moderate and severe attacks
• Medication response: which one helps, and how fast
• Encrypted backup of your diary, locked with your own passphrase (AES-256)
• Your full history beyond 30 days

PRIVATE BY DESIGN
Your entries stay on your phone. Achely has no account and no server for your health data. The PDF and the backup are made on the phone, and you decide where they go.

Achely is a diary, not a medical device. It does not diagnose, treat, cure or prevent any condition. For diagnosis and treatment, talk to a healthcare professional.

## What's new in 3.0 (349 / 500)

• New migraine-safe dark mode: low glare, no pure white, a Dim button
• Log an attack in 5 seconds: severity slider + where it hurts
• One-tap triggers and medications, and a "Did it help?" check an hour later
• Pro: doctor PDF reports for 30, 60 or 90 days, made on your phone
• Pro: trigger matrix, medication response and an encrypted backup

---

## Phone screenshots (1080 × 1920, made by `node scripts/generate-store-shots.js`)

| # | File | Caption on the image |
|---|------|----------------------|
| 1 | 01-log-in-5-seconds.png | **Log a migraine in 5 seconds** · the low-glare logger: 7/10, Left tapped, Log attack ready |
| 2 | 02-triggers-and-meds.png | **Triggers and meds, one tap each** · step 2 after logging: Poor Sleep, Screen, Ibuprofen |
| 3 | 03-doctor-report.png | **Your doctor report, ready in one tap** · the report screen, 90 days, page previews |
| 4 | 04-pdf-for-your-doctor.png | **Hand your neurologist real data** · page 1 of the real PDF, drawn by the app's own report engine |
| 5 | 05-triggers-that-matter.png | **See your triggers. See what helps.** · Pro trigger matrix + medication response |

Every screenshot is the real app (this folder) on a 390 × 780 phone screen with a seeded 90-day diary (31 attacks, "Dana Levi" is a made-up name). No ratings, reviews or award badges on the images (Google Play preview-asset guidelines).

## Before this listing goes live

1. Upload the new web build (GitHub Pages, branch `tbg/batch-1912`), then these 5 screenshots, the short and full description and "What's new".
2. The automatic weather/pressure capture of 2.x is gone (it asked for location and called a weather service). "Weather" is now a trigger she taps. The privacy policy page was updated to say so. In Play Console › App content › Data safety, check the answers still say no location is collected.
3. The splash colour of the installed app is inside the APK (light grey today). The web app opens dark from the first frame; a dark splash needs a new APK build.
4. The PDF is shared through the phone's share sheet (Gmail, Drive, Files, print apps) or saved to Downloads. Tested in phone-size Chrome and WebKit; still to be tried once inside the installed Play app.
