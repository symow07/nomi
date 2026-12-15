/**
 * HELP'S COURSE: "Getting started with Nomi", lesson by lesson. Read by tools/help-voice.mjs (the spoken lines) and
 * tools/record-help.mjs (what is shown under each line).
 *
 * A lesson is a list of beats. Each beat may say a line (`say`, per language), name a chapter (`chapter`, shown on
 * the chapter bar and swept across the picture), and does whatever it shows on the real page (`act`): go somewhere,
 * press, type, and point at a part with a callout. The first beat plays over the title card and the last over the
 * recap card. `before` and `after` run outside the film.
 *
 * Written for a shop that sells to people: a customer, never a buyer; no quotes, minimums or factory. The voice is
 * glad to show the product and sure of it, and every line still says something true about the page on screen.
 */

export const VOICE = {
  model: 'gpt-4o-mini-tts',
  voice: 'marin',
  instructions: {
    en: 'Bright, warm and confident, like the host of a polished product launch video who loves the product. Energetic, yet calm and reassuring. A smile in the voice. Crisp pacing with natural pauses between sentences. Never salesy, never rushed.',
  },
};

export const COURSE = { en: 'Getting started with Nomi' };

const EMMA = '/app/inbox/bea70000-0000-4000-8000-00000000c23d';
const OF = 8;
/** Books start switched off, as they do for a new shop. */
const booksOff = (h) => h.post('/app/settings/books/switch', { state: 'off' });
const withText = (h, selector, text) => h.page.locator(selector, { hasText: text }).first();

