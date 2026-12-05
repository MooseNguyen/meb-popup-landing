import { expect, test } from '@playwright/test';
import { TEST_FORM_URL } from '../playwright.config';

const ZONE_PRICES = {
  A1: '900.000đ',
  A2: '900.000đ',
  B1: '800.000đ',
  B2: '700.000đ',
  C1: '650.000đ',
  C2: '600.000đ',
  C3: '500.000đ',
} as const;

test.describe('content', () => {
  test('shows the event essentials and every zone price', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /^The Holiday Edit/ })).toBeVisible();
    await expect(page.getByText('Thứ Sáu 15 đến Chủ nhật 17, tháng 1 năm 2027')).toBeVisible();
    await expect(page.getByText('5 Trần Quý Khoách, P. Tân Định, TP.HCM')).toBeVisible();

    for (const [zone, price] of Object.entries(ZONE_PRICES)) {
      const button = page.locator(`button[data-zone="${zone}"]`);
      await expect(button).toContainText(price);
    }
    await expect(page.getByText('Meb nhận 5% tổng doanh thu')).toBeVisible();
  });

  test('every register link opens the configured Google Form safely', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('[data-register-link]');
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', TEST_FORM_URL);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('share-preview metadata uses absolute URLs and valid structured data', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://meb-popup.example.com/og-image.jpg',
    );
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    const event = JSON.parse(jsonLd ?? '{}') as { '@type'?: string; startDate?: string; endDate?: string };
    expect(event).toMatchObject({ '@type': 'Event', startDate: '2027-01-15', endDate: '2027-01-17' });
  });
});

