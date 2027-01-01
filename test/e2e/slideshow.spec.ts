import { expect, test, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'secret';
const QUIZ_SLIDE = 3;
const CODE_SLIDE = 4;
const MORE_INFO_SLIDE = 6;
const FRAGMENTS_SLIDE = 8;

async function openSlideshow(page: Page, slide = 0) {
  await page.goto(`/#/${slide}`);
  await expect(page.locator('.reveal.ready')).toBeVisible();
}

async function openToolbar(page: Page) {
  const toggle = page.locator('.btn-show-tools');
  if ((await toggle.getAttribute('aria-expanded')) === 'false') {
    await toggle.click();
  }
}

async function becomePresenter(page: Page) {
  await openToolbar(page);
  await page.getByLabel('Mode').selectOption('presenter');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByLabel('Mode')).toHaveValue('presenter');
}

/** Pages in separate browser contexts, like different people in the audience */
async function newPage(browser: Browser) {
  const context = await browser.newContext();
  return context.newPage();
}

test('loads chapters in alphabetical order and runs presentation scripts', async ({ page }) => {
  await openSlideshow(page);
  await expect(page).toHaveTitle('E2E slideshow');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('heading', { name: 'Introduction' })).toBeVisible();
  // Set by the presentation script when the "loaded" event is dispatched
  await expect(page.locator('body')).toHaveAttribute('data-total-slides', '10');
});

test('asks the presenter password in a masked field', async ({ page }) => {
  await openSlideshow(page);
  await openToolbar(page);
  await page.getByLabel('Mode').selectOption('presenter');

  const password = page.getByLabel('Password');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toBeFocused();

  await password.fill('wrong');
  await password.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Wrong password');

  // Escape cancels without opening reveal.js overview
  await password.press('Escape');
  await expect(password).toBeHidden();
  await expect(page.getByLabel('Mode')).toHaveValue('spectator');
  await expect(page.locator('.reveal')).not.toHaveClass(/overview/);

  await becomePresenter(page);
});

test('remembers presenter mode after reloading the page', async ({ page }) => {
  await openSlideshow(page);
  await becomePresenter(page);

  await page.reload();
  await expect(page.locator('.reveal.ready')).toBeVisible();
  await expect(page.getByLabel('Mode')).toHaveValue('presenter');
});

