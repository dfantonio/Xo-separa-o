/* Optional, consent-gated landing analytics. Loaded only when PUBLIC_POSTHOG_KEY is set.
 * No cookies, no person profiles; the banner is rendered server-side and hidden until JS
 * confirms no stored choice. If JS fails, the page stays fully readable and indexable.
 */
(function () {
  const CONSENT_KEY = 'duotidy.analytics-consent';
  const VISITOR_KEY = 'duotidy.analytics-visitor';
  const banner = document.getElementById('consent-banner');
  if (!banner) return;

  function readConsent() {
    try {
      const value = window.localStorage.getItem(CONSENT_KEY);
      return value === 'granted' || value === 'denied' ? value : null;
    } catch {
      return null;
    }
  }

  function writeConsent(decision) {
    try {
      window.localStorage.setItem(CONSENT_KEY, decision);
      if (decision === 'denied') window.localStorage.removeItem(VISITOR_KEY);
    } catch {
      // Storage unavailable: the choice applies to this page view only.
    }
  }

  function uuid() {
    if (typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function visitorId() {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const created = uuid();
    window.localStorage.setItem(VISITOR_KEY, created);
    return created;
  }

  function send(eventName, props) {
    const token = banner.getAttribute('data-token');
    const host = banner.getAttribute('data-host');
    if (!token || !host || readConsent() !== 'granted') return;
    let distinctId;
    try {
      distinctId = visitorId();
    } catch {
      return;
    }
    const timestamp = new Date().toISOString();
    const body = {
      created_at: timestamp,
      batch: [
        {
          event: eventName,
          uuid: uuid(),
          distinct_id: distinctId,
          timestamp,
          options: { process_person_profile: false },
          properties: props,
        },
      ],
    };
    // Consent-gated analytics never blocks rendering or indexing.
    void fetch(`${host.replace(/\/$/, '')}/i/v1/analytics/events`, {
      method: 'POST',
      keepalive: true,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'PostHog-Sdk-Info': 'duotidy-landing/0.1.0',
        'PostHog-Request-Id': uuid(),
        'PostHog-Attempt': '1',
        'PostHog-Request-Timestamp': timestamp,
      },
      body: JSON.stringify(body),
    }).catch(() => undefined);
  }

  function showBanner() {
    const title = banner.getAttribute('data-consent-title') ?? '';
    const body = banner.getAttribute('data-consent-body') ?? '';
    const accept = banner.getAttribute('data-consent-accept') ?? '';
    const decline = banner.getAttribute('data-consent-decline') ?? '';
    const titleNode = document.getElementById('consent-title');
    const bodyNode = document.getElementById('consent-body');
    const acceptButton = document.getElementById('consent-accept');
    const declineButton = document.getElementById('consent-decline');
    if (!titleNode || !bodyNode || !acceptButton || !declineButton) return;
    titleNode.textContent = title;
    bodyNode.textContent = body;
    acceptButton.textContent = accept;
    declineButton.textContent = decline;
    acceptButton.addEventListener('click', () => {
      writeConsent('granted');
      banner.hidden = true;
      send('landing_view', { locale: banner.getAttribute('data-locale') ?? 'en' });
    });
    declineButton.addEventListener('click', () => {
      writeConsent('denied');
      banner.hidden = true;
    });
    banner.hidden = false;
  }

  const stored = readConsent();
  if (stored === null) {
    showBanner();
  } else if (stored === 'granted') {
    send('landing_view', { locale: banner.getAttribute('data-locale') ?? 'en' });
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a');
    if (!link) return;
    if (link.classList.contains('nav-cta') || link.classList.contains('btn-primary')) {
      send('cta_clicked', {
        locale: banner.getAttribute('data-locale') ?? 'en',
        page: banner.getAttribute('data-page') ?? 'home',
        cta: link.textContent ? link.textContent.trim().slice(0, 60) : 'cta',
      });
    }
  });
})();
