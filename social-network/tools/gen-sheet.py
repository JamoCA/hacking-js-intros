"""
gen-sheet.py - makes the one picture file that scrape.js shows pieces of.

  python gen-sheet.py fetch     Ask the Atlas Cloud image model for one large
                                picture holding a grid of small ones, and
                                save it as assets/sheet-raw.png. Needs the
                                ATLASCLOUD_API_KEY environment variable. This
                                is a paid request, so it runs only when the
                                raw file is missing, and it is never retried.
  python gen-sheet.py process   Find the seams between the cells, cut each cell
                                out, and lay them back down on an exact grid
                                of CELL pixel squares. Saved as
                                ../faces.jpg (needs Pillow).

The script shows one cell at a time by sliding the whole sheet behind a
small window (CSS background-position). COLS and ROWS here must match the
data-sheet-cols and data-sheet-rows the script is told, which default to
the values below.
"""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = 'https://api.atlascloud.ai/api/v1'
UA = 'intro-tools/1.0'
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '..', 'assets', 'sheet-raw.png')
OUT = os.path.join(HERE, '..', 'faces.jpg')
COLS, ROWS, CELL, QUALITY = 6, 4, 160, 78

PROMPT = ('A contact sheet of 24 different portrait photographs ' +
	'arranged in an exact grid of 6 columns and 4 rows that fills the whole picture. Every cell is a perfect square of identical size. The cells touch edge to edge: no borders, no gaps, no margins, no frames, no captions, no numbers, no text anywhere. ' +
	'Each cell is a head-and-shoulders student ID photograph of a different invented college student about twenty years old, '
	'facing the camera, head centered in the cell with space above the hair, neutral expression or a slight smile. '
	'A varied mix of men and women, ethnicities, hairstyles, and everyday clothes. Plain studio backdrops in muted colors that vary '
	'from cell to cell: gray-blue, beige, olive, slate, dusty rose. The look of an early 2000s compact digital camera with soft direct flash. '
	'These are fictional people who do not resemble any real person or celebrity.')


def call(method, path, payload=None):
	k = os.environ.get('ATLASCLOUD_API_KEY')
	if not k:
		sys.exit('ATLASCLOUD_API_KEY is not set')
	req = urllib.request.Request(API + path, method=method,
		data=json.dumps(payload).encode() if payload is not None else None,
		headers={'Authorization': 'Bearer ' + k, 'User-Agent': UA, 'Content-Type': 'application/json'})
	try:
		with urllib.request.urlopen(req, timeout=120) as r:
			return json.load(r)
	except urllib.error.HTTPError as e:
		body = e.read().decode(errors='replace')
		try:
			return json.loads(body)
		except ValueError:
			sys.exit('%s %s -> %s: %s' % (method, path, e.code, body[:300]))


def fetch():
	if os.path.exists(RAW) and os.path.getsize(RAW) > 1000:
		print('have', RAW)
		return
	os.makedirs(os.path.dirname(RAW), exist_ok=True)
	# never retried: every POST is a billable task
	resp = call('POST', '/model/generateImage', {'model': 'openai/gpt-image-2/text-to-image', 'prompt': PROMPT,
		'size': '1536x1024', 'quality': 'medium', 'output_format': 'png'})
	pid = (resp.get('data') or {}).get('id')
	if not pid:
		sys.exit('submit failed: ' + json.dumps(resp)[:300])
	for _ in range(100):
		time.sleep(3)
		d = call('GET', '/model/prediction/' + pid).get('data') or {}
		if d.get('status') in ('completed', 'succeeded'):
			out = d.get('outputs')
			url = out[0] if isinstance(out, list) else out
			subprocess.run(['curl', '-s', '--retry', '3', '-A', UA, '-o', RAW, url], check=True)
			print('made', RAW, os.path.getsize(RAW), 'bytes')
			return
		if d.get('status') == 'failed':
			sys.exit('failed: ' + json.dumps(d)[:300])
	sys.exit(pid + ' timed out')


def seams(im, n, axis):
	"""The image model draws the grid by eye, so the seams between cells are only roughly even.
	This finds each one: the strongest straight edge near where an even grid would put it."""
	from PIL import Image, ImageChops
	g = im.convert('L')
	w, h = g.size
	diff = ImageChops.difference(g, ImageChops.offset(g, 1 if axis == 0 else 0, 0 if axis == 0 else 1))
	vals = list(diff.resize((w, 1) if axis == 0 else (1, h), Image.BOX).getdata())
	size = w if axis == 0 else h
	out = [0]
	for k in range(1, n):
		mid, reach = round(size * k / n), size // (n * 7)
		out.append(max(range(mid - reach, mid + reach + 1), key=lambda i: vals[i]))
	return out + [size]


def process():
	from PIL import Image
	im = Image.open(RAW).convert('RGB')
	xs, ys = seams(im, COLS, 0), seams(im, ROWS, 1)
	print('column seams', xs, 'row seams', ys)
	sheet = Image.new('RGB', (COLS * CELL, ROWS * CELL))
	for r in range(ROWS):
		for c in range(COLS):
			# the largest centered square that fits the cell, a few pixels in from the seams
			w, h = xs[c + 1] - xs[c] - 6, ys[r + 1] - ys[r] - 6
			side = min(w, h)
			x, y = xs[c] + 3 + (w - side) // 2, ys[r] + 3 + (h - side) // 2
			sheet.paste(im.crop((x, y, x + side, y + side)).resize((CELL, CELL), Image.LANCZOS), (c * CELL, r * CELL))
	sheet.save(OUT, 'JPEG', quality=QUALITY, optimize=True, progressive=True)
	print('wrote', os.path.normpath(OUT), sheet.size, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
	cmd = sys.argv[1] if len(sys.argv) > 1 else ''
	if cmd == 'fetch':
		fetch()
	elif cmd == 'process':
		process()
	else:
		sys.exit(__doc__)
