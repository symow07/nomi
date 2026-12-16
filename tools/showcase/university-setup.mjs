/**
 * Rule 204 — the university showcase, the part an office does in the app: how it serves applicants (the questions a
 * services workspace answers), the promises it makes, the words it avoids, going live and how much Nomi sends alone.
 * Called by `tools/showcase.mjs setup university` against a local build and a local server.
 */
import { chromium } from 'playwright';

export async function setup({ base, code }) {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/login`);
  await page.request.post(`${base}/login`, { form: { code } });
  const submit = async (url, action, values) => {
    await page.goto(`${base}${url}`);
    await page.evaluate(([action, vals]) => {
      const f = [...document.forms].find((x) => x.getAttribute('action') === action);
      if (!f) throw new Error(`no form ${action}`);
      for (const [k, v] of Object.entries(vals)) for (const e of [...f.elements].filter((x) => x.name === k)) {
        if (e.type === 'radio' || e.type === 'checkbox') e.checked = Array.isArray(v) ? v.includes(e.value) : e.value === v; else e.value = v;
      }
      HTMLFormElement.prototype.submit.call(f);
    }, [action, values]);
    await page.waitForLoadState('networkidle');
  };
  const told = {
    offered: 'English-taught and Chinese-taught bachelor’s and master’s degrees, a Chinese language programme (per semester), summer school, rooms on campus, airport pick-up and help with visas and residence permits for international students.',
    area: 'Applicants from every country; studies on the Xiaoheshan campus in Hangzhou, China.',
    duration: 'Bachelor’s four years, master’s two to three years, Chinese language one or more semesters. Applications are reviewed in four to six weeks.',
    payment: 'Fees are paid by international bank transfer to the account in the admission package, or by card at registration. The application fee is paid online when applying and is not refunded; tuition refunds on withdrawal are decided by the finance office.',
    next_step: 'Apply online with your documents, pay the application fee, then wait for the admission letter and JW202 form by EMS; then apply for the X1 visa.',
  };
  for (const [q, text] of Object.entries(told)) {
    await page.goto(`${base}/app/assistant/selling/${q}`);
    const action = await page.evaluate(() => [...document.forms].map((f) => f.getAttribute('action')).find((a) => a && a.includes('/selling/')));
    if (action) await submit(`/app/assistant/selling/${q}`, action, { told: text });
  }
  // A services workspace has no returns or delivery promises to answer: what it refunds is told under payment.
  for (const [term, note] of [['guaranteed admission', 'Only the admissions committee decides; never promise a place.'], ['guaranteed scholarship', 'Scholarships are decided by their committees.'], ['work visa', 'Students hold study visas; part-time work needs approval.']]) {
    await submit('/app/assistant/promises', '/app/settings/forbidden', { term, note });
  }
  await submit('/app/assistant/go-live', '/app/onboarding/attest', { which: 'owner_ready' });
  await submit('/app/assistant/permissions', '/app/assistant/permissions/save', { level: 'talks' });
  await browser.close();
}