test.describe('motion', () => {
  test('the hero entrance plays once and leaves the heading as it was', async ({ page }) => {
    await page.goto('/');
    const title = page.locator('.hero__title');
    await expect(title).toHaveCSS('opacity', '1');
    await expect(title.locator('.word')).toHaveCount(0, { timeout: 5_000 });
    await expect(title).toHaveText('The Holiday Edit Pop-up tuyển khoảng 30 local brand');
  });

  test('the statement moment mounts', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-moments-ready', '1');
    await expect(page.locator('[data-moment][data-moment-failed]')).toHaveCount(0);
  });

  test('the statement is written in as it is scrolled through, then Tân Định is highlighted', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-moments-ready', '1');
    const statement = page.locator('.statement');
    const words = statement.locator('.mo-w');
    const place = statement.locator('strong');
    const highlightWidth = () => place.evaluate((el) => getComputedStyle(el).backgroundSize.split(' ')[0]);

    expect(await statement.locator('.mo-w.is-on').count()).toBe(0);
    // drawn without the script, the stroke shrinks away once the moment mounts
    await expect.poll(highlightWidth).toBe('0px');

    // scroll until the statement's bottom is well above the middle of the screen
    await statement.evaluate((section) => {
      const text = section.querySelector('.mo-wh__text') as HTMLElement;
      window.scrollTo(0, text.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.3);
    });
    await expect.poll(() => statement.locator('.mo-w.is-on').count()).toBe(await words.count());
    await expect.poll(highlightWidth).toBe('100%');
  });

  test('reduced motion shows the statement whole, highlighted, and the photos still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-moments-ready', '1');
    const statement = page.locator('.statement');
    await expect.poll(() => statement.locator('.mo-w:not(.is-on)').count()).toBe(0);
    await expect(statement.locator('strong')).not.toHaveCSS('background-size', /^0px/);
    for (const photo of await page.locator('.photo-frame img').all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveCSS('translate', 'none');
      await expect(photo).toHaveCSS('scale', 'none');
    }
  });

  test('photos drift against their frame while it crosses the screen', async ({ page }) => {
    await page.goto('/');
    const photo = page.locator('.benefits__photo img');
    const drift = () => photo.evaluate((img) => parseFloat(getComputedStyle(img).translate.split(' ')[1] ?? '0'));
    await page.locator('.benefits__photo').evaluate((frame) => frame.scrollIntoView({ block: 'end' }));
    const entering = await drift();
    await page.locator('.benefits__photo').evaluate((frame) => frame.scrollIntoView({ block: 'start' }));
    await expect.poll(drift).toBeGreaterThan(entering);
  });

  test('on a wide screen the text column outruns the photo beside it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'wide screens only: on a phone only the photo drifts in its frame');
    await page.goto('/');
    const inner = page.locator('.brands__inner');
    // How far the text column sits above the photo frame; it grows as the text leads and the photo trails
    const lead = () =>
      inner.evaluate((grid) => {
        const text = grid.querySelector('.parallax')!.getBoundingClientRect();
        const photo = grid.querySelector('.photo-frame')!.getBoundingClientRect();
        return photo.top - text.top;
      });
    // From the grid's top touching the bottom edge to its bottom touching the top edge
    await inner.evaluate((grid) => scrollTo(0, grid.getBoundingClientRect().top + scrollY - innerHeight + 2));
    const entering = await lead();
    await inner.evaluate((grid) => scrollTo(0, grid.getBoundingClientRect().bottom + scrollY - 2));
    // Each layer moves 16vh the other way over the crossing, so they pass each other by 32vh
    const passed = await page.evaluate(() => innerHeight * 0.3);
    await expect.poll(async () => (await lead()) - entering).toBeGreaterThan(passed);
  });

  test('on a phone the text stands still while the photo drifts', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('/');
    await page.locator('.brands').evaluate((section) => section.scrollIntoView({ block: 'start' }));
    await expect(page.locator('.brands .parallax')).toHaveCSS('translate', 'none');
    await expect(page.locator('.brands__photo')).toHaveCSS('translate', 'none');
  });

  test('reduced motion keeps the text columns and photo frames still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const layer of await page.locator('.parallax, .register__text, .photo-frame').all()) {
      await layer.scrollIntoViewIfNeeded();
      await expect(layer).toHaveCSS('translate', 'none');
    }
  });

  test('the pinned tour starts at the top of its section, with no empty screen above it', async ({ page }) => {
    await page.goto('/');
    const tour = page.locator('[data-tour]');
    await expect(tour).toHaveClass(/is-live/);

    await tour.evaluate((section) => window.scrollTo(0, (section as HTMLElement).offsetTop));
    const pin = tour.locator('.tour__pin');
    await expect.poll(() => pin.evaluate((box) => Math.abs(box.getBoundingClientRect().top))).toBeLessThanOrEqual(1);
  });

  test('scrolling through the tour lays each polaroid on the pile and shows its room', async ({ page }) => {
    await page.goto('/');
    const tour = page.locator('[data-tour]');
    await expect(tour).toHaveClass(/is-live/);

    // Past the first drop (about 1 / 3.4 of the travel) but before the second photo is halfway
    await tour.evaluate((section) => {
      const travel = section.getBoundingClientRect().height - window.innerHeight;
      window.scrollTo(0, (section as HTMLElement).offsetTop + travel * 0.4);
    });
    const chapters = tour.locator('.tour__ch');
    await expect(chapters.nth(1)).toHaveClass(/is-on/);
    await expect(tour.locator('.tour__ch.is-on')).toHaveCount(1);
    await expect(chapters.nth(1).locator('.tour__photo')).toHaveAttribute('style', /--drop-y: 0\.0px/);
    await expect(chapters.nth(1).getByRole('heading', { level: 3 })).toHaveCSS('opacity', '1');
  });

  test('in-page links glide to their section and move keyboard focus there', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Xem khu vực và giá' }).click();
    const zones = page.locator('#khu-vuc');
    await expect(zones).toBeFocused();
    await expect(zones).toBeInViewport();
    expect(new URL(page.url()).hash).toBe('#khu-vuc');
  });

  test('only a mouse or trackpad gets smooth wheel scrolling; touch scrolls natively', async ({ page, isMobile }) => {
    await page.goto('/');
    const html = page.locator('html');
    // set by setupReveal, which runs after setupSmoothScroll: the scripts have run
    await expect(html).toHaveClass(/reveal-ready/);
    if (isMobile) await expect(html).not.toHaveClass(/lenis/);
    else await expect(html).toHaveClass(/lenis/);
  });

  test('reduced motion shows every room and the whole statement at rest, without smooth scrolling', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/m-enter/);
    await expect(html).not.toHaveClass(/lenis/);
    await expect(html).toHaveAttribute('data-moments-ready', '1');

    const tour = page.locator('[data-tour]');
    await expect(tour).not.toHaveClass(/is-live/);
    for (const name of ['Phòng kính mặt trước', 'Sân giếng trời', 'Sảnh trong', 'Phòng lounge trên lầu']) {
      await expect(tour.getByRole('heading', { level: 3, name })).toBeVisible();
    }
    await expect(tour.locator('.tour__photo img')).toHaveCount(4);

    const words = page.locator('[data-moment="word-highlight"] .mo-w');
    expect(await words.count()).toBeGreaterThan(10);
    await expect(page.locator('[data-moment="word-highlight"] .mo-w:not(.is-on)')).toHaveCount(0);
  });
});

