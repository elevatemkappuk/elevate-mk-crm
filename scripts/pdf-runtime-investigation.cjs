const { chromium } = require('playwright');
const assert = require('node:assert/strict');
function syntheticPdf() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  for (const label of ['Synthetic PDF page one', 'Synthetic PDF page two']) { const stream = `BT /F1 20 Tf 40 150 Td (${label}) Tj ET`; objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`); }
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf); pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  return Buffer.from(pdf + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Debugger.enable');
  await cdp.send('Debugger.setPauseOnExceptions', { state: 'all' });
  cdp.on('Debugger.paused', async event => {
    if (event.reason === 'exception') console.log('EXCEPTION', event.data?.description, event.callFrames.slice(0, 3).map(f => ({ name: f.functionName, url: f.url, line: f.location.lineNumber + 1 })));
    await cdp.send('Debugger.resume');
  });
  page.on('console', msg => { if (msg.type() === 'error' || msg.type() === 'warning') console.log('CONSOLE', msg.type(), msg.text()); });
  page.on('pageerror', error => console.log('PAGEERROR', error.stack));
  page.on('requestfailed', request => console.log('REQUESTFAILED', new URL(request.url()).pathname, request.failure()));
  page.on('response', response => { if (/worker|preview\//.test(response.url())) console.log('RESPONSE', new URL(response.url()).pathname, response.status(), response.headers()['content-type']); });
  const pdf = syntheticPdf(); let requests = 0; let accessRequests = 0; let failNext = false;
  let holdNext = false, pendingStarted;
  async function holdIfRequested() {
    if (!holdNext) return;
    holdNext = false; pendingStarted?.();
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  const signedMode = process.argv.includes('--signed');
  const storageOrigin = 'https://elevate-mk-app-dev-754601295167-eu-west-2-an.s3.eu-west-2.amazonaws.com';
  console.log('DELIVERY SCENARIO', signedMode ? 'synthetic signed storage' : 'synthetic local API stream');
  await page.context().addCookies([
    { name: 'synthetic_crm_cookie', value: 'synthetic', url: 'http://localhost:8000' },
    { name: 'synthetic_storage_cookie', value: 'must-not-be-sent', url: storageOrigin },
  ]);
  await page.route(storageOrigin + '/**', async route => {
    const headers = await route.request().allHeaders();
    assert.equal(headers.cookie, undefined, 'Storage must not receive cookies');
    assert.equal(headers.authorization, undefined, 'Storage must not receive Authorization');
    assert.equal(headers['x-csrftoken'], undefined, 'Storage must not receive CSRF');
    assert.equal(headers.origin, 'http://localhost:4200', 'Direct storage request keeps the CRM origin');
    requests++;
    await holdIfRequested();
    if (failNext) { failNext = false; return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); }
    await route.fulfill({ status: 200, contentType: 'application/pdf', body: pdf, headers: { 'Access-Control-Allow-Origin': 'http://localhost:4200', 'Cache-Control': 'private, no-store' } });
  });
  const event = { id: 5, name: 'Synthetic PDF verification', start_at: '2030-01-01T12:00:00Z', timezone: 'Europe/London', format: 'IN_PERSON', visibility: 'PUBLIC', status: 'SCHEDULED', publication_status: 'UNPUBLISHED', is_archived: false, tag_names: [], series: 3 };
  const media = { id: 8, public_id: 'synthetic', event: 5, series: null, purpose: 'RESOURCE', media_kind: 'DOCUMENT', source_type: 'UPLOAD', original_filename: 'synthetic.pdf', mime_type: 'application/pdf', file_size: pdf.length, title: 'Synthetic PDF', access_mode: 'STAFF_ONLY', caption: '', alt_text: '', display_order: 0, is_active: true };
  await page.route('http://localhost:8000/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let json = [];
    if (path.endsWith('/auth/me/')) json = { id: 999, email: 'synthetic@example.invalid', person: { first_name: 'Synthetic', last_name: 'Browser' }, staff_roles: ['CRM_ADMIN'] };
    else if (path.endsWith('/staff/access/me/')) json = { policy_version: 1, capability_codes: ['EVENTS_READ', 'EVENTS_MEDIA_MANAGE', 'EVENTS_SERIES_MANAGE'] };
    else if (path.endsWith('/access/')) {
      accessRequests++;
      const headers = await route.request().allHeaders();
      assert.ok(headers.cookie?.includes('synthetic_crm_cookie'), 'Access request keeps CRM session cookies');
      json = signedMode ? { delivery: 'signed-url', url: storageOrigin + '/synthetic.pdf?access=' + accessRequests, expires_in: 300 } : { delivery: 'api-stream', url: path.replace(/access\/$/, 'preview/'), expires_in: null };
    }
    else if (path.endsWith('/preview/')) { requests++; await holdIfRequested(); if (failNext) { failNext = false; return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); } return route.fulfill({ status: 200, contentType: 'application/pdf', body: pdf }); }
    else if (path.endsWith('/media/')) json = [media];
    else if (path === '/api/v1/events/5/') json = event;
    else if (path === '/api/v1/events/') json = [event];
    else if (path === '/api/v1/event-series/') json = [{ id: 3, title: 'Synthetic series', recurrence_rule: '{"frequency":"WEEKLY"}', timezone: 'Europe/London', first_start_at: event.start_at, visibility: 'PUBLIC', format: 'IN_PERSON', is_active: true }];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
  });
  await page.goto('http://localhost:4200/events/5');
  await page.getByRole('tab', { name: 'Media', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.waitForTimeout(4000);
  console.log('VIEWER', await page.locator('app-document-preview').innerText(), 'requests', requests);
  console.log('CANVAS', await page.locator('app-document-preview canvas').evaluateAll(nodes => nodes.map(n => ({width:n.width,height:n.height}))));
  await page.locator('.preview-dialog').screenshot({ path: require('node:path').join(require('node:os').tmpdir(), 'elevate-pdf-synthetic.png') });
  async function textEvidence(label, expected) {
    const evidence = await page.locator('app-document-preview').evaluate(viewer => {
      const span = viewer.querySelector('.text-layer span');
      const canvas = viewer.querySelector('canvas');
      const text = span.getBoundingClientRect(), image = canvas.getBoundingClientRect();
      const selection = window.getSelection(); const range = document.createRange();
      range.selectNodeContents(span); selection.removeAllRanges(); selection.addRange(range);
      const result = { selected: selection.toString(), colour: getComputedStyle(span).color,
        relativeLeft: Math.round(text.left - image.left), relativeTop: Math.round(text.top - image.top),
        canvasWidth: canvas.width, canvasHeight: canvas.height, textWidth: Math.round(text.width), textHeight: Math.round(text.height) };
      selection.removeAllRanges(); return result;
    });
    assert.ok(evidence.selected.includes(expected), `PDF text must expose ${expected}`);
    assert.ok(Math.abs(evidence.relativeLeft - evidence.canvasWidth * .1) < 3, 'Text must align to PDF x=40 of400');
    assert.ok(evidence.relativeTop > evidence.canvasHeight * .3 && evidence.relativeTop < evidence.canvasHeight * .6, 'Text must align near PDF baseline');
    assert.equal(evidence.colour, 'rgba(0, 0, 0, 0)', 'Text overlay must not duplicate glyphs');
    console.log(label, evidence);
  }
  await textEvidence('FIRST PAGE TEXT', 'Synthetic PDF page one');
  await page.getByRole('button', { name: 'Expand document', exact: true }).click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.waitForTimeout(400);
  await textEvidence('FULLSCREEN TEXT', 'Synthetic PDF page one');
  await page.getByRole('button', { name: 'Expand document', exact: true }).click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.waitForTimeout(500);
  await textEvidence('RESIZED TEXT', 'Synthetic PDF page one');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Next page', exact: true }).click();
  await page.waitForTimeout(1500);
  console.log('AFTER NEXT', await page.locator('app-document-preview').innerText());
  console.log('CANVAS NEXT', await page.locator('app-document-preview canvas').evaluateAll(nodes => nodes.map(n => ({width:n.width,height:n.height}))));
  async function canvasEvidence(label) {
    const evidence = await page.locator('app-document-preview canvas').evaluateAll(nodes => nodes.map(canvas => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let ink = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] && pixels[i] < 100 && pixels[i + 1] < 100 && pixels[i + 2] < 100) ink++;
      return { width: canvas.width, height: canvas.height, darkPixels: ink };
    }));
    console.log(label, evidence);
    return evidence;
  }
  const pageTwo = await canvasEvidence('PAGE TWO PIXELS');
  assert.ok(pageTwo[0].darkPixels > 0, 'Page two must paint visible PDF content');
  await textEvidence('PAGE TWO TEXT', 'Synthetic PDF page two');
  const accessBeforeZoom = accessRequests;
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.waitForTimeout(800);
  const zoomed = await canvasEvidence('ZOOM PIXELS');
  assert.ok(zoomed[0].width > pageTwo[0].width, 'Zoom in must increase the rendered width from fit width');
  await textEvidence('ZOOMED TEXT', 'Synthetic PDF page two');
  await page.getByRole('button', { name: 'Previous page', exact: true }).click();
  await page.waitForTimeout(800);
  await canvasEvidence('PAGE ONE PIXELS');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  failNext = true;
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.getByRole('button', { name: 'Retry preview', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Retry preview', exact: true }).click();
  await page.waitForTimeout(1200);
  const retried = await canvasEvidence('RETRY PIXELS');
  assert.ok(retried[0].darkPixels > 0, 'Retry must paint the first PDF page');
  await textEvidence('RETRY TEXT', 'Synthetic PDF page one');
  assert.ok(accessRequests >= accessBeforeZoom + 1, 'Retry must obtain a fresh access grant');
  const accessBeforeDownload = accessRequests;
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'synthetic.pdf');
  const stream = await download.createReadStream(); const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.equal(Buffer.compare(Buffer.concat(chunks), pdf), 0, 'Download must preserve PDF bytes');
  assert.equal(accessRequests, accessBeforeDownload + 1, 'Download must obtain fresh authorized access');
  console.log('DOWNLOAD', { correctFilename: true, bytesUnchanged: true });
  const popupPromise = page.waitForEvent('popup');
  const accessBeforeNewTab = accessRequests;
  await page.getByRole('button', { name: 'Open in new tab', exact: true }).click();
  const popup = await popupPromise;
  // Chromium's built-in PDF viewer can abort the navigation lifecycle after
  // committing the blob URL, so observe the address instead of waiting for load.
  for (let attempt = 0; attempt < 60; attempt++) {
    const busy = await page.evaluate(() => {
      const component = window.ng?.getComponent(document.querySelector('app-media-preview-dialog'));
      return component?.actionBusy() ?? false;
    });
    if (!busy) break;
    await page.waitForTimeout(100);
  }
  const popupIsBlob = popup.url().startsWith('blob:');
  assert.ok(popupIsBlob, 'Full Chromium must navigate the new tab to the retrieved PDF Blob');
  console.log('OPEN NEW TAB', { authorizedBlob: true });
  assert.equal(accessRequests, accessBeforeNewTab + 1, 'Open in new tab must obtain fresh authorized access');
  await popup.close();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  const pending = new Promise(resolve => { pendingStarted = resolve; });
  holdNext = true;
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await pending;
  const aborted = page.waitForEvent('requestfailed', request => /preview\/|synthetic\.pdf/.test(request.url()) && request.failure()?.errorText === 'net::ERR_ABORTED');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await aborted;
  assert.equal(await page.locator('app-document-preview').count(), 0);
  console.log('CLOSE DURING RETRIEVAL', { requestAborted: true, viewerRemoved: true });
  await page.goto('http://localhost:4200/event-series/3');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.waitForTimeout(1200);
  const seriesPixels = await canvasEvidence('SERIES FIRST PAGE PIXELS');
  assert.ok(seriesPixels[0].darkPixels > 0, 'Event Series PDF first page must paint');
  await textEvidence('SERIES FIRST PAGE TEXT', 'Synthetic PDF page one');
  console.log('TOTAL BINARY REQUESTS', requests);
  console.log('TOTAL FRESH ACCESS REQUESTS', accessRequests);
  assert.ok(accessRequests >= 6, 'Event, retry, download, open-tab and Event Series access must be freshly authorized');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
