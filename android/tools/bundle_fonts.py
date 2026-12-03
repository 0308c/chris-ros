#!/usr/bin/env python3
"""Download the Google Fonts used by index.html into www/fonts/ and point index.html at the local copy.
Only touches the APK copy (path passed as argv[1]). Any failure leaves index.html unchanged (system-font fallback)."""
import os, re, sys, urllib.request

www = sys.argv[1]
index = os.path.join(www, 'index.html')
UA = ('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36')

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def main():
    html = open(index, encoding='utf-8').read()
    m = re.search(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/css2\?[^"]+)"\s*/?>', html)
    if not m:
        print('fonts: no Google Fonts stylesheet link found; nothing to do')
        return
    css_url = m.group(1).replace('&amp;', '&')
    css = get(css_url).decode('utf-8')
    fonts_dir = os.path.join(www, 'fonts')
    os.makedirs(fonts_dir, exist_ok=True)
    urls = sorted(set(re.findall(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', css)))
    if not urls:
        raise RuntimeError('no font files in CSS')
    for i, u in enumerate(urls):
        name = 'f%03d.woff2' % i
        data = get(u)
        with open(os.path.join(fonts_dir, name), 'wb') as f:
            f.write(data)
        css = css.replace(u, name)
    with open(os.path.join(fonts_dir, 'fonts.css'), 'w', encoding='utf-8') as f:
        f.write(css)
    html = html.replace(m.group(0), '<link rel="stylesheet" href="fonts/fonts.css" />')
    html = re.sub(r'\s*<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*>', '', html)
    with open(index, 'w', encoding='utf-8') as f:
        f.write(html)
    print('fonts: bundled %d font files' % len(urls))

try:
    main()
except Exception as e:
    print('fonts: WARNING could not bundle fonts (%s); using system-font fallback' % e)