test.describe('section reveal', () => {
  test('a section reveals its contents once it scrolls into view', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/reveal-ready/);
    const requirements = page.locator('.requirements');
    await expect(requirements).not.toHaveClass(/is-revealed/);

    await requirements.scrollIntoViewIfNeeded();
    await expect(requirements).toHaveClass(/is-revealed/);
    for (const card of await requirements.locator('.note-card').all()) {
      await expect(card).toHaveCSS('opacity', '1');
    }
  });

  test('a page opened at #dang-ky shows the register call', async ({ page }) => {
    await page.goto('/#dang-ky');
    await expect(page.locator('.footer')).toHaveClass(/is-revealed/);
    await expect(page.getByRole('link', { name: /Mở form đăng ký/ })).toHaveCSS('opacity', '1');
  });

  test('keyboard focus shows a section before it is scrolled into view', async ({ page }) => {
    await page.goto('/');
    const zone = page.locator('button[data-zone="A1"]');
    await zone.focus();
    await expect(page.locator('.zones')).toHaveClass(/is-revealed/);
    await expect(zone).toHaveCSS('opacity', '1');
  });

  test('reduced motion hides nothing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveClass(/reveal-ready/);
    await expect(page.locator('.benefits [data-reveal]').first()).toHaveCSS('opacity', '1');
  });
});

