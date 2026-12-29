// Explicitly authorized, read-only browser CORS probe for the stakeholder's resource.
// The signed URL stays in process memory. No document body, URL, cookie or filename is logged.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const apiDirectory = path.resolve(__dirname, '../../elevate-mk-api');
  const source = [
    'from django.core.files.storage import default_storage',
    'from events.models import EventMedia',
    "media = EventMedia.objects.get(pk=8, event_id=5, is_active=True, source_type='UPLOAD')",
    "print(default_storage.url(media.storage_object_key, expire=60, parameters={'ResponseCacheControl':'private, no-store'}))",
  ].join('; ');
  const output = execFileSync(path.join(apiDirectory, '.venv/Scripts/python.exe'), ['manage.py', 'shell', '-c', source], { cwd: apiDirectory, encoding: 'utf8', timeout: 20000 });
  const signedUrl = output.trim().split(/\r?\n/).at(-1);
  const expectedOrigin = process.env.MEDIA_STORAGE_ORIGIN;
  if (!expectedOrigin) throw new Error('MEDIA_STORAGE_ORIGIN is required for the signed-storage CORS probe');
  if (new URL(signedUrl).origin !== expectedOrigin) throw new Error('Unexpected storage origin');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.route('http://localhost:4200/__media_cors_probe__', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Synthetic CORS probe</title>' }));
    let corsErrors = 0;
    page.on('console', message => { if (/cors/i.test(message.text())) corsErrors++; });
    page.on('response', response => {
      if (new URL(response.url()).origin !== expectedOrigin) return;
      const headers = response.headers();
      console.log('STORAGE_HEADERS', JSON.stringify({ status: response.status(), contentType: headers['content-type'], allowOrigin: headers['access-control-allow-origin'] || null, cacheControl: headers['cache-control'] || null }));
    });
    page.on('request', async request => {
      if (new URL(request.url()).origin !== expectedOrigin) return;
      const headers = await request.allHeaders();
      console.log('STORAGE_REQUEST', JSON.stringify({ origin: headers.origin, hasCookie: !!headers.cookie, hasAuthorization: !!headers.authorization, hasCsrf: !!headers['x-csrftoken'] }));
    });
    await page.goto('http://localhost:4200/__media_cors_probe__');
    const result = await page.evaluate(async url => {
      try {
        const response = await fetch(url, { credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
        // Headers only; do not consume the protected PDF content.
        const headers = { status: response.status, contentType: response.headers.get('Content-Type') };
        await response.body?.cancel();
        return headers;
      } catch (error) { return { failure: error.name }; }
    }, signedUrl);
    console.log('BROWSER_RESULT', JSON.stringify({ ...result, corsErrors }));
  } finally { await browser.close(); }
})().catch(error => { console.error('Probe failed:', error.name); process.exitCode = 1; });
