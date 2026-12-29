import assert from 'node:assert/strict';
import test from 'node:test';

import { renderEnvironment } from './write-environment.mjs';

test('renders the configured API base URL without hardcoding an environment', () => {
  assert.equal(
    renderEnvironment('https://crm-api.staging.elevatemk.org/api/v1/'),
    'export const environment = {\n  apiBaseUrl: "https://crm-api.staging.elevatemk.org/api/v1",\n  mediaStorageOrigins: [],\n};\n',
  );
});

test('accepts the approved production CRM API hostname', () => {
  assert.match(
    renderEnvironment('https://crm-api.elevatemk.org/api/v1'),
    /https:\/\/crm-api\.elevatemk\.org\/api\/v1/,
  );
});

test('rejects a non-API or non-HTTP URL', () => {
  assert.throws(() => renderEnvironment('elevate-mk-api-staging.up.railway.app'), /absolute http\(s\) URL/);
  assert.throws(() => renderEnvironment('https://example.com'), /ending in \/api\/v1/);
});

test('generates only the explicitly configured exact storage origins', () => {
  const output = renderEnvironment('https://example.com/api/v1', ' https://bucket.s3.eu-west-2.amazonaws.com,https://other.s3.eu-west-2.amazonaws.com ');
  assert.match(output, /mediaStorageOrigins: \["https:\/\/bucket.s3.eu-west-2.amazonaws.com","https:\/\/other.s3.eu-west-2.amazonaws.com"\]/);
  assert.doesNotMatch(renderEnvironment('https://example.com/api/v1'), /elevate-mk-app-dev/);
});

test('preserves the approved Railway storage origin as an exact trust entry', () => {
  const output = renderEnvironment(
    'https://crm-api.staging.elevatemk.org/api/v1',
    'https://stored-barrel-uooear2-pbw.t3.storageapi.dev',
  );
  assert.match(output, /mediaStorageOrigins: \["https:\/\/stored-barrel-uooear2-pbw\.t3\.storageapi\.dev"\]/);
  assert.doesNotMatch(output, /\*/);
});

test('rejects unsafe or non-origin storage configuration without echoing it', () => {
  for (const origin of ['http://bucket.example', 'https://user:secret@bucket.example', 'https://bucket.example/', 'https://bucket.example/path', 'https://bucket.example?secret=value', 'https://bucket.example#fragment', '*.amazonaws.com']) {
    assert.throws(() => renderEnvironment('https://example.com/api/v1', origin), error => {
      assert.match(error.message, /exact HTTPS origins/);
      assert.doesNotMatch(error.message, /secret|bucket\.example/);
      return true;
    });
  }
});