test.describe('decoration', () => {
  test('uses the handwritten faces for title, headings and reading text', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCSS('font-family', /^"Dancing Script"/);
    await expect(page.locator('h2').first()).toHaveCSS('font-family', /^"Patrick Hand"/);
    await expect(page.locator('body')).toHaveCSS('font-family', /^Mali/);
  });

  test('a line of text takes the same room in each fallback font as in its web font', async ({ page }) => {
    await page.goto('/');
    // The fallbacks promise matching glyph metrics, not identical line breaks: a
    // paragraph can still wrap one word differently at some widths. So one
    // unwrapped line of the page's own text is compared, width and height.
    const pairs = [
      ['700 32px "Dancing Script"', '700 32px "Dancing Script Fallback"'],
      ['400 32px "Patrick Hand"', '400 32px "Patrick Hand Fallback"'],
      ['400 32px Mali', '400 32px "Mali Fallback"'],
      ['600 32px Mali', '600 32px "Mali Fallback"'],
    ];
    const ratios = await page.evaluate(async (fontPairs) => {
      const sample = document.querySelector('.hero__lead')?.textContent?.trim() ?? '';
      const lineBox = (font: string) => {
        const line = document.createElement('span');
        line.style.cssText = `position:absolute;white-space:nowrap;line-height:normal;font:${font}`;
        line.textContent = sample;
        document.body.append(line);
        const { width, height } = line.getBoundingClientRect();
        line.remove();
        return { width, height };
      };
      await Promise.all(fontPairs.map(([webFont]) => document.fonts.load(webFont, sample)));
      return fontPairs.map(([webFont, fallbackFont]) => {
        const web = lineBox(webFont);
        const fallback = lineBox(fallbackFont);
        return { font: webFont, width: fallback.width / web.width, height: fallback.height / web.height };
      });
    }, pairs);
    for (const { font, width, height } of ratios) {
      expect(width, `${font} width`).toBeCloseTo(1, 1);
      expect(height, `${font} height`).toBeCloseTo(1, 1);
    }
  });

  test('drawings and note cards hold still while the page scrolls, then move again', async ({ page }) => {
    await page.goto('/');
    // Only what is on screen runs at all. With the sheet's corner drawing in
    // view, at least one note card is on screen too, on phones and desktops.
    const corner = page.locator('.brands .doodle--corner');
    await corner.scrollIntoViewIfNeeded();
    const drawing = corner.locator('img');
    const note = page.locator('.brands .note[data-decor-live]').first();
    await expect(drawing).toHaveCSS('animation-play-state', 'running');
    // the float is the last of a note's three animations
    await expect(note).toHaveCSS('animation-play-state', /running$/);

    // Scrolled and read in one task: the pause lasts only 150ms after the last
    // scroll event, which a slow test machine could miss between two steps.
    const whileScrolling = await page.evaluate(() => {
      window.dispatchEvent(new Event('scroll'));
      const playState = (selector: string) =>
        getComputedStyle(document.querySelector(selector)!).animationPlayState.split(', ').at(-1);
      return {
        root: document.documentElement.classList.contains('is-scrolling'),
        drawing: playState('.brands .doodle--corner img'),
        note: playState('.brands .note[data-decor-live]'),
      };
    });
    expect(whileScrolling).toEqual({ root: true, drawing: 'paused', note: 'paused' });

    await expect(page.locator('html')).not.toHaveClass(/is-scrolling/);
    await expect(drawing).toHaveCSS('animation-play-state', 'running');
    await expect(note).toHaveCSS('animation-play-state', /running$/);
  });

  test('garlands are drawn but hidden from assistive technology', async ({ page }) => {
    await page.goto('/');
    const garlands = page.locator('[data-garland]');
    expect(await garlands.count()).toBeGreaterThanOrEqual(8);
    for (const garland of await garlands.all()) {
      await expect(garland).toHaveAttribute('aria-hidden', 'true');
      // a garland CSS leaves out on narrow screens (the tour's) has nothing to draw into
      const shown = await garland.evaluate((box) => getComputedStyle(box).display !== 'none');
      await expect(garland.locator('svg')).toHaveCount(shown ? 1 : 0);
    }
    for (const doodle of await page.locator('.doodle').all()) {
      await expect(doodle).toHaveAttribute('aria-hidden', 'true');
      await expect(doodle.locator('img')).toHaveAttribute('alt', '');
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Đăng ký giữ chỗ', exact: true })).toBeVisible();
  });

  test('garlands stand still under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const item = page.locator('.zones .garland__item').first();
    await item.scrollIntoViewIfNeeded();
    await expect(item).toHaveCSS('animation-name', 'none');
    const drawing = page.locator('.zones > .doodle img').first();
    await drawing.scrollIntoViewIfNeeded();
    await expect(drawing).toHaveCSS('animation-name', 'none');
  });

  test('corner drawings move only while they are on screen', async ({ page }) => {
    await page.goto('/');
    const balloon = page.locator('.benefits > .doodle').first();
    await expect(balloon).not.toHaveAttribute('data-decor-live');
    await balloon.scrollIntoViewIfNeeded();
    await expect(balloon).toHaveAttribute('data-decor-live');
    await expect(balloon.locator('img')).toHaveCSS('animation-play-state', 'running');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(balloon).not.toHaveAttribute('data-decor-live');
    await expect(balloon.locator('img')).toHaveCSS('animation-play-state', 'paused');
  });

  test('note cards float only while they are on screen', async ({ page }) => {
    await page.goto('/');
    const sheet = page.locator('.benefits .note');
    const floatState = () =>
      sheet.evaluate(
        (note) => note.getAnimations().find((a) => (a as CSSAnimation).animationName === 'note-float')?.playState,
      );
    await expect(sheet).not.toHaveAttribute('data-decor-live');
    expect(await floatState()).toBe('paused');
    await sheet.scrollIntoViewIfNeeded();
    await expect(sheet).toHaveAttribute('data-decor-live');
    await expect.poll(floatState).toBe('running');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(sheet).not.toHaveAttribute('data-decor-live');
    await expect.poll(floatState).toBe('paused');
  });

  test('note cards stand still under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const note of await page.locator('.note').all()) {
      await note.scrollIntoViewIfNeeded();
      await expect(note).toHaveCSS('animation-name', 'none');
    }
  });

  test('phones show three drawings in every section but the tour', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('/');
    const counts = await page.evaluate(countDrawings);
    expect(counts).toEqual([3, 3, 0, 3, 3, 3, 3, 3]);
    await expect(page.locator('.hero__snap')).toBeHidden();
  });

  test('wide screens show at least eight drawings in every section', async ({ page, isMobile }) => {
    test.skip(isMobile, 'wide screens only');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const counts = await page.evaluate(countDrawings);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(8);
  });

  test('no drawing covers text', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/reveal-ready/);
    // the hero's drawings are measured where they rest, after their entrance;
    // loops and scroll-linked motion (the note cards' settle) never finish on their own
    await page.waitForFunction(() =>
      document.getAnimations().every((animation) => {
        const timing = animation.effect?.getTiming();
        return (
          animation.playState !== 'running' ||
          timing?.iterations === Infinity ||
          !(animation.timeline instanceof DocumentTimeline)
        );
      }),
    );
    expect(await page.evaluate(drawingsOverText)).toEqual([]);
  });

  test('the hero pile drifts with the mouse pointer', async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    await page.goto('/');
    await expect(page.locator('.hero__snap img')).toBeVisible();
    // the scripts have run (the section reveal marks the page when it is ready)
    await expect(page.locator('html')).toHaveClass(/reveal-ready/);
    const balloon = page.locator('.hero__deco--balloon');
    const box = await page.locator('.hero').boundingBox();
    if (!box) throw new Error('the hero has no box');
    await page.mouse.move(box.x + box.width - 10, box.y + 400);
    await expect.poll(() => balloon.evaluate((el) => getComputedStyle(el).translate)).not.toMatch(/^(none|0px)$/);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
    await expect.poll(() => balloon.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px)$/);
  });

  test('the hero pile stays put under reduced motion', async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const box = await page.locator('.hero').boundingBox();
    if (!box) throw new Error('the hero has no box');
    await page.mouse.move(box.x + box.width - 10, box.y + 400);
    await expect(page.locator('.hero')).not.toHaveAttribute('style', /--hero-x/);
    await expect(page.locator('.hero__deco--balloon img')).toHaveCSS('animation-name', 'none');
  });

  test('drawings in the side margins never widen the page', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('zone picker', () => {
  test('can be used with the keyboard alone', async ({ page }) => {
    await page.goto('/');
    const a2 = page.locator('button[data-zone="A2"]');
    await a2.focus();
    await page.keyboard.press('Enter');

    await expect(a2).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('button[data-zone="A1"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-zone-summary]')).toHaveText('Đã chọn A2: Sân giếng trời, 900.000đ / ngày');
  });

  test('3D map loads when scrolled into view and stays in sync with the list', async ({ page }) => {
    await page.goto('/');
    const map = page.locator('.zone-map');
    await expect(map).toHaveAttribute('data-state', 'idle');

    await map.scrollIntoViewIfNeeded();
    await expect(map).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await expect(map.locator('canvas')).toBeVisible();

    await page.locator('button[data-zone="C2"]').click();
    await expect(map.locator('.zone-label.is-selected')).toHaveText('C2');
  });

  test('falls back to a photo when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl' || type === 'webgl2') return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await page.goto('/');
    const map = page.locator('.zone-map');
    await map.scrollIntoViewIfNeeded();

    await expect(map).toHaveAttribute('data-state', 'fallback');
    await expect(map.locator('img')).toBeVisible();
    await expect(map.getByText('không hiển thị được sơ đồ 3D')).toBeVisible();

    await page.locator('button[data-zone="B1"]').click();
    await expect(page.locator('[data-zone-summary]')).toContainText('B1');
  });
});

