"""HTTP/SSR integration check against `npm start`; no browser required."""
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode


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
                 'Choose your match', 'Home team', 'Away team', 'Predict match', 'Burnley FC', '69.5%', 'BACKTEST', '2023-08-11', 'elo-form-logit-v1', 'Observed:']:
    assert expected in text, expected
for removed in ['Wallet', 'Add to Bet', 'Generate New', '% confidence', 'Live Odds']:
    assert removed not in text, removed
with urlopen(base + '/backtest.json', timeout=30) as response:
    assert response.status == 200
    report = json.load(response)
root = Path(__file__).resolve().parents[1]
assert report == json.loads((root / 'reports/experiment.json').read_text())
with urlopen(base + '/model-snapshot.json', timeout=30) as response:
    assert response.status == 200
    snapshot = json.load(response)
assert snapshot == json.loads((root / 'reports/matchups.json').read_text())
assert len(snapshot['predictions']) == len(snapshot['teams']) * (len(snapshot['teams']) - 1)
assert snapshot['data_through'] in text
if snapshot['stale']:
    assert 'Source data is delayed' in text
pairs = [('Arsenal FC', 'Chelsea FC'), ('Chelsea FC', 'Arsenal FC')]
for home, away in pairs:
    query = urlencode({'home': home, 'away': away})
    with urlopen(base + '/api/predict?' + query, timeout=30) as response:
        assert response.status == 200
        output = json.load(response)
    expected = next(m for m in snapshot['predictions'] if m['home'] == home and m['away'] == away)
    assert output['probabilities'] == expected['probabilities']
    assert output['home'] == home and output['away'] == away
    assert output['data_through'] == snapshot['data_through']
    assert output['pipeline_fingerprint'] == snapshot['pipeline_fingerprint']
for params in [{}, {'home': 'Arsenal FC', 'away': 'Arsenal FC'}, {'home': 'Unknown', 'away': 'Chelsea FC'}]:
    try:
        urlopen(base + '/api/predict?' + urlencode(params), timeout=30)
        raise AssertionError('Invalid team selection was accepted')
    except HTTPError as error:
        assert error.code == 400
print('Prediction API: both home/away orientations match the generated model export; three invalid selections rejected with HTTP 400.')
for asset in page.assets:
    with urlopen(base + asset, timeout=30) as response:
        assert response.status == 200, asset
print(f'HTTP 200: homepage, exact {len(report["predictions"])}-prediction export, {len(page.assets)} static resources.')
print('SSR metrics, example probabilities, historical labels and removal of mock/betting controls: passed.')
print('This check does not exercise browser hydration, filters, pagination or visual layout.')