export const LESSONS = {
  welcome: {
    n: 1, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Welcome to Nomi' },
    subtitle: { en: 'A quick tour of where everything lives' },
    learn: { en: ['Today, your home page', 'The Inbox and a reply that waits for you', 'Customers, products and reports', 'Where settings and help are'] },
    next: { en: 'Tell Nomi about your business' },
    beats: [
      { say: { en: 'Welcome to Nomi. You are about to meet the assistant that answers your customers, in your voice, on every channel. Give us two minutes, and you will know your way around.' } },

      { chapter: { en: 'Today' },
        say: { en: 'This is Today, your home page. One calm screen that shows how your shop is doing right now: conversations, replies, orders and sales.' },
        async act(h) { await h.go('/app'); await h.look('main section.dy-band', { en: ['Today', 'Your shop at a glance'] }); } },
      { say: { en: 'See this number? These are the customers waiting for you. One tap, and you are with them.' },
        async act(h) { await h.look(withText(h, 'main a', /waiting for you/i), { en: ['Waiting for you', 'Who needs you now'] }); } },

      { chapter: { en: 'Inbox' },
        say: { en: 'Now, the Inbox. Instagram and WhatsApp, beautifully gathered in one list. No more jumping between apps.' },
        async act(h) { await h.go('/app/inbox'); await h.look({ rows: 'main ul.sp-rows', n: 3 }, { en: ['Inbox', 'Every channel, one list'] }); } },
      { say: { en: 'Needs you puts the people who are waiting on you first. So the important ones never slip by.' },
        async act(h) { await h.look(withText(h, 'main a', /Needs you/), { en: ['Needs you', 'Waiting customers first'] }); } },
      { say: { en: 'Open a conversation, and here is the best part. Nomi has already written the reply. It is simply waiting for your OK.' },
        async act(h) { await h.go(EMMA); await h.look('main #approve', { en: ['A reply that waits', 'Nomi wrote it. You decide.'] }); } },
      { say: { en: 'Send it, change a word, or take over yourself. You are always in control, and nothing goes out until you say so.' },
        async act(h) { await h.look('main #approve .acts', { en: ['Your call', 'Send, edit or take over'] }); } },

      { chapter: { en: 'Customers and products' },
        say: { en: 'Customers remembers everyone who has ever written to you, with their conversations and orders side by side.' },
        async act(h) { await h.go('/app/customers'); await h.look({ rows: 'main ul.ca-customers', n: 4 }, { en: ['Customers', 'Everyone who wrote to you'] }); } },
      { say: { en: 'Products is your catalogue. Nomi quotes your prices exactly as you set them, and never goes below your lowest.' },
        async act(h) { await h.press('nav a[href="/app/products"]'); await h.look('main section.products-page', { en: ['Products', 'Your prices, and only yours'] }); } },

      { chapter: { en: 'Reports' },
        say: { en: 'And Reports tells you, in plain numbers, how this month compares with the last.' },
        async act(h) { await h.go('/app/results'); await h.look(h.page.locator('main section.results-section').first(), { en: ['Reports', 'This month against last'] }); } },

      { chapter: { en: 'Settings and help' },
        say: { en: 'Settings, your team and Help all live behind your name. One menu, and nothing to hunt for.' },
        async act(h) { await h.go('/app'); await h.tap('button[data-profile-menu]'); await h.look('#me-pop', { en: ['Your menu', 'Settings, team and Help'] }); } },

      { say: { en: 'That is the whole map. Simple, right? Next, we will tell Nomi about your business, so it speaks for you from the very first message.' } },
    ],
  },

  profile: {
    n: 2, of: OF, minutes: 2,
    // The profile as the demo shop first had it, so the lesson can fill it in again.
    async before(h) {
      await booksOff(h);
      await h.page.goto(new URL('/app/settings/business/profile', h.base).href);
      await h.page.locator('#pf-description').fill('Skincare and make-up.');
      await h.page.locator('main input[name="lang_pt"]').uncheck({ force: true });
      await h.page.locator('#profile-form button.send').click();
      await h.page.waitForLoadState('networkidle').catch(() => {});
    },
    title: { en: 'Tell Nomi about your business' },
    subtitle: { en: 'Your business profile, done in two minutes' },
    learn: { en: ['Where your profile lives', 'Describing what you sell', 'Your country, town and languages', 'Saving it'] },
    next: { en: 'Add your products and prices' },
    beats: [
      { say: { en: 'Let us set up your business profile. It takes two minutes, and it is the single best thing you can do for great replies.' } },

      { chapter: { en: 'Your profile' },
        say: { en: 'Open your menu and choose Settings. Everything about your business lives in this one tidy window.' },
        async act(h) { await h.go('/app'); await h.tap('button[data-profile-menu]'); await h.look('#me-pop a[href^="/app/settings"]', { en: ['Settings', 'Behind your name'] }); } },
      { say: { en: 'Business profile is first on the list. This is where Nomi learns who it is speaking for.' },
        async act(h) { await h.press('#me-pop a[href^="/app/settings"]'); await h.look('main a[href="/app/settings/business/profile"]', { en: ['Business profile', 'First on the list'] });
          await h.wait(3200); await h.press('main a[href="/app/settings/business/profile"]'); } },

      { chapter: { en: 'What you sell' },
        say: { en: 'In What you sell, describe your shop the way you would to a new friend. A sentence or two is plenty.' },
        async act(h) { await h.look('#pf-description', { en: ['What you sell', 'In your own words'] });
          await h.type('#pf-description', 'Clean skincare and make-up, made in small batches in Austin. Vegan, cruelty-free and gentle on sensitive skin.'); } },
      { say: { en: 'Nomi reads this before every reply. The clearer you are here, the more it sounds just like you.' },
        async act(h) { await h.look('#pf-description', { en: ['Read before every reply', 'Clear here, natural there'] }); } },

      { chapter: { en: 'Where and languages' },
        say: { en: 'Next, your country and your town, so customers get answers that fit where you are.' },
        async act(h) { await h.look({ around: ['#bk-country', '#pf-location'] }, { en: ['Country and town', 'Answers that fit your place'] }); } },
      { say: { en: 'Then choose the languages you serve, and Nomi will answer each customer in theirs. Yes, really.' },
        async act(h) { await h.look({ around: [withText(h, 'main label.chkbox', 'English'), withText(h, 'main label.chkbox', 'Русский')] }, { en: ['Languages served', 'Each customer, in theirs'] });
          await h.wait(1600); await h.tap(withText(h, 'main label.chkbox', 'Português')); } },

      { chapter: { en: 'Save' },
        say: { en: 'Press Save, and that is it. Your profile works for you in every reply from now on.' },
        async act(h) { await h.look('#profile-form button.send', { en: ['Save', 'One press, and you are done'] }); await h.wait(2600); await h.press('#profile-form button.send'); } },
      { say: { en: 'Want to go further? Your name, website and contact details are right below, whenever you like.' },
        async act(h) { await h.look('main #more', { en: ['More about your business', 'Add it any time'] }); } },

      { say: { en: 'Beautiful. Nomi now knows who you are. Next, let us add your products and prices.' } },
    ],
  },

  products: {
    n: 3, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Add your products and prices' },
    subtitle: { en: 'One product, or your whole list at once' },
    learn: { en: ['Adding one product', 'Options and other names', 'Bringing in a whole list', 'Your catalogue'] },
    next: { en: 'Connect where your customers write' },
    beats: [
      { say: { en: 'Now for the fun part: your products. Once they are in, Nomi answers price questions in seconds, and always with your numbers.' } },

      { chapter: { en: 'Add a product' },
        say: { en: 'Open Products, then Add. You can add one product now, or bring in your whole list at once.' },
        async act(h) { await h.go('/app/products'); await h.press('main a[href="/app/products/add"]'); await h.look('main section.pa-one', { en: ['Add one product', 'Four short fields'] }); } },
      { say: { en: 'Start with one. Give it the name your customers know.' },
        async act(h) { await h.look('main form.pa-one-form input[name="name"]', { en: ['Name', 'As customers know it'] }); await h.type('main form.pa-one-form input[name="name"]', 'Rose Glow Serum'); } },
      { say: { en: 'Add the price. This is the price Nomi will quote, to the cent.' },
        async act(h) { await h.look('main form.pa-one-form input[name="price"]', { en: ['Price', 'What Nomi will quote'] }); await h.type('main form.pa-one-form input[name="price"]', '38'); } },

      { chapter: { en: 'Options and names' },
        say: { en: 'Sizes, shades or colours go in Options, so Nomi can answer which one, too.' },
        async act(h) { await h.look('main form.pa-one-form textarea[name="options"]', { en: ['Options', 'Sizes, shades, colours'] }); await h.type('main form.pa-one-form textarea[name="options"]', '30 ml, 50 ml'); } },
      { say: { en: 'And if customers call it something else, add those names. Nomi will recognise every one of them.' },
        async act(h) { await h.look('main form.pa-one-form textarea[name="customerNames"]', { en: ['More names', 'What customers call it'] }); await h.type('main form.pa-one-form textarea[name="customerNames"]', 'rose serum, glow serum'); } },
      { say: { en: 'Press Add product. Done. That one is ready to sell.' },
        async act(h) { await h.look('main form.pa-one-form button.send', { en: ['Add product', 'Ready to sell'] }); await h.wait(1500); await h.press('main form.pa-one-form button.send'); } },

      { chapter: { en: 'A whole list' },
        say: { en: 'Have a long list? Paste it, photograph it, or let Nomi read your online store. It does the typing for you.' },
        async act(h) { await h.go('/app/products/add'); await h.look({ around: [withText(h, 'main summary', 'Paste your list'), withText(h, 'main summary', 'add a file from your store')] }, { en: ['Add many at once', 'Paste, photo, store or file'] }); } },
      { say: { en: 'No price list yet? One button sends every price question to you instead. Nothing is ever guessed.' },
        async act(h) { await h.look('main form[action="/app/products/prices-to-me"] button', { en: ['Prices can go to you', 'Nothing is ever guessed'] }); } },

      { chapter: { en: 'Your catalogue' },
        say: { en: 'And here is your catalogue. Always up to date, and yours to change at any time.' },
        async act(h) { await h.go('/app/products'); await h.look('main section.products-page', { en: ['Your catalogue', 'Change it any time'] }); } },

      { say: { en: 'Your shop is on the shelf. Next, we will connect the places where your customers write to you.' } },
    ],
  },

  channels: {
    n: 4, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Connect where your customers write' },
    subtitle: { en: 'Instagram, WhatsApp and your store, in one place' },
    learn: { en: ['The Channels board', 'What Connected means', 'Opening a channel', 'Your store and your own alerts'] },
    next: { en: 'Your first reply, and going live' },
    beats: [
      { say: { en: 'Time to open the doors. In this lesson, you will connect the places your customers already use, so every message lands in Nomi.' } },

      { chapter: { en: 'Channels' },
        say: { en: 'Open Settings, then Channels. On the left is where your customers write to you: Instagram and WhatsApp.' },
        async act(h) { await h.go('/app/settings/channels'); await h.look('section.sb-side-in', { en: ['Where your customers write', 'Every place, one board'] }); } },
      { say: { en: 'Each one shows its state at a glance. Connected means messages are already flowing in.' },
        async act(h) { await h.look('a.sb-link[href="/app/settings/channels/whatsapp"]', { en: ['Connected', 'Messages are flowing in'] }); } },

      { chapter: { en: 'Open a channel' },
        say: { en: 'Tap a channel to open it, and you see exactly where its connection stands.' },
        async act(h) { await h.go('/app/settings/channels'); await h.press('a.sb-link[href="/app/settings/channels/whatsapp"]'); await h.look('main #connection', { en: ['Connection', 'Exactly where it stands'] }); } },
      { say: { en: 'Below, Nomi lists what is left to do, step by step, with honest notes on what the channel allows. No surprises later.' },
        async act(h) { await h.look('main #reach', { en: ['What is left to do', 'Step by step, no surprises'] }); } },

      { chapter: { en: 'Your store and alerts' },
        say: { en: 'Back on the board, the right side is where you sell. Connect your store, and Nomi can look up orders for your customers.' },
        async act(h) { await h.go('/app/settings/channels'); await h.look('section.sb-side-out', { en: ['Where you sell', 'Your store, connected'] }); } },
      { say: { en: 'One last thing. Add your own number for notifications, and Nomi tells you the moment a customer needs you.' },
        async act(h) { await h.look('a.srow[href*="notifications"]', { en: ['Your number', 'Know the moment you are needed'] }); } },

      { say: { en: 'You are connected. Next comes the exciting one: your very first reply.' } },
    ],
  },

  'first-reply': {
    n: 5, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Your first reply, and going live' },
    subtitle: { en: 'Try it safely, approve a reply, switch it on' },
    learn: { en: ['Practice, your rehearsal room', 'Reading a reply Nomi wrote', 'Send, edit or take over', 'The going live checklist'] },
    next: { en: 'Teach Nomi, and choose how much it does alone' },
    beats: [
      { say: { en: 'This is the moment it all comes together. You will try Nomi safely, approve your first reply, and see what going live looks like.' } },

      { chapter: { en: 'Practice' },
        say: { en: 'Start in Practice. Here you play the customer, and nothing ever leaves this page. It is your private rehearsal room.' },
        async act(h) { await h.go('/app/assistant/practice'); await h.look('main form.msgbar', { en: ['Practice', 'You play the customer'] }); } },
      { say: { en: 'Not sure what to ask? Try this gives you the questions real customers send. Pick one, and see how Nomi answers.' },
        async act(h) { await h.look({ around: [withText(h, 'main h2', 'Try this'), h.page.locator('main form[action="/app/sandbox/try"]').nth(3)] }, { en: ['Try this', 'Real questions, ready to send'] }); } },

      { chapter: { en: 'A real reply' },
        say: { en: 'Now a real one. Emma asked about a skin tint on Instagram, and Nomi has already drafted the answer.' },
        async act(h) { await h.go(EMMA); await h.look('main #approve', { en: ['Nomi drafted', 'Waiting for your OK'] }); } },
      { say: { en: 'Read it. Love it? Wonderful. Want to change a word? Just type. It is your voice, after all.' },
        async act(h) { await h.look('main #reply', { en: ['The reply', 'Change any word'] }); await h.wait(2400); await h.add('main #reply', ' Want me to set one aside for you?'); } },
      { say: { en: 'And you can always see why. Nomi shows what it understood, and where each fact came from. No black box.' },
        async act(h) { await h.tap('main details.reading summary'); await h.look('main details.reading', { en: ['How Nomi read this', 'Every fact has a source'] }); } },
      { say: { en: 'When you are happy, press Send. Or hand it to yourself and take over. You decide, every single time.' },
        async act(h) { await h.look('main #approve .acts', { en: ['Send, or Hand to me', 'You decide, every time'] }); } },

      { chapter: { en: 'Going live' },
        say: { en: 'Ready for more? Going live is a short checklist. Nomi checks each step for you, and tells you exactly what is left.' },
        async act(h) { await h.go('/app/assistant/go-live'); await h.look({ around: [h.page.locator('main #list h2.gs-h').nth(0), h.page.locator('main #list h2.gs-h').nth(4)] }, { en: ['Going live', 'A short, honest checklist'] }); } },
      { say: { en: 'When everything is done, one button starts Nomi answering your customers. And one button stops it, any time you want.' },
        async act(h) { await h.look(withText(h, 'main button', 'Start answering customers'), { en: ['Start answering', 'And stop, any time'] }); } },

      { say: { en: 'And that is it. You are set up, and Nomi is ready to work beside you. The next lessons show you how to teach it, keep your books, and bring in your team.' } },
    ],
  },

  teach: {
    n: 6, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Teach Nomi, and choose how much it does alone' },
    subtitle: { en: 'Your answers, your rules' },
    learn: { en: ['Asking as a customer', 'Teaching a fact in your words', 'Learning from answers you give', 'The three reply permissions'] },
    next: { en: 'Books: invoices, spending and reports' },
    beats: [
      { say: { en: 'Nomi gets better every time you teach it. In this lesson, you will give it answers in your own words, and decide how much it does without you.' } },

      { chapter: { en: 'Knowledge' },
        say: { en: 'Open Knowledge. At the top, ask anything as a customer would, and see exactly what Nomi would say. A safe little test, any time.' },
        async act(h) { await h.go('/app/assistant/knowledge'); await h.look('main #ask', { en: ['Ask it as a customer', 'See the answer first'] }); } },
      { say: { en: 'Below, Nomi suggests the questions customers of a shop like yours usually ask. Answer each one once, and it remembers for good.' },
        async act(h) { await h.look('main #starter', { en: ['Questions worth answering', 'Once, and it remembers'] }); } },

      { chapter: { en: 'Teach a fact' },
        say: { en: 'To add something yourself, press Teach a fact.' },
        async act(h) { await h.tap(withText(h, 'main summary.btn', 'Teach a fact')); await h.look('main form#teach', { en: ['Teach a fact', 'A title and an answer'] }); } },
      { say: { en: 'Give it a short title, then the answer, just as you would say it. That is all it takes.' },
        async act(h) { await h.type('main form#teach input[name="label"]', 'Free shipping'); await h.type('main form#teach textarea[name="content"]', 'Shipping is free on every order over $50.'); } },
      { say: { en: 'Press Teach, and from the very next message, Nomi answers with your words.' },
        async act(h) { await h.look('main form#teach button.send', { en: ['Teach', 'Your words, from now on'] }); } },
      { say: { en: 'Even better: when you answer a customer by hand, Nomi offers to learn that answer too.' },
        async act(h) { await h.look('main form.teach[action="/app/knowledge/answers/teach"]', { en: ['Answers people gave', 'Teach it with one press'] }); } },

      { chapter: { en: 'Reply permissions' },
        say: { en: 'Now, how much should Nomi do alone? Reply permissions gives you three simple levels.' },
        async act(h) { await h.go('/app/assistant/permissions'); await h.look('main #on-her-own .set-rows', { en: ['Reply permissions', 'Three simple levels'] }); } },
      { say: { en: 'Everything waits for me. Nomi writes, and you approve every reply. The perfect place to start.' },
        async act(h) { await h.look(h.page.locator('main label.level').nth(0), { en: ['Everything waits for me', 'The perfect place to start'] }); } },
      { say: { en: 'Next, Nomi chats on its own, but anything about a price still waits for you.' },
        async act(h) { await h.look(h.page.locator('main label.level').nth(1), { en: ['Nomi talks, prices wait', 'A confident middle step'] }); } },
      { say: { en: 'And when you trust it fully, Nomi handles prices too, always inside the limits you set.' },
        async act(h) { await h.look(h.page.locator('main label.level').nth(2), { en: ['Nomi handles prices too', 'Inside your limits'] }); } },
      { say: { en: 'Move up whenever you feel ready, and step back in a second. You are always the boss.' },
        async act(h) { await h.look('main #on-her-own .set-rows', { en: ['Change it any time', 'You are always the boss'] }); } },

      { say: { en: 'Now Nomi learns from you every day. Next, a look at Books, where your sales turn into clean accounts.' } },
    ],
  },

  books: {
    n: 7, of: OF, minutes: 2, before: booksOff, after: booksOff, start: '/app/settings/books/switch',
    title: { en: 'Books: invoices, spending and reports' },
    subtitle: { en: 'Your accounts, right next to your sales' },
    learn: { en: ['Turning Books on', 'The five setup steps', 'Invoices and spending', 'Reports for you and your accountant'] },
    next: { en: 'Bring in your team' },
    beats: [
      { say: { en: 'Nomi does more than talk. Books keeps your invoices, receipts and reports in one place, right next to your sales. Let us switch it on.' } },

      { chapter: { en: 'Turn it on' },
        say: { en: 'Books is optional, and it starts switched off. Find it in Settings, and press Turn on Books.' },
        async act(h) { await h.go('/app/settings/books/switch'); await h.look(withText(h, 'main button', 'Turn on Books'), { en: ['Turn on Books', 'One press'] }); await h.wait(3600); await h.press(withText(h, 'main button', 'Turn on Books')); } },
      { say: { en: 'Nomi gives you five short steps: your country and tax, starting balances, accounts and your bank. Do them once, at your own pace.' },
        async act(h) { await h.look('main #setup', { en: ['Setting up', 'Five short steps, done once'] }); } },

      { chapter: { en: 'Get paid' },
        say: { en: 'Get paid is where your invoices live. Create one in a minute, send it, and see what is still owed at a glance.' },
        async act(h) { await h.press('a[href="/app/books/invoices"]'); await h.look('main section.books-invoices', { en: ['Invoices', 'Sent, paid and still owed'] }); } },
      { say: { en: 'And here is something lovely. When you confirm an order in a chat, Nomi drafts the invoice for you.' },
        async act(h) { await h.look(withText(h, 'main a', 'New invoice'), { en: ['New invoice', 'Or let an order draft it'] }); } },

      { chapter: { en: 'Spending' },
        say: { en: 'Spending keeps your costs. Drop in a receipt or a bill, and Nomi reads it for you. You just check, and save.' },
        async act(h) { await h.press('a[href="/app/books/spending"]'); await h.look('main #receipts', { en: ['Receipts and bills', 'Nomi reads, you check'] }); } },
      { say: { en: 'Rent, ads, subscriptions? Nomi proposes each one on its day. You just say yes.' },
        async act(h) { await h.look('main #recurring', { en: ['Costs that come back', 'Proposed on the day'] }); } },

      { chapter: { en: 'Reports' },
        say: { en: 'And Reports turns it all into answers. Profit and loss, money in and out, the tax you owe. Ready whenever you are.' },
        async act(h) { await h.press('a[href="/app/books/reports"]'); await h.look(h.page.locator('main section.ba-hub').nth(0), { en: ['Reports to open', 'Your numbers, in plain words'] }); } },
      { say: { en: 'Need to share them? Download the full books for your accountant in one click.' },
        async act(h) { await h.look(h.page.locator('main section.ba-hub').nth(1), { en: ['Files to download', 'Ready for your accountant'] }); } },

      { say: { en: 'Sales and books, finally in one place. One lesson left: bringing in your team.' } },
    ],
  },

  team: {
    n: 8, of: OF, minutes: 2, before: booksOff,
    title: { en: 'Bring in your team' },
    subtitle: { en: 'Invite people, set roles, share the work' },
    learn: { en: ['Who is on your team', 'Inviting someone and giving a role', 'Sharing customers fairly', 'Roles in plain words'] },
    next: { en: 'Open Nomi, and say hello to your customers' },
    beats: [
      { say: { en: 'Selling is a team sport. In this last lesson, you will invite your people, give each one the right role, and let Nomi share the work fairly.' } },

      { chapter: { en: 'People' },
        say: { en: 'Open Settings, then Team. Everyone who can sign in to your shop is listed right here.' },
        async act(h) { await h.go('/app/settings/team'); await h.look('main table.team-table', { en: ['People', 'Everyone with a sign-in'] }); } },
      { say: { en: 'Press Invite someone, add a name and an e-mail, and they get their own sign-in. No shared passwords, ever.' },
        async act(h) { await h.look(withText(h, 'main a, main summary, main button', 'Invite'), { en: ['Invite someone', 'Their own sign-in'] }); } },

      { say: { en: 'Give each person a role. A team member answers customers. A team lead can also look after the team.' },
        async act(h) { await h.look({ around: ['main form.tm-role select', 'main form.tm-role button'] }, { en: ['Role', 'Team member or team lead'] }); } },

      { chapter: { en: 'Sharing the work' },
        say: { en: 'Turn on Hand-offs in turn, and Nomi passes waiting customers to your team one by one. Fair, and automatic.' },
        async act(h) { await h.look('main #turn', { en: ['Hand-offs in turn', 'Fair, and automatic'] }); } },
      { say: { en: 'And with Who sees what, each teammate can see only their own customers, if you prefer it that way.' },
        async act(h) { await h.look('main #sees', { en: ['Who sees what', 'Private, if you prefer'] }); } },

      { chapter: { en: 'Roles' },
        say: { en: 'Every role is spelled out in plain words, so everyone knows exactly what they can do.' },
        async act(h) { await h.look('main #roles', { en: ['Roles', 'In plain words'] }); } },

      { say: { en: 'That is the whole course. You are set up, your team is in, and Nomi is ready. Go and enjoy it. We are right here whenever you need us.' } },
    ],
  },
};