test.describe('zone map shader failure', () => {
  test('falls back to a photo when the GPU cannot compile the shaders', async ({ page }) => {
    await page.addInitScript(() => {
      const LINK_STATUS = 0x8b82;
      for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
        const original = proto.getProgramParameter;
        proto.getProgramParameter = function (this: WebGLRenderingContext, program: WebGLProgram, name: number) {
          if (name === LINK_STATUS) return false;
          return original.call(this, program, name) as unknown;
        } as typeof original;
      }
    });
    await page.goto('/');
    const map = page.locator('.zone-map');
    await map.scrollIntoViewIfNeeded();

    await expect(map).toHaveAttribute('data-state', 'fallback', { timeout: 15_000 });
    await expect(map.locator('img')).toBeVisible();
    await expect(map.locator('canvas')).toHaveCount(0);
  });
});

test.describe('mobile layout', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile only');

  test('has no horizontal overflow', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('sticky register button appears after the hero and hides at the final call to action', async ({ page }) => {
    await page.goto('/');
    const sticky = page.locator('.sticky-cta');
    await expect(sticky).toHaveAttribute('data-visible', 'false');

    await page.locator('.requirements').scrollIntoViewIfNeeded();
    await expect(sticky).toHaveAttribute('data-visible', 'true');

    await page.locator('.register').scrollIntoViewIfNeeded();
    await expect(sticky).toHaveAttribute('data-visible', 'false');
  });
});

