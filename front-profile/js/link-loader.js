/* ==========================================================================
   Pure link-classification and loading-screen descriptor helpers.
   Kept free of DOM globals so node:test can verify every link transition.
   ========================================================================== */

export function formatHostPath(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    const path = u.pathname === '/' ? '' : u.pathname;
    return `${u.host}${path}`.slice(0, 68);
  } catch (e) {
    return String(url).slice(0, 68);
  }
}

/**
 * Classifies an anchor click into a loading-screen transition descriptor,
 * or returns null when the link should pass through untouched (hash, mailto, tel).
 */
export function classifyLink({
  href = '',
  resolvedUrl = '',
  origin = 'http://localhost:3000',
  hasDownload = false,
  projectId = '',
  target = '',
  label = '',
  inIframe = false,
  isFa = false,
} = {}) {
  const raw = String(href || '').trim();
  if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(resolvedUrl || raw, origin);
  } catch (e) {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostPath = formatHostPath(parsed.href);
  const cleanLabel = String(label || '').replace(/\s+/g, ' ').trim();
  const isBlank = String(target || '').toLowerCase() === '_blank';
  const blocksIframe = /(?:^|\.)github\.com$/i.test(parsed.host);
  const needsNewTab = isBlank || (Boolean(inIframe) && blocksIframe);

  if (projectId) {
    if (needsNewTab) {
      return {
        mode: 'project',
        projectId,
        url: parsed.href,
        host: parsed.host,
        hostPath,
        delayMs: 0,
        autoHideMs: 1700,
        slowHintMs: 0,
        openInNewTab: true,
        eyebrow: isFa ? 'مخزن پروژه · GITHUB' : 'GITHUB REPOSITORY',
        title: cleanLabel || (isFa ? 'در حال باز کردن مخزن پروژه' : 'Opening project repository'),
        status: isFa ? 'در حال باز کردن مخزن پروژه در تب جدید…' : 'Opening GitHub repository in a new tab…',
        doneStatus: isFa ? 'مخزن پروژه در تب جدید باز شد.' : 'GitHub repository opened in a new tab.',
      };
    }
    return {
      mode: 'project',
      projectId,
      url: parsed.href,
      host: parsed.host,
      hostPath,
      delayMs: 550,
      autoHideMs: 0,
      slowHintMs: 2200,
      openInNewTab: false,
      eyebrow: isFa ? 'مخزن پروژه · GITHUB' : 'GITHUB REPOSITORY',
      title: cleanLabel || (isFa ? 'در حال انتقال به مخزن پروژه' : 'Opening project repository'),
      status: isFa ? 'در حال انتقال به مخزن پروژه در GitHub…' : 'Redirecting to the GitHub repository…',
      slowStatus: isFa
        ? 'در حال برقراری ارتباط با GitHub؛ لطفاً چند لحظه صبر کنید…'
        : 'Waiting for GitHub to respond; please wait a moment…',
    };
  }

  if (hasDownload) {
    return {
      mode: 'download',
      url: parsed.href,
      host: parsed.host,
      hostPath,
      delayMs: 320,
      autoHideMs: 1700,
      slowHintMs: 0,
      openInNewTab: false,
      eyebrow: isFa ? 'دریافت فایل PDF' : 'PDF DOCUMENT',
      title: isFa ? 'در حال آماده‌سازی فایل رزومه' : 'Preparing résumé document',
      status: isFa ? 'دریافت فایل به‌صورت خودکار آغاز می‌شود…' : 'Download starting automatically…',
      doneStatus: isFa ? 'فایل آماده و دانلود آغاز شد.' : 'Document ready — download started.',
    };
  }

  const isSameOrigin = parsed.origin === origin;
  if (isSameOrigin) {
    const isLangSwitch = /\/en(\/|$)/i.test(parsed.pathname) || /index\.html$/i.test(raw);
    return {
      mode: 'internal',
      url: parsed.href,
      host: parsed.host,
      hostPath,
      delayMs: 460,
      autoHideMs: 0,
      slowHintMs: 3000,
      openInNewTab: false,
      eyebrow: isFa ? 'در حال انتقال' : 'LOADING',
      title: isLangSwitch
        ? (isFa ? 'در حال انتقال به نسخه انگلیسی' : 'Switching to Persian version')
        : (cleanLabel || (isFa ? 'در حال بارگذاری صفحه' : 'Loading page')),
      status: isFa ? 'لطفاً چند لحظه صبر کنید…' : 'Please wait a moment…',
      slowStatus: isFa ? 'بارگذاری کمی بیش از حد معمول طول کشید…' : 'Taking slightly longer than usual…',
    };
  }

  if (needsNewTab) {
    return {
      mode: 'external-tab',
      url: parsed.href,
      host: parsed.host,
      hostPath,
      delayMs: 0,
      autoHideMs: 1650,
      slowHintMs: 0,
      openInNewTab: true,
      eyebrow: isFa ? 'منبع خارجی' : 'EXTERNAL LINK',
      title: cleanLabel
        ? (isFa ? `در حال باز کردن «${cleanLabel}»` : `Opening “${cleanLabel}”`)
        : (isFa ? 'در حال باز کردن لینک در تب جدید' : 'Opening external link in new tab'),
      status: isFa ? 'در حال انتقال در تب جدید…' : 'Opening in a new tab…',
      doneStatus: isFa ? 'صفحه در تب جدید باز شد.' : 'Opened in a new tab.',
    };
  }

  const isCertificate = /jdrouyesh\.ir/i.test(parsed.host);
  return {
    mode: 'external-same',
    url: parsed.href,
    host: parsed.host,
    hostPath,
    delayMs: 500,
    autoHideMs: 0,
    slowHintMs: 2000,
    openInNewTab: false,
    eyebrow: isCertificate
      ? (isFa ? 'گواهینامه پایتون' : 'PYTHON CERTIFICATE')
      : (isFa ? 'در حال انتقال' : 'REDIRECTING'),
    title: isCertificate
      ? (isFa ? 'در حال بارگذاری گواهینامه پایتون' : 'Loading Python certificate')
      : (cleanLabel || (isFa ? 'در حال انتقال به صفحه مقصد' : 'Opening destination page')),
    status: isCertificate
      ? (isFa ? 'در حال انتقال به صفحه مشاهده گواهینامه…' : 'Redirecting to the certificate page…')
      : (isFa ? 'لطفاً چند لحظه صبر کنید…' : 'Please wait a moment…'),
    slowStatus: isFa
      ? 'سرور مقصد در حال پاسخ‌گویی است؛ لطفاً چند لحظه صبر کنید…'
      : 'Waiting for the destination server to respond…',
  };
}
