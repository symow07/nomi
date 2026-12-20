/** Optional settings controls, loaded by the shell only inside the Settings window.
 * Without this module the directory, all seven time ranges, Save and Cancel remain native. */
export const SETTINGS_SCRIPT = `
  const doc = document;
  // Let Tab follow the visual order in the settings sidebar, including the search field.
  const findSetting = doc.querySelector('.sect:not(.sa-directory) .sa-find');
  if (findSetting) {
    const groupNav = findSetting.previousElementSibling;
    const overview = findSetting.nextElementSibling;
    if (groupNav && overview) {
      groupNav.before(findSetting, overview);
      const active = groupNav.querySelector('a[aria-current]');
      if (active && groupNav.clientHeight) {
        const y = active.getBoundingClientRect().top - groupNav.getBoundingClientRect().top;
        if (y + active.offsetHeight > groupNav.clientHeight) groupNav.scrollTop = y - groupNav.clientHeight / 3;
      }
    }
  }
  // Without script these jump to the corresponding task. With it one tap opens the destination.
  doc.querySelectorAll('.sa-menu a[data-task]').forEach(function (link) {
    const task = doc.getElementById(link.hash.slice(1));
    if (task && task.closest('.sa-tasks')) link.setAttribute('href', task.getAttribute('href'));
  });
  // Tasks also remain in their normal categories. Leave deep links and the script-free view expanded.
  const tasks = doc.querySelector('.sa-tasks');
  if (tasks && !location.hash && matchMedia('(max-width:720px)').matches) tasks.open = false;
  const weekForm = doc.querySelector('form#hours-form');
  if (weekForm) {
    const copyWeek = weekForm.querySelector('[data-week-copy]');
    if (copyWeek) {
      const feedback = weekForm.querySelector('[data-week-status]');
      const clear = () => { feedback.textContent = ''; };
      weekForm.addEventListener('input', clear);
      weekForm.addEventListener('reset', clear);
      copyWeek.hidden = false;
      copyWeek.addEventListener('click', function () {
        const openDays = weekForm.querySelectorAll('.wk-day input[type=checkbox]:checked');
        if (openDays.length < 2) return;
        const first = openDays[0].closest('.wk-day').querySelectorAll('input[type=time]');
        if (!first[0].value || !first[1].value) {
          first[first[0].value ? 1 : 0].focus();
          return;
        }
        for (let j = 1; j < openDays.length; j++) {
          const pair = openDays[j].closest('.wk-day').querySelectorAll('input[type=time]');
          pair[0].value = first[0].value;
          pair[1].value = first[1].value;
        }
        first[0].dispatchEvent(new Event('input', { bubbles:true }));
        feedback.textContent = feedback.dataset.copied;
      });
      function available() {
        copyWeek.disabled = weekForm.querySelectorAll('.wk-day input[type=checkbox]:checked').length < 2;
      }
      available();
      weekForm.addEventListener('change', available);
      weekForm.addEventListener('reset', function () { setTimeout(available, 0); });
    }
  }
`;