// How many drawings each section shows: corner and margin drawings, not the
// ones inside a heading or a paper sheet
function countDrawings(): number[] {
  return [...document.querySelectorAll('main > section, body > footer')].map(
    (section) =>
      [...section.querySelectorAll('.doodle:not(.doodle--inline, .doodle--corner)')].filter(
        (doodle) => getComputedStyle(doodle).display !== 'none',
      ).length,
  );
}

// Every drawing that lies over a line of visible text, by more than a sliver
function drawingsOverText(): string[] {
  const lines: { rect: DOMRect; text: string }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!node.textContent?.trim() || !parent || parent.closest('[aria-hidden="true"], .visually-hidden, script')) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) lines.push({ rect, text: node.textContent.trim().slice(0, 30) });
  }
  const hits: string[] = [];
  for (const doodle of document.querySelectorAll<HTMLElement>('.doodle:not(.doodle--inline)')) {
    if (getComputedStyle(doodle).display === 'none') continue;
    const box = doodle.getBoundingClientRect();
    for (const { rect, text } of lines) {
      const x = Math.min(box.right, rect.right) - Math.max(box.left, rect.left);
      const y = Math.min(box.bottom, rect.bottom) - Math.max(box.top, rect.top);
      if (x > 4 && y > 4) hits.push(`${doodle.querySelector('img')?.getAttribute('src')} over "${text}"`);
    }
  }
  return hits;
}
