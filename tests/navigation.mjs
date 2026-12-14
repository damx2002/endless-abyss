// Exercise the real navigation; never reveal hidden panels by editing DOM in a test.
export async function openTab(page, tab) {
  const target = tab === 'settings' ? 'visual-settings' : tab;
  await page.locator(`.rpg-nav a[href="#${target}"]`).click();
}
export async function blockProduction(context) {
  // These regressions cover the classic adventure selected in the voyage menu.
  await context.addInitScript(()=>sessionStorage.setItem("abyss-mode","classic"));
  await context.route('**/*', route => {
    const host = new URL(route.request().url()).hostname;
    return ['127.0.0.1', 'localhost', '[::1]'].includes(host) ? route.continue() : route.abort();
  });
}
export async function openInventorySettings(page) {
  if (!(await page.locator('#inventory-settings').evaluate(el=>el.open)))
    await page.locator('#inventory-settings summary').click();
}
export async function loadInventoryItem(page,id) {
  const target=page.locator(`[data-item="${id}"]`);
  while(!(await target.count())&&await page.locator('#load-more').isVisible())
    await page.locator('#load-more').click();
  await target.waitFor();
}
