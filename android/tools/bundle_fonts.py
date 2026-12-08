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

def decode_text_assets():
    """Turn assets/**/X.gz.b64 (text copies of binary files) back into X for the APK."""
    import base64, gzip
    n = 0
    for root, _, files in os.walk(os.path.join(www, 'assets')):
        for f in files:
            if f.endswith('.gz.b64'):
                p = os.path.join(root, f)
                with open(p, 'rb') as fh:
                    data = gzip.decompress(base64.b64decode(fh.read()))
                with open(p[:-7], 'wb') as fh:
                    fh.write(data)
                os.remove(p)
                n += 1
    print('assets: decoded %d text-encoded files' % n)

decode_text_assets()

def decode_icons():
    """www/app-icons-dc/X.gz.b64 -> www/app-icons/X (favicon.ico -> www/favicon.ico) + launcher icon."""
    import base64, gzip, shutil
    d = os.path.join(www, 'app-icons-dc')
    if not os.path.isdir(d):
        return
    n = 0
    for f in sorted(os.listdir(d)):
        if not f.endswith('.gz.b64'):
            continue
        with open(os.path.join(d, f), 'rb') as fh:
            data = gzip.decompress(base64.b64decode(fh.read()))
        name = f[:-7]
        out = os.path.join(www, name) if name == 'favicon.ico' else os.path.join(www, 'app-icons', name)
        with open(out, 'wb') as fh:
            fh.write(data)
        n += 1
    res = os.path.join(www, '..', '..', 'res', 'mipmap-xxxhdpi', 'ic_launcher.png')
    shutil.copyfile(os.path.join(www, 'app-icons', 'app-ro-512.png'), res)
    shutil.rmtree(d)
    print('icons: decoded %d, launcher icon replaced' % n)

decode_icons()

try:
    main()
except Exception as e:
    print('fonts: WARNING could not bundle fonts (%s); using system-font fallback' % e)