test('spectators follow the presenter immediately', async ({ browser }) => {
  const presenter = await newPage(browser);
  const spectator = await newPage(browser);

  await openSlideshow(presenter);
  await becomePresenter(presenter);
  await presenter.getByRole('button', { name: 'Hide tools' }).click();
  await presenter.keyboard.press('ArrowRight');
  await expect(presenter).toHaveURL(/#\/1$/);

  await openSlideshow(spectator);
  await openToolbar(spectator);
  // Click the visual switch, which covers the checkbox
  await spectator.locator('label.switch').click();
  await expect(spectator.getByLabel('Auto slide')).toBeChecked();
  await expect(spectator).toHaveURL(/#\/1$/);

  await presenter.keyboard.press('ArrowRight');
  await expect(spectator).toHaveURL(/#\/2$/);
});

test('spectators follow the fragments of the presenter', async ({ browser }) => {
  const presenter = await newPage(browser);
  const spectator = await newPage(browser);
  const first = spectator.locator('.fragment', { hasText: 'First step' });
  const second = spectator.locator('.fragment', { hasText: 'Second step' });

  await openSlideshow(presenter, FRAGMENTS_SLIDE);
  await becomePresenter(presenter);
  await presenter.getByRole('button', { name: 'Hide tools' }).click();
  await presenter.keyboard.press('ArrowRight');

  // Joining late: the steps already shown are visible
  await openSlideshow(spectator);
  await openToolbar(spectator);
  await spectator.locator('label.switch').click();
  await expect(first).toHaveClass(/visible/);
  await expect(second).not.toHaveClass(/visible/);

  await presenter.keyboard.press('ArrowRight');
  await expect(second).toHaveClass(/visible/);
  await presenter.keyboard.press('ArrowLeft');
  await expect(second).not.toHaveClass(/visible/);
  await presenter.keyboard.press('ArrowLeft');
  await expect(first).not.toHaveClass(/visible/);

  // Back from the next slide: reveal.js shows every step again
  await presenter.keyboard.press('ArrowRight');
  await presenter.keyboard.press('ArrowRight');
  await presenter.keyboard.press('ArrowRight');
  await expect(spectator).toHaveURL(new RegExp(`#/${FRAGMENTS_SLIDE + 1}$`));
  await presenter.keyboard.press('ArrowLeft');
  await expect(spectator).toHaveURL(new RegExp(`#/${FRAGMENTS_SLIDE}/0/1$`));
  await expect(second).toHaveClass(/visible/);
});

test('presenter shows and hides quiz results instead of answering', async ({ browser }) => {
  const presenter = await newPage(browser);
  const spectator = await newPage(browser);
  const blinkCounter = presenter.locator('label[for="input-blink"] .counter');
  const geckoCounter = presenter.locator('label[for="input-gecko"] .counter');

  await openSlideshow(presenter, QUIZ_SLIDE);
  await becomePresenter(presenter);

  // The presenter cannot answer, and the results are hidden by default
  await expect(presenter.locator('#input-blink')).toBeDisabled();
  await expect(presenter.getByRole('button', { name: 'Submit' })).toBeHidden();
  await expect(blinkCounter).toBeHidden();

  await openSlideshow(spectator, QUIZ_SLIDE);
  await expect(spectator.getByRole('button', { name: 'Show results' })).toHaveCount(0);
  await spectator.locator('label[for="input-blink"]').click();
  await spectator.getByRole('button', { name: 'Submit' }).click();
  await expect(spectator.locator('#input-blink')).toBeDisabled();

  // Answers are counted while the results are hidden
  await presenter.getByRole('button', { name: 'Show results' }).click();
  await expect(blinkCounter).toHaveText('1');
  await expect(geckoCounter).toHaveText('0');

  await presenter.getByRole('button', { name: 'Hide results' }).click();
  await expect(blinkCounter).toBeHidden();
});

test('prepares Prism line highlights before the presentation script runs', async ({ page }) => {
  await openSlideshow(page, CODE_SLIDE);

  // data-line follows data-start's numbering: Prism needs the offset, unless the author sets it
  await expect(page.locator('#numbered')).toHaveAttribute('data-offset-at-load', '44');
  await expect(page.locator('#explicit')).toHaveAttribute('data-offset-at-load', '10');
  await expect(page.locator('#plain')).toHaveAttribute('data-offset-at-load', 'none');
});

test('measures Prism line highlights again when a slide is displayed', async ({ page }) => {
  await openSlideshow(page, CODE_SLIDE);

  // Only the current slide is measured: the other ones are hidden, so they have no height yet
  await expect(page.locator('#numbered')).toHaveAttribute('data-highlighted', '1');
  await expect(page.locator('#explicit')).not.toHaveAttribute('data-highlighted', /.*/);

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#explicit')).toHaveAttribute('data-highlighted', '1');
  await expect(page.locator('#plain')).toHaveAttribute('data-highlighted', '1');

  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#numbered')).toHaveAttribute('data-highlighted', '2');
});

test('opens the optional content of a slide without controlling the slideshow', async ({
  page,
}) => {
  await openSlideshow(page, MORE_INFO_SLIDE);
  const dialog = page.getByRole('dialog', { name: 'Details' });
  const open = page.getByRole('button', { name: 'En savoir plus' });
  await expect(dialog).toBeHidden();

  await open.click();
  await expect(dialog).toBeVisible();
  await expect(page.getByText('Optional content')).toBeVisible();
  // Measured when the slide is displayed, then when the dialog is opened
  await expect(page.locator('#in-dialog')).toHaveAttribute('data-highlighted', '2');

  // Keys scroll or close the dialog, even when the focus is on its text
  await page.getByText('Optional content').click();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`#/${MORE_INFO_SLIDE}$`));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.reveal')).not.toHaveClass(/overview/);

  // The slideshow gets its keys back
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`#/${MORE_INFO_SLIDE + 1}$`));
  await page.getByRole('button', { name: 'Second topic' }).click();
  await expect(page.getByText('Second content')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByText('Second content')).toBeHidden();

  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.more-info-buttons button')).toHaveCount(0);
});

