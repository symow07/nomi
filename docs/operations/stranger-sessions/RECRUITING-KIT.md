# Stranger sessions — the recruiting kit (jury fix L5)

For the two checks in the jury-fix run (`nomi-master-prompt.md` §8): the **early check** (two people, tasks 2, 6, 7,
9, 10) and the **final gate** (three people, all ten tasks, timed). The owner recruits and runs them; everything the
sessions need on the product side is in `docs/operations/USABILITY-SCRIPT.md` (L3).

**Who to recruit:** people who sell clothing or beauty products and answer customers on Instagram or WhatsApp, who
have never seen Nomi. Not friends who have heard about it, not people who build software. Ten asks usually give three
yeses.

Four parts: (1) the message to send, (2) the consent note, (3) the session checklist, (4) the record sheet
(`RECORD-SHEET.md`, one page, print one per person).

---

## 1 · The message

Short enough for a DM. Replace `[name]`, `[day]` and `[your name]`. Send it from your own account; never in bulk.

### English

> Hi [name]! I'm [your name], and I'm building a tool that helps shops answer customers on Instagram and WhatsApp.
> I'd love 30–40 minutes of your time to try it and tell me where it's confusing — no selling, nothing to buy, you
> don't need to prepare anything. It's on a pretend shop, so none of your real customers are involved. Would
> [day] work, on a video call or in person? As a thank-you, [gift card / a coffee / a free first month when it
> launches].

### Français

> Bonjour [name] ! Je m'appelle [your name] et je crée un outil qui aide les boutiques à répondre à leurs clients
> sur Instagram et WhatsApp. Auriez-vous 30 à 40 minutes pour l'essayer et me dire où il est difficile à
> comprendre ? Je ne vends rien, il n'y a rien à préparer. On travaille sur une boutique fictive, donc aucun de vos
> vrais clients n'est concerné. Est-ce que [day] vous irait, en visio ou en personne ? Pour vous remercier :
> [carte cadeau / un café / le premier mois offert au lancement].

### العربية

> مرحباً [name]! أنا [your name]، وأعمل على أداة تساعد المتاجر على الرد على زبائنها في إنستغرام وواتساب.
> هل يمكنك أن تمنحني ٣٠ إلى ٤٠ دقيقة لتجربتها وتخبرني أين تجدها غير واضحة؟ لا أبيع شيئاً، ولا تحتاج إلى أي تحضير.
> نعمل على متجر تجريبي، فلا علاقة لزبائنك الحقيقيين بالأمر. هل يناسبك يوم [day]، عبر مكالمة فيديو أو وجهاً لوجه؟
> وشكراً لك سلفاً: [بطاقة هدية / قهوة / الشهر الأول مجاناً عند الإطلاق].

*The French and Arabic texts want a native read before they go out (`docs/product/NATIVE-REVIEW-UI.md` lists them).*

---

## 2 · The consent note

Read it aloud at the start, or send it before the call; ask for a plain "yes". Keep the answer with the record sheet.

> **What this is:** you will try a piece of software on a pretend shop and say aloud what you think. We are testing
> the software, not you. If something is hard, that is the software's fault, and it is exactly what we need to know.
>
> **What we keep:** written notes of what you did and said, and how long each task took. With your permission we
> also record the screen and your voice, only to re-watch the session; the recording is deleted within 30 days.
> Your name is never written next to your answers in anything we share; you are "Person 1", "Person 2".
>
> **What we never do:** we never ask for your passwords, your customers' details or your real shop's data. You do not
> connect any of your own accounts.
>
> **You can stop at any time,** skip any task, or ask us to delete your notes afterwards, with no reason given.
>
> Is it OK to go ahead? And may we record the screen and your voice? (Yes / no to each.)

---

## 3 · The session checklist

**The day before**
1. Prepare the workspace: the two commands in `docs/operations/USABILITY-SCRIPT.md` "Before the session", and the list ends
   with **Ready.** (about 5 minutes).
2. Pick an unused invitation code for task 1 from the tool's list (the final gate only).
3. Print one record sheet per person; charge the phone used for task 5.
4. Final gate only: run the live model check (`CLAUDE.md` §3). If it fails, move the session — task 4 needs the
   assistant to answer.

**At the start (5 minutes)**
1. Read the consent note; note the two answers on the record sheet.
2. Read the opening words from the script, word for word.
3. Start the screen recording (if allowed) and a timer.

**During (30 minutes)**
1. Read each task as written; never the path to it.
2. Do not help. "Where would you look?" is the only answer to "where do I click?".
3. Note the time each task starts and ends, every pause over 10 seconds and the screen it happened on, and any words
   the person says that show what they expected.
4. A task stops at success, at "I give up", or at 5 minutes (3 for the Settings tasks 6, 7, 9 and 10).

**At the end (5 minutes)**
1. Ask the three closing questions from the script.
2. Thank them; give the gift.
3. Within the hour: copy each failure into `docs/history/JURY-FIXES.md` as a new P1 for its page's owner (the script names
   the owner of each task's page).

**Pass mark (final gate):** each task succeeds for at least two of three people, and each Settings task (6, 7, 9, 10)
takes under a minute.
