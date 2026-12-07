import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyLink, formatHostPath } from '../new-update/js/link-loader.js';

test('formatHostPath strips trailing root slash and truncates long URLs', () => {
  assert.equal(formatHostPath('https://jdrouyesh.ir/mycertificate/5967813'), 'jdrouyesh.ir/mycertificate/5967813');
  assert.equal(formatHostPath('https://github.com/'), 'github.com');
});

test('classifyLink ignores hash, mailto, and tel links', () => {
  assert.equal(classifyLink({ href: '#work', origin: 'http://localhost:3000' }), null);
  assert.equal(classifyLink({ href: 'mailto:a.khaleghi1382@gmail.com', origin: 'http://localhost:3000' }), null);
  assert.equal(classifyLink({ href: 'tel:+989102943789', origin: 'http://localhost:3000' }), null);
});

test('classifyLink classifies featured project cards as mode=project redirecting to GitHub', () => {
  const res = classifyLink({
    href: 'https://github.com/abolfazll1382/warehouse',
    resolvedUrl: 'https://github.com/abolfazll1382/warehouse',
    origin: 'http://localhost:3000',
    projectId: 'warehouse',
    label: 'Warehouse and Sales Management System (ERP)',
    isFa: false,
  });
  assert.equal(res.mode, 'project');
  assert.equal(res.projectId, 'warehouse');
  assert.equal(res.openInNewTab, false);
  assert.equal(res.url, 'https://github.com/abolfazll1382/warehouse');
  assert.ok(res.delayMs > 0);
  assert.equal(res.codeLine, undefined);
});

test('classifyLink detects PDF download links cleanly', () => {
  const res = classifyLink({
    href: 'assets/Abolfazl-Khaleghi-Resume-FA.pdf',
    resolvedUrl: 'http://localhost:3000/assets/Abolfazl-Khaleghi-Resume-FA.pdf',
    origin: 'http://localhost:3000',
    hasDownload: true,
    isFa: true,
  });
  assert.equal(res.mode, 'download');
  assert.ok(res.autoHideMs > 0);
});

test('classifyLink detects internal language transitions', () => {
  const res = classifyLink({
    href: 'en/index.html',
    resolvedUrl: 'http://localhost:3000/en/index.html',
    origin: 'http://localhost:3000',
    isFa: true,
  });
  assert.equal(res.mode, 'internal');
  assert.equal(res.openInNewTab, false);
});

test('classifyLink handles same-tab certificate link with clean status and slowHint', () => {
  const res = classifyLink({
    href: 'https://jdrouyesh.ir/mycertificate/5967813',
    resolvedUrl: 'https://jdrouyesh.ir/mycertificate/5967813',
    origin: 'http://localhost:3000',
    isFa: false,
  });
  assert.equal(res.mode, 'external-same');
  assert.equal(res.openInNewTab, false);
  assert.equal(res.slowHintMs, 2000);
  assert.equal(res.codeLine, undefined);
});

test('classifyLink handles target=_blank links without hijacking new tab', () => {
  const res = classifyLink({
    href: 'https://github.com/abolfazll1382/warehouse',
    resolvedUrl: 'https://github.com/abolfazll1382/warehouse',
    origin: 'http://localhost:3000',
    target: '_blank',
    label: 'Open on GitHub',
    isFa: false,
  });
  assert.equal(res.mode, 'external-tab');
  assert.equal(res.openInNewTab, true);
  assert.ok(res.autoHideMs > 0);
});

test('classifyLink opens GitHub project and profile links in a new tab when embedded inside an iframe', () => {
  const proj = classifyLink({
    href: 'https://github.com/abolfazll1382/service_management_system',
    resolvedUrl: 'https://github.com/abolfazll1382/service_management_system',
    origin: 'http://localhost:3000',
    projectId: 'service_management_system',
    label: 'Service Management System',
    inIframe: true,
    isFa: false,
  });
  assert.equal(proj.mode, 'project');
  assert.equal(proj.openInNewTab, true);
  assert.ok(proj.autoHideMs > 0);

  const profile = classifyLink({
    href: 'https://github.com/abolfazll1382',
    resolvedUrl: 'https://github.com/abolfazll1382',
    origin: 'http://localhost:3000',
    label: 'github.com/abolfazll1382',
    inIframe: true,
    isFa: false,
  });
  assert.equal(profile.mode, 'external-tab');
  assert.equal(profile.openInNewTab, true);
});

