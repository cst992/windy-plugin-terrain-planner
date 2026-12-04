// Conservative desktop-web allowlist. Missing or inconsistent signals hide the link.
export function allowSupportLink(
    target: unknown, desktop: unknown, mobileOrTablet: unknown,
    protocol: unknown, hostname: unknown, userAgent: unknown, touchPoints: unknown,
): boolean {
    if (target !== 'index' || desktop !== true || mobileOrTablet !== false) return false;
    if (protocol !== 'https:' || (hostname !== 'www.windy.com' && hostname !== 'windy.com')) return false;
    if (typeof userAgent !== 'string' || !userAgent || touchPoints !== 0) return false;
    if (/Android|iPhone|iPad|iPod|Mobile|Tablet|WindyApp|WebView|\bwv\b|Windows Phone|CrOS.*Android/i.test(userAgent)) return false;
    return /Windows NT|Macintosh|X11|CrOS/i.test(userAgent) && /Chrome\/|Chromium\/|Firefox\/|Safari\/|Edg\//i.test(userAgent);
}
