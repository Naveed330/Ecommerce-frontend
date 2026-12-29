const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const LandingSection = require('../models/LandingSection');
const storage = require('../services/fileUploadService');

const uploads = [];
const deletions = [];
mock.method(storage, 'uploadFile', async (file) => {
  const key = `uploaded/${file.originalname}`;
  uploads.push(key);
  return { key, url: `https://cdn.example.com/${key}` };
});
mock.method(storage, 'deleteFile', async (key) => { deletions.push(key); });
const controller = require('../controllers/landingPageController');

test.beforeEach(() => {
  uploads.length = 0;
  deletions.length = 0;
});

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function setup(t, items = [], type = 'HERO_GRID') {
  const section = new LandingSection({ type, items });
  t.mock.method(section, 'save', async () => section);
  t.mock.method(section, 'deleteOne', async () => ({}));
  t.mock.method(LandingSection, 'findById', () => ({
    select(fields) {
      assert.match(fields, /\+items.logoKey/);
      assert.match(fields, /\+items.backgroundVideoKey/);
      assert.match(fields, /\+items.mobileImageKey/);
      return this;
    },
    then(resolve, reject) { return Promise.resolve(section).then(resolve, reject); },
  }));
  const req = {
    params: { id: String(section._id), itemId: String(section.items[0]?._id || '') },
    body: {},
    files: {},
  };
  return { section, req, res: response() };
}

function file(name, mimetype) {
  return [{ originalname: name, mimetype, size: 12, buffer: Buffer.from('test fixture') }];
}

function savedItem() {
  return {
    title: 'Original campaign',
    imageUrl: '/original.jpg',
    imageKey: 'old/background',
    secondaryImageUrl: '/product.png',
    secondaryImageKey: 'old/product',
    logoUrl: '/logo.png',
    logoKey: 'old/logo',
    backgroundVideoUrl: '/background.mp4',
    backgroundVideoKey: 'old/video',
  };
}

test('create hero accepts localized copy and all four media uploads without exposing keys', async (t) => {
  const { section, req, res } = setup(t);
  req.body = {
    title: 'New campaign', titleAr: 'Arabic title',
    tagline: '  A new season  ', taglineAr: 'Arabic tagline',
    badge: 'Flash sale', buttonLabel: 'Shop now', linkUrl: '/store/category',
  };
  req.files = {
    image: file('background.jpg', 'image/jpeg'),
    secondaryImage: file('product.png', 'image/png'),
    logo: file('logo.png', 'image/png'),
    backgroundVideo: file('background.mp4', 'video/mp4'),
  };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 201);
  assert.equal(section.items.length, 1);
  assert.equal(res.body.item.tagline, 'A new season');
  assert.equal(res.body.item.taglineAr, 'Arabic tagline');
  assert.equal(res.body.item.badge, 'Flash sale');
  for (const field of ['image', 'secondaryImage', 'logo', 'backgroundVideo']) {
    assert.match(res.body.item[`${field}Url`], /^https:\/\/cdn.example.com\//);
    assert.equal(res.body.item[`${field}Key`], undefined);
    assert.ok(section.items[0][`${field}Key`]);
  }
  assert.equal(uploads.length, 4);
});

