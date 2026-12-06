"""Creates test photos with real EXIF (date, offset, GPS), including HEIC like an iPhone, and files with missing GPS / missing date.
Run with the shared interpreter:  %LOCALAPPDATA%\\BadgeForge\\venv\\Scripts\\python.exe tools\\make_test_photos.py
Output: tests/fixtures/photos/  (+ expected.json describing what the app must read back)"""
import json, os, random
from PIL import Image, ImageDraw
import piexif
import pillow_heif

pillow_heif.register_heif_opener()
OUT = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'photos'); os.makedirs(OUT, exist_ok=True)

def rat(x): return (int(round(x * 1000000)), 1000000)
def gps(lat, lon):
    def dms(v):
        v = abs(v); d = int(v); m = int((v - d) * 60); s = (v - d - m / 60) * 3600
        return ((d, 1), (m, 1), (int(round(s * 10000)), 10000))
    return {piexif.GPSIFD.GPSLatitudeRef: b'N' if lat >= 0 else b'S', piexif.GPSIFD.GPSLatitude: dms(lat),
            piexif.GPSIFD.GPSLongitudeRef: b'E' if lon >= 0 else b'W', piexif.GPSIFD.GPSLongitude: dms(lon)}
def picture(w, h, seed, label):
    random.seed(seed); im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    c1 = (random.randint(40, 120), random.randint(100, 180), random.randint(160, 230)); c2 = (random.randint(200, 255), random.randint(150, 220), random.randint(80, 160))
    for y in range(h): t = y / h; d.line([(0, y), (w, y)], fill=tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3)))
    for _ in range(14): x, y = random.randint(0, w), random.randint(h // 3, h); d.ellipse([x - 40, y - 40, x + 40, y + 40], fill=(255, 255, 255))
    d.text((20, 20), label, fill=(0, 0, 0)); return im
def exif_bytes(taken, off, lat, lon, orient=1):
    z = {'0th': {piexif.ImageIFD.Orientation: orient}, 'Exif': {}, 'GPS': {}}
    if taken: z['Exif'][piexif.ExifIFD.DateTimeOriginal] = taken.replace('-', ':').replace('T', ' ').encode(); z['Exif'][piexif.ExifIFD.DateTimeDigitized] = z['Exif'][piexif.ExifIFD.DateTimeOriginal]
    if off: z['Exif'][piexif.ExifIFD.OffsetTimeOriginal] = off.encode()
    if lat is not None: z['GPS'] = gps(lat, lon)
    return piexif.dump(z)

# name, kind, size, taken (wall clock), offset, lat, lon, orientation
CASES = [
    ('night_flight_1.jpg', 'jpg', (1600, 1067), '2026-03-04T23:30:00', '+02:00', None, None, 1),                      # flight: no GPS
    ('night_flight_2.jpg', 'jpg', (1600, 1067), '2026-03-05T00:40:00', '+02:00', None, None, 1),                      # just after midnight
    ('rome_1.heic', 'heic', (1600, 1200), '2026-03-05T11:20:00', '+01:00', 41.9028, 12.4964, 1),                      # iPhone HEIC + GPS
    ('rome_2.heic', 'heic', (1200, 1600), '2026-03-05T13:05:00', '+01:00', 41.8902, 12.4922, 1),
    ('boarding.jpg', 'jpg', (1600, 1067), '2026-03-05T17:15:00', '+01:00', 42.0924, 11.7960, 1),                      # at the port
    ('at_sea_gps.jpg', 'jpg', (1600, 1067), '2026-03-06T10:30:00', '+01:00', 40.75, 14.15, 1),                        # on ship in the Bay of Naples: nearest coastal city is only a suggestion
    ('at_sea_nogps.jpg', 'jpg', (1067, 1600), '2026-03-06T16:45:00', '+01:00', None, None, 1),
    ('naples.jpg', 'jpg', (1600, 1067), '2026-03-07T09:50:00', '+01:00', 40.8518, 14.2681, 1),
    ('rotated_phone.jpg', 'jpg', (1600, 1067), '2026-03-07T12:10:00', '+01:00', 40.8530, 14.2700, 6),                 # orientation tag 6 (portrait shot)
    ('no_exif_date.jpg', 'jpg', (1200, 900), None, None, None, None, 1),                                              # no date at all
    ('screenshot.png', 'png', (1000, 700), None, None, None, None, 1),                                                # PNG without EXIF
]
expected = {}
for name, kind, (w, h), taken, off, lat, lon, orient in CASES:
    im = picture(w, h, hash(name) % 1000, name); path = os.path.join(OUT, name)
    if kind == 'jpg': im.save(path, 'JPEG', quality=88, exif=exif_bytes(taken, off, lat, lon, orient) if (taken or lat is not None or orient != 1) else b'')
    elif kind == 'png': im.save(path, 'PNG')
    else:
        im.save(path, 'HEIF', quality=80, exif=exif_bytes(taken, off, lat, lon, orient)[6:])   # iPhone style: the Exif item holds the bare TIFF block
    expected[name] = {'takenLocal': taken, 'tzOffset': off, 'lat': lat, 'lon': lon, 'w': w if orient != 6 else h, 'h': h if orient != 6 else w}
open(os.path.join(OUT, 'expected.json'), 'w', encoding='utf-8').write(json.dumps(expected, indent=1))
# also a corrupt file and an unsupported type
open(os.path.join(OUT, 'broken.jpg'), 'wb').write(b'this is not a jpeg')
open(os.path.join(OUT, 'notes.txt'), 'w').write('not an image')
print('wrote', len(CASES), 'photos + broken.jpg + notes.txt')