test('closes the optional content when following the presenter to another slide', async ({
  browser,
}) => {
  const presenter = await newPage(browser);
  const spectator = await newPage(browser);
  await openSlideshow(presenter, MORE_INFO_SLIDE);
  await becomePresenter(presenter);
  await openSlideshow(spectator, MORE_INFO_SLIDE);
  await openToolbar(spectator);
  await spectator.locator('label.switch').click();
  await expect(spectator.getByLabel('Auto slide')).toBeChecked();
  await spectator.getByRole('button', { name: 'En savoir plus' }).click();
  await expect(spectator.getByText('Optional content')).toBeVisible();

  await presenter.evaluate(() => (location.hash = '#/0'));
  await expect(spectator).toHaveURL(/#\/(0)?$/);
  await expect(spectator.getByText('Optional content')).toBeHidden();
});

test('opens the optional content after reveal.js created the slides again', async ({ page }) => {
  test.setTimeout(10_000);
  await openSlideshow(page, MORE_INFO_SLIDE);
  const open = page.getByRole('button', { name: 'En savoir plus' });
  const close = page.getByRole('button', { name: 'Fermer' });
  await open.click();
  await close.click();

  // reveal.js scroll view, used on narrow screens
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(page.locator('.reveal-scroll')).toBeVisible();
  // Changing the view may move to a neighbouring slide
  await page
    .locator('.scroll-page', { has: page.getByRole('heading', { name: 'Single' }) })
    .evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
  await open.click();
  await expect(page.getByText('Optional content')).toBeVisible();
  await close.click();
  await expect(page.getByText('Optional content')).toBeHidden();

  await page.setViewportSize({ width: 780, height: 390 });
  await expect(page.locator('.reveal-scroll')).toHaveCount(0);
  await page.evaluate((slide) => (location.hash = `#/${slide}`), MORE_INFO_SLIDE);
  await open.click();
  await expect(page.getByText('Optional content')).toBeVisible();
  await close.click();
  await expect(page.getByText('Optional content')).toBeHidden();
});

test('toolbar can be used with the keyboard', async ({ page }) => {
  await openSlideshow(page);

  // Hidden tools are skipped: the first focusable element is the toolbar button
  await page.keyboard.press('Tab');
  const toggle = page.getByRole('button', { name: 'Show tools' });
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Hide tools' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await page.getByLabel('Mode').focus();
  await page.keyboard.press('Tab');
  const follow = page.getByLabel('Auto slide');
  await expect(follow).toBeFocused();
  await page.keyboard.press('Space');
  await expect(follow).toBeChecked();
});

test('renders all slides for PDF printing without the toolbar or more-info buttons', async ({
  page,
}) => {
  await page.goto('/?print-pdf');
  await expect(page.locator('.reveal.ready')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/reveal-print/);
  // All 10 slides + 2 fragment steps = 12 PDF pages
  await expect(page.locator('.pdf-page')).toHaveCount(12);
  await expect(page.locator('#toolbar')).toBeHidden();
  await expect(page.locator('.more-info-buttons')).toBeHidden();

  // Prism line highlights across every slide are measured once the print layout is ready
  await expect(page.locator('#numbered')).toHaveAttribute('data-highlighted', '1');
  await expect(page.locator('#explicit')).toHaveAttribute('data-highlighted', '1');
  await expect(page.locator('#plain')).toHaveAttribute('data-highlighted', '1');

  // Wrapper height expands to fit all PDF pages rather than clipping to one slide
  const heights = await page.evaluate(() => ({
    app: document.getElementById('revealexpress')!.getBoundingClientRect().height,
    firstPage: document.querySelector('.pdf-page')!.getBoundingClientRect().height,
  }));
  expect(heights.app).toBeGreaterThan(heights.firstPage * 2);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#toolbar')).toBeHidden();
  await expect(page.locator('.more-info-buttons')).toBeHidden();
});

test('hides the toolbar and more-info buttons when printing directly', async ({ page }) => {
  await openSlideshow(page, MORE_INFO_SLIDE);
  await expect(page.locator('#toolbar')).toBeVisible();
  await expect(page.locator('.more-info-buttons')).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#toolbar')).toBeHidden();
  await expect(page.locator('.more-info-buttons')).toBeHidden();
});
