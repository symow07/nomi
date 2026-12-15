/**
 * HELP'S COURSE: "Getting started with Nomi", lesson by lesson. Read by tools/help-voice.mjs (the spoken lines) and
 * tools/record-help.mjs (what is shown under each line).
 *
 * A lesson is a list of beats. Each beat may say a line (`say`, per language), name a chapter (`chapter`, shown on
 * the chapter bar), point out a part of the page with a callout (`act` returns the callout's words), and does
 * whatever it shows on the real page. The first beat plays over the title card and the last over the recap card.
 *
 * Written for a shop that sells to people (CLAUDE.md §0): a customer, never a buyer; no quotes, minimums or factory.
 */

export const VOICE = {
  model: 'gpt-4o-mini-tts',
  voice: 'marin',
  instructions: {
    en: 'Warm, clear and unhurried, like a friendly product guide in a software tutorial. Natural pauses between sentences. Smile in the voice, never salesy.',
  },
};

export const COURSE = { en: 'Getting started with Nomi' };

const EMMA = '/app/inbox/bea70000-0000-4000-8000-00000000c23d';

export const LESSONS = {
  welcome: {
    n: 1, of: 5, minutes: 2,
    title: { en: 'Welcome to Nomi' },
    subtitle: { en: 'A quick tour of where everything lives' },
    learn: { en: ['Today, your home page', 'The Inbox and a reply that waits for you', 'Customers, products and reports', 'Where settings and help are'] },
    next: { en: 'Set up your business profile' },
    beats: [
      { say: { en: 'Welcome to Nomi. In the next two minutes, we will take a quick tour, so you know where everything lives before you set up your shop.' } },

      { chapter: { en: 'Today' },
        say: { en: 'This is Today, your home page. It shows how your shop is doing right now: conversations, replies, orders and sales.' },
        async act(h) { await h.go('/app'); return h.look(h.near('Nomi today', 'section', 460), { en: ['Today', 'Your shop at a glance'] }); } },
      { say: { en: 'Customers waiting for you are counted up here. One tap takes you straight to them.' },
        async act(h) { return h.look(h.page.locator('main a', { hasText: /waiting for you/i }).first(), { en: ['Waiting for you', 'Who needs you now'] }); } },

      { chapter: { en: 'Inbox' },
        say: { en: 'The Inbox brings every conversation together. WhatsApp, Instagram, Messenger and e-mail, all in one list.' },
        async act(h) { await h.press('nav a[href="/app/inbox"]'); return h.look({ rows: 'main ul.sp-rows', n: 3 }, { en: ['Inbox', 'Every channel, one list'] }); } },
      { say: { en: 'Needs you puts the customers who are waiting on you first, and each one shows why.' },
        async act(h) { return h.look(h.page.locator('main a', { hasText: /Needs you/ }).first(), { en: ['Needs you', 'Waiting customers first'] }); } },
      { say: { en: 'Open a conversation to see the whole chat. When Nomi writes a reply that needs your OK, it waits right here.' },
        async act(h) { await h.go(EMMA); return h.look('main #approve', { en: ['A reply that waits', 'Nomi wrote it; you decide'] }); } },
      { say: { en: 'Send it as it is, change the words first, or take the conversation over yourself. Nothing goes out until you say so.' },
        async act(h) { return h.look(h.page.locator('main #approve button', { hasText: 'Send' }).first(), { en: ['Send', 'Or edit, or hand it to you'] }); } },

      { chapter: { en: 'Customers and products' },
        say: { en: 'Customers keeps everyone who has written to you, with their conversations and orders in one place.' },
        async act(h) { await h.press('nav a[href="/app/customers"]'); return h.look({ rows: 'main ul.ca-customers', n: 4 }, { en: ['Customers', 'Everyone who wrote to you'] }); } },
      { say: { en: 'Products is your catalogue. Nomi only quotes the prices you set here, and never goes below your lowest price.' },
        async act(h) { await h.press('nav a[href="/app/products"]'); return h.look('main section.products-page', { en: ['Products', 'Your prices, and only yours'] }); } },

      { chapter: { en: 'Reports' },
        say: { en: 'Reports shows how sales and replies are going, compared with last month.' },
        async act(h) { await h.press('nav a[href="/app/results"]'); return h.look(h.page.locator('main section.results-section').first(), { en: ['Reports', 'This month against last'] }); } },

      { chapter: { en: 'Settings and help' },
        say: { en: 'Your settings, your team, and Help are all behind your name, in one menu.' },
        async act(h) { await h.go('/app'); await h.page.locator('button[data-profile-menu]').first().click(); await h.wait(400); return h.look('#me-pop', { en: ['Your menu', 'Settings, team and Help'] }); } },

      { say: { en: 'That is the tour. Next, you will set up your business profile, so Nomi knows exactly who it speaks for.' } },
    ],
  },
};
