const VIDEO_IFRAME =
  /<iframe\b[^>]*\bsrc="(https:\/\/(?:www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}|player\.vimeo\.com\/video\/\d{6,12}))"[^>]*>\s*<\/iframe>/gi;

/**
 * Replaces sanitized video iframes with a load button. Only the exact URLs the
 * sanitizer allows can match, so `src` never needs escaping here.
 */
export function gateVideoEmbedsHtml(html: string): string {
  return html.replace(VIDEO_IFRAME, (_match, src: string) => {
    const provider = src.includes("vimeo.com") ? "Vimeo" : "YouTube";
    return `<div class="video-gate"><button type="button" data-video-src="${src}">Load ${provider} video</button><p>${provider} receives your IP address and may set cookies.</p></div>`;
  });
}