test('text-only updates preserve every existing asset', async (t) => {
  const { section, req, res } = setup(t, [savedItem()]);
  req.body = { tagline: 'Updated tagline', badge: 'Weekend sale' };
  await controller.updateItem(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(section.items[0].backgroundVideoKey, 'old/video');
  assert.equal(section.items[0].logoKey, 'old/logo');
  assert.equal(res.body.item.tagline, 'Updated tagline');
  assert.deepEqual(uploads, []);
  assert.deepEqual(deletions, []);
});

test('replacement uploads win over removal flags and delete only replaced assets', async (t) => {
  const { section, req, res } = setup(t, [savedItem()]);
  req.body = { removeLogo: 'true', removeBackgroundVideo: 'true' };
  req.files = {
    logo: file('replacement.png', 'image/png'),
    backgroundVideo: file('replacement.webm', 'video/webm'),
  };
  await controller.updateItem(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(section.items[0].logoKey, 'uploaded/replacement.png');
  assert.equal(section.items[0].backgroundVideoKey, 'uploaded/replacement.webm');
  assert.deepEqual(deletions.sort(), ['old/logo', 'old/video']);
  assert.equal(res.body.item.backgroundVideoKey, undefined);
});

test('removing video and logo leaves the background poster and product image intact', async (t) => {
  const { section, req, res } = setup(t, [savedItem()]);
  req.body = { removeLogo: 'true', removeBackgroundVideo: 'true' };
  await controller.updateItem(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(section.items[0].logoUrl, null);
  assert.equal(section.items[0].backgroundVideoUrl, null);
  assert.equal(section.items[0].imageUrl, '/original.jpg');
  assert.equal(section.items[0].secondaryImageUrl, '/product.png');
  assert.deepEqual(deletions.sort(), ['old/logo', 'old/video']);
});

test('failed save cleans newly uploaded assets but preserves the old stored assets', async (t) => {
  const { section, req, res } = setup(t, [savedItem()]);
  t.mock.method(section, 'save', async () => {
    const error = new Error('Invalid campaign');
    error.name = 'ValidationError';
    throw error;
  });
  req.files = { backgroundVideo: file('replacement.mp4', 'video/mp4') };
  await controller.updateItem(req, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(deletions, ['uploaded/replacement.mp4']);
});

test('deleting an item cleans every managed media asset', async (t) => {
  const { section, req, res } = setup(t, [savedItem()]);
  await controller.deleteItem(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(section.items.length, 0);
  assert.deepEqual(deletions.sort(), ['old/background', 'old/logo', 'old/product', 'old/video']);
});

test('deleting a section cleans every managed media asset', async (t) => {
  const { req, res } = setup(t, [savedItem()]);
  await controller.deleteSection(req, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(deletions.sort(), ['old/background', 'old/logo', 'old/product', 'old/video']);
});

test('rejects invalid media before uploading anything', async (t) => {
  const { req, res } = setup(t);
  req.files = {
    image: file('background.jpg', 'image/jpeg'),
    backgroundVideo: file('movie.mov', 'video/quicktime'),
  };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /MP4 or WebM/);
  assert.deepEqual(uploads, []);
});

test('rejects a non-image logo', async (t) => {
  const { req, res } = setup(t);
  req.files = { logo: file('logo.pdf', 'application/pdf') };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(uploads, []);
});

test('a fourth banner becomes an extra main slide instead of being rejected', async (t) => {
  const { section, req, res } = setup(t, [{ title: 'Main' }, { title: 'Side 1' }, { title: 'Side 2' }]);
  req.body = { title: 'Second slide' };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.item.placement, 'MAIN');
  // Legacy banners are pinned to their original positional roles.
  assert.deepEqual(section.items.map((item) => item.placement), ['MAIN', 'SIDE', 'SIDE', 'MAIN']);
});

test('rejects a third side card and a ninth main slide', async (t) => {
  const sides = setup(t, [{ placement: 'MAIN' }, { placement: 'SIDE' }, { placement: 'SIDE' }]);
  sides.req.body = { placement: 'SIDE' };
  await controller.createItem(sides.req, sides.res);
  assert.equal(sides.res.statusCode, 400);
  assert.match(sides.res.body.message, /at most 2 side cards/);

  const slides = setup(t, Array.from({ length: 8 }, () => ({ placement: 'MAIN' })));
  slides.req.body = { placement: 'MAIN' };
  await controller.createItem(slides.req, slides.res);
  assert.equal(slides.res.statusCode, 400);
  assert.match(slides.res.body.message, /at most 8 main slides/);
});

test('moving a banner to a full placement is rejected on update', async (t) => {
  const { req, res } = setup(t, [{ placement: 'MAIN' }, { placement: 'SIDE' }, { placement: 'SIDE' }]);
  req.body = { placement: 'SIDE' };
  await controller.updateItem(req, res);
  assert.equal(res.statusCode, 400);
});

test('hero presentation fields and schedule are validated and saved', async (t) => {
  const { section, req, res } = setup(t);
  req.body = {
    placement: 'main', textTheme: 'light', textAlign: 'center', overlayOpacity: '45',
    altText: 'Oud campaign', altTextAr: 'حملة العود',
    startsAt: '2026-12-01T00:00:00.000Z', endsAt: '2026-12-31T23:59:00.000Z',
  };
  req.files = { mobileImage: file('mobile.jpg', 'image/jpeg') };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 201);
  const item = section.items[0];
  assert.equal(item.placement, 'MAIN');
  assert.equal(item.textTheme, 'LIGHT');
  assert.equal(item.textAlign, 'CENTER');
  assert.equal(item.overlayOpacity, 45);
  assert.equal(item.altTextAr, 'حملة العود');
  assert.equal(item.mobileImageKey, 'uploaded/mobile.jpg');
  assert.equal(res.body.item.mobileImageKey, undefined);
  assert.match(res.body.item.mobileImageUrl, /mobile\.jpg$/);

  const backwards = response();
  req.files = {};
  req.body = { startsAt: '2026-12-10', endsAt: '2026-12-01' };
  await controller.createItem(req, backwards);
  assert.equal(backwards.statusCode, 400);
  assert.match(backwards.body.message, /endsAt must be after startsAt/);

  const badTheme = response();
  req.body = { textTheme: 'NEON' };
  await controller.createItem(req, badTheme);
  assert.equal(badTheme.statusCode, 400);
});

test('hero-only fields and mobile images are rejected for other section types', async (t) => {
  const fields = setup(t, [], 'PROMO_DUO');
  fields.req.body = { placement: 'MAIN' };
  await controller.createItem(fields.req, fields.res);
  assert.equal(fields.res.statusCode, 400);

  const media = setup(t, [], 'PROMO_DUO');
  media.req.files = { mobileImage: file('mobile.jpg', 'image/jpeg') };
  await controller.createItem(media.req, media.res);
  assert.equal(media.res.statusCode, 400);
  assert.deepEqual(uploads, []);
});

test('hero settings are validated and only accepted by hero grids', async (t) => {
  const { section, req, res } = setup(t, []);
  req.body = { heroSettings: JSON.stringify({ layout: 'full_width', autoplay: false, intervalSeconds: 9 }) };
  await controller.updateSection(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(section.heroSettings.layout, 'FULL_WIDTH');
  assert.equal(section.heroSettings.autoplay, false);
  assert.equal(section.heroSettings.intervalSeconds, 9);

  const tooFast = response();
  req.body = { heroSettings: { intervalSeconds: 1 } };
  await controller.updateSection(req, tooFast);
  assert.equal(tooFast.statusCode, 400);

  const promo = setup(t, [], 'PROMO_DUO');
  promo.req.body = { heroSettings: { layout: 'GRID' } };
  await controller.updateSection(promo.req, promo.res);
  assert.equal(promo.res.statusCode, 400);
});

test('public hero hides banners outside their schedule and keeps resolved placements stable', async (t) => {
  const day = 24 * 60 * 60 * 1000;
  const section = new LandingSection({
    type: 'HERO_GRID',
    heroSettings: { layout: 'GRID', autoplay: true, intervalSeconds: 8 },
    items: [
      { title: 'Upcoming', placement: 'MAIN', startsAt: new Date(Date.now() + day) },
      { title: 'Always on', placement: 'MAIN', clicks: 12 },
      { title: 'Expired side', placement: 'SIDE', endsAt: new Date(Date.now() - day) },
      { title: 'Running side', placement: 'SIDE', startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day) },
    ],
  });
  t.mock.method(LandingSection, 'find', () => ({
    sort() { return this; },
    populate() { return this; },
    async lean() { return [section.toObject()]; },
  }));
  const res = response();
  await controller.getPublicLandingPage({}, res);
  const hero = res.body.sections[0];
  assert.deepEqual(hero.items.map((item) => [item.title, item.placement]), [['Always on', 'MAIN'], ['Running side', 'SIDE']]);
  assert.equal(hero.items[0].clicks, undefined, 'click counts stay private');
  assert.deepEqual(hero.heroSettings, { layout: 'GRID', autoplay: true, intervalSeconds: 8 });
});

test('click tracking increments the matching live hero banner', async (t) => {
  const calls = [];
  t.mock.method(LandingSection, 'updateOne', async (filter, update) => {
    calls.push({ filter, update });
    return { matchedCount: String(filter['items._id']).endsWith('1') ? 1 : 0 };
  });
  const ok = response();
  ok.end = function end() { return this; };
  const itemId = '64b000000000000000000001';
  await controller.trackItemClick({ params: { itemId } }, ok);
  assert.equal(ok.statusCode, 204);
  assert.deepEqual(calls[0].update, { $inc: { 'items.$.clicks': 1 } });
  assert.equal(calls[0].filter.type, 'HERO_GRID');

  const missing = response();
  await controller.trackItemClick({ params: { itemId: '64b000000000000000000002' } }, missing);
  assert.equal(missing.statusCode, 404);

  const invalid = response();
  await controller.trackItemClick({ params: { itemId: 'nope' } }, invalid);
  assert.equal(invalid.statusCode, 400);
});

test('background videos are rejected for section types without video rendering', async (t) => {
  const { req, res } = setup(t, [], 'PROMO_DUO');
  req.body = { backgroundVideoUrl: '/movie.mp4' };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 400);
});

test('accepts bundled media URLs but rejects non-media URL schemes', async (t) => {
  const { req, res } = setup(t);
  req.body = { logoUrl: '/logo.png', backgroundVideoUrl: 'https://cdn.example.com/movie.mp4' };
  await controller.createItem(req, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.item.logoUrl, '/logo.png');
  const invalidRes = response();
  req.body = { backgroundVideoUrl: 'mailto:movie@example.com' };
  await controller.createItem(req, invalidRes);
  assert.equal(invalidRes.statusCode, 400);
});

test('public hero preserves order and localized fields, filters hidden cards and omits storage keys', async (t) => {
  const section = new LandingSection({
    type: 'HERO_GRID',
    standaloneHero: true,
    items: [
      { ...savedItem(), tagline: 'Campaign tagline', taglineAr: 'Arabic tagline' },
      { title: 'Hidden flash sale', isActive: false },
      { title: 'Third card', imageUrl: '/third.jpg' },
    ],
  });
  const query = {
    sort() { return this; },
    populate() { return this; },
    async lean() { return [section.toObject()]; },
  };
  t.mock.method(LandingSection, 'find', () => query);
  const res = response();
  await controller.getPublicLandingPage({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.sections[0].standaloneHero, true);
  const items = res.body.sections[0].items;
  assert.equal(items.length, 2);
  assert.equal(items[0].tagline, 'Campaign tagline');
  assert.equal(items[0].taglineAr, 'Arabic tagline');
  assert.equal(items[0].backgroundVideoUrl, '/background.mp4');
  assert.equal(items[1].title, 'Third card');
  for (const item of items) {
    assert.equal(item.imageKey, undefined);
    assert.equal(item.secondaryImageKey, undefined);
    assert.equal(item.logoKey, undefined);
    assert.equal(item.backgroundVideoKey, undefined);
  }
});

test('creates a hidden standalone hero grid without changing the existing layout', async (t) => {
  t.mock.method(LandingSection, 'findOne', () => ({
    sort() { return this; },
    select() { return this; },
    async lean() { return null; },
  }));
  t.mock.method(LandingSection.prototype, 'save', async function save() { return this; });
  const res = response();
  await controller.createSection({
    body: { type: 'HERO_GRID', isActive: false, standaloneHero: true, sortOrder: -1 },
  }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.section.isActive, false);
  assert.equal(res.body.section.standaloneHero, true);
  assert.equal(res.body.section.sortOrder, -1);
});

test('standaloneHero rejects non-hero sections and non-boolean values', async (t) => {
  t.mock.method(LandingSection, 'findOne', () => ({
    sort() { return this; },
    select() { return this; },
    async lean() { return null; },
  }));
  const wrongType = response();
  await controller.createSection({
    body: { type: 'FEATURE_STRIP', standaloneHero: true },
  }, wrongType);
  assert.equal(wrongType.statusCode, 400);
  assert.match(wrongType.body.message, /only supported by hero grids/);

  const wrongValue = response();
  await controller.createSection({
    body: { type: 'HERO_GRID', standaloneHero: 'true' },
  }, wrongValue);
  assert.equal(wrongValue.statusCode, 400);
  assert.match(wrongValue.body.message, /must be a boolean/);
});

test('an existing hero can opt in to the built-in homepage without changing its banners', async (t) => {
  const { section, req, res } = setup(t, [{ title: 'Existing banner' }]);
  assert.equal(section.standaloneHero, false);
  req.body = { standaloneHero: true };
  await controller.updateSection(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.section.standaloneHero, true);
  assert.equal(res.body.section.isActive, true);
  assert.equal(res.body.section.items[0].title, 'Existing banner');
});

test('route parses new multipart uploads and returns JSON for invalid upload fields', async (t) => {
  const express = require('express');
  const { once } = require('node:events');
  const router = require('../routes/landingPageRoutes');
  const itemRoute = router.stack.find((layer) => layer.route?.path === '/sections/:id/items');
  const uploadMiddleware = itemRoute.route.stack.find((layer) => layer.handle.name === 'itemUpload').handle;
  const { section } = setup(t);
  const app = express();
  app.post('/sections/:id/items', uploadMiddleware, controller.createItem);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  }));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/sections/${section._id}/items`;
  const body = new FormData();
  body.append('tagline', 'Multipart campaign');
  body.append('logo', new Blob(['logo'], { type: 'image/png' }), 'logo.png');
  body.append('backgroundVideo', new Blob(['video'], { type: 'video/webm' }), 'background.webm');
  const result = await fetch(url, { method: 'POST', body });
  assert.equal(result.status, 201);
  const payload = await result.json();
  assert.equal(payload.item.tagline, 'Multipart campaign');
  assert.match(payload.item.backgroundVideoUrl, /background\.webm$/);
  const invalidBody = new FormData();
  invalidBody.append('unexpectedFile', new Blob(['video']), 'file.bin');
  const invalidResult = await fetch(url, { method: 'POST', body: invalidBody });
  assert.equal(invalidResult.status, 400);
  assert.equal((await invalidResult.json()).field, 'unexpectedFile');
});

test('HTTP handlers create a draft, save three hero cards and publish their media', async (t) => {
  const express = require('express');
  const { once } = require('node:events');
  const router = require('../routes/landingPageRoutes');
  const itemRoute = router.stack.find((layer) => layer.route?.path === '/sections/:id/items');
  const uploadMiddleware = itemRoute.route.stack.find((layer) => layer.handle.name === 'itemUpload').handle;
  const sections = [];

  t.mock.method(LandingSection, 'findOne', () => ({
    sort() { return this; },
    select() { return this; },
    async lean() { return null; },
  }));
  t.mock.method(LandingSection.prototype, 'save', async function save() {
    if (!sections.includes(this)) sections.push(this);
    return this;
  });
  t.mock.method(LandingSection, 'findById', (id) => ({
    select() { return this; },
    then(resolve, reject) {
      return Promise.resolve(sections.find((section) => String(section._id) === String(id)) || null).then(resolve, reject);
    },
  }));
  t.mock.method(LandingSection, 'find', () => ({
    sort() { return this; },
    populate() { return this; },
    async lean() { return sections.filter((section) => section.isActive).map((section) => section.toObject()); },
  }));

  const app = express();
  app.use(express.json());
  app.post('/sections', controller.createSection);
  app.post('/sections/:id/items', uploadMiddleware, controller.createItem);
  app.patch('/sections/:id', controller.updateSection);
  app.get('/public', controller.getPublicLandingPage);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  }));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  const create = await fetch(`${base}/sections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'HERO_GRID', isActive: false, standaloneHero: true }),
  });
  assert.equal(create.status, 201);
  const sectionId = (await create.json()).section._id;
  assert.deepEqual((await (await fetch(`${base}/public`)).json()).sections, []);

  for (const [index, title] of ['Main campaign', 'Flash sale', 'Promo'].entries()) {
    const body = new FormData();
    body.append('title', title);
    body.append('tagline', `Tagline ${index + 1}`);
    body.append('badge', index === 1 ? 'Flash sale' : 'Offer');
    if (index === 0) {
      body.append('image', new Blob(['background'], { type: 'image/png' }), 'background.png');
      body.append('secondaryImage', new Blob(['product'], { type: 'image/png' }), 'product.png');
      body.append('logo', new Blob(['logo'], { type: 'image/png' }), 'logo.png');
      body.append('backgroundVideo', new Blob(['video'], { type: 'video/webm' }), 'background.webm');
    }
    const item = await fetch(`${base}/sections/${sectionId}/items`, { method: 'POST', body });
    assert.equal(item.status, 201);
  }

  const publish = await fetch(`${base}/sections/${sectionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(publish.status, 200);
  const publicPage = await (await fetch(`${base}/public`)).json();
  assert.equal(publicPage.sections.length, 1);
  assert.equal(publicPage.sections[0].standaloneHero, true);
  assert.deepEqual(publicPage.sections[0].items.map((item) => item.title), ['Main campaign', 'Flash sale', 'Promo']);
  assert.equal(publicPage.sections[0].items[1].badge, 'Flash sale');
  for (const field of ['image', 'secondaryImage', 'logo', 'backgroundVideo']) {
    assert.match(publicPage.sections[0].items[0][`${field}Url`], /^https:\/\/cdn.example.com\//);
    assert.equal(publicPage.sections[0].items[0][`${field}Key`], undefined);
  }
});
