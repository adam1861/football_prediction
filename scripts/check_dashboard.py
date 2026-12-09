"""HTTP/SSR integration check against `npm start`; no browser required."""
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.request import urlopen


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hidden = 0
        self.text = []
        self.assets = set()

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.hidden += 1
        for name, value in attrs:
            if name in ('src', 'href') and value and value.startswith('/_next/'):
                self.assets.add(value)

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.hidden -= 1

    def handle_data(self, value):
        if not self.hidden:
            self.text.append(value)


base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3000'
with urlopen(base, timeout=30) as response:
    assert response.status == 200
    page = Page()
    page.feed(response.read().decode())
text = ''.join(page.text)
for expected in ['59.2%', '0.9299', '46.1%', '1.0537', 'Historical backtest explorer',
                 'Burnley FC', '69.5%', 'BACKTEST', '2023-08-11', 'elo-form-logit-v1', 'Observed:']:
    assert expected in text, expected
for removed in ['Wallet', 'Add to Bet', 'Generate New', '% confidence', 'Live Odds']:
    assert removed not in text, removed
with urlopen(base + '/backtest.json', timeout=30) as response:
    assert response.status == 200
    report = json.load(response)
root = Path(__file__).resolve().parents[1]
assert report == json.loads((root / 'reports/experiment.json').read_text())
for asset in page.assets:
    with urlopen(base + asset, timeout=30) as response:
        assert response.status == 200, asset
print(f'HTTP 200: homepage, exact {len(report["predictions"])}-prediction export, {len(page.assets)} static resources.')
print('SSR metrics, example probabilities, historical labels and removal of mock/betting controls: passed.')
print('This check does not exercise browser hydration, filters, pagination or visual layout.')
