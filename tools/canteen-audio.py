"""Makes canteen-audio.js, the voices and kitchen sounds of the canteen film, and
src/canteen-clips.js, how long each one lasts.

Only needed after changing a line, a dish or a price. Run from the repository root:

    pip install piper-tts av numpy
    python tools/canteen-audio.py VOICES KITCHEN

VOICES holds ta_IN-rasa_male-medium and ta_IN-rasa_female-medium (.onnx and .onnx.json)
from huggingface.co/tinisoft, CC BY 4.0. KITCHEN holds the numbered .ogg files named
in the cut() calls below, from bigsoundbank.com, CC0. Keep both outside the repository.
"""
import base64, io, json, subprocess, sys

import av
import numpy as np
from piper import PiperVoice, SynthesisConfig

VOICES, KITCHEN = sys.argv[1:3]
OUT = 'canteen-audio.js'
SECONDS = 'src/canteen-clips.js'
menu = json.loads(subprocess.run(['node', '--input-type=module', '-e', """
import { SHOPS } from './src/menus.js';
const items = SHOPS.flatMap((shop) => shop.items);
console.log(JSON.stringify({ names: [...new Set(items.map((i) => i.name))], prices: [...new Set(items.map((i) => i.price))].sort((a, b) => a - b) }));
"""], capture_output=True, check=True).stdout)

# English menu word=Tamil spelling/first sound/last sound. The sounds are only
# given where Tamil letters leave them open, such as p or b.
WORDS = dict(p.split('=') for p in '''Filter=ஃபில்டர்|Coffee=காஃபி|Milk=மில்க்//k|Hot=ஹாட்//ʈ|Chocolate=சாக்லேட்//ʈ|Tea=டீ|Parcel=பார்சல்
|Cold=கோல்ட்|Boost=பூஸ்ட்/b|Rose=ரோஸ்|Shake=ஷேக்//k|Lemon=லெமன்|Juice=ஜூஸ்|Soda=சோடா|Watermelon=வாட்டர்மெலன்
|Pineapple=பைனாப்பிள்|Mosambi=மொசம்பி|Water=வாட்டர்|Bottle=பாட்டில்/b|Mini=மினி|Samosa=சமோசா|Onion=ஆனியன்
|Chat=சாட்/tʃ/ʈ|Pani=பானி|Poori=பூரி|Bhel=பேல்/b|Masala=மசாலா|Thai=தாய்|Popcorn=பாப்கார்ன்|Cheese=சீஸ்/tʃ
|Dosa=தோசை|Chapathi=சப்பாத்தி|Egg=எக்|Omelette=ஆம்லெட்//ʈ|Single=சிங்கிள்|Double=டபுள்/ɖ|Bread=பிரெட்/b
|Plain=ப்ளைன்|Maggi=மேகி|Chicken=சிக்கன்/tʃ|Macaroni=மேக்ரோனி|Pasta=பாஸ்தா|Mushroom=மஷ்ரூம்|Penne=பென்னே
|Indian=இண்டியன்|Tomato=டொமேட்டோ/ʈ|Frankie=ஃபிராங்கி|Paneer=பன்னீர்|Veg=வெஜ்|Roll=ரோல்|Sandwich=சாண்ட்விச்
|Club=கிளப்|Corn=கார்ன்|Burger=பர்கர்/b|French=ஃபிரெஞ்ச்|Fries=ஃபிரைஸ்|Nuggets=நக்கெட்ஸ்|Momos=மோமோஸ்
|Puff=பஃப்|Cutlet=கட்லெட்//ʈ|Sweetcorn=ஸ்வீட் கார்ன்|Soup=சூப்//p|Vegetable=வெஜிடபிள்|Broccoli=பிரோக்கோலி/b
|Sweet=ஸ்வீட்|and=அண்ட்|Sour=சவர்|Fruit=ஃபுரூட்//ʈ|Salad=சாலட்|Black=பிளாக்/b/k|Green=கிரீன்/ɡ
|Horlicks=ஹார்லிக்ஸ்|Fresh=ஃபிரெஷ்|Lime=லைம்|Buttermilk=பட்டர்மில்க்/b/k|Amla=ஆம்லா|Beetroot=பீட்ரூட்/b/ʈ
|Cucumber=குக்கும்பர்|Papaya=பப்பாயா|Yellow=யெல்லோ|Banana=பனானா/b|Apple=ஆப்பிள்|Carrot=கேரட்//ʈ|Fig=ஃபிக்
|Grapes=கிரேப்ஸ்/ɡ|Grape=கிரேப்/ɡ/p|Guava=குவாவா/ɡ|Sapota=சப்போட்டா|Mango=மேங்கோ|Melon=மெலன்|Combo=காம்போ
|Orange=ஆரஞ்சு|Pomegranate=பொமோகிரனேட்//ʈ|Red=ரெட்|ABC=ஏ பி சி|Avocado=அவகாடோ|Kiwi=கிவி|Lassi=லஸ்ஸி
|Flavoured=ஃபிளேவர்ட்|Icecream=ஐஸ்கிரீம்|Dry=டிரை/ɖ|Falooda=ஃபலூடா|Special=ஸ்பெஷல்|Mojito=மொஹிட்டோ
|Litchi=லிச்சி|Strawberry=ஸ்ட்ராபெரி|Cocktail=காக்டெயில்|Milkshake=மில்க்ஷேக்//k|Chikku=சிக்கு/tʃ
|Muskmelon=மஸ்க்மெலன்|Musk=மஸ்க்|Caramel=கேரமல்|Custard=கஸ்டர்ட்|Dragon=டிராகன்/ɖ|White=வைட்//ʈ
|Badam=பாதாம்/b|Mixed=மிக்ஸ்ட்|Sharjah=ஷார்ஜா|Vanilla=வெனிலா|Creamshake=கிரீம்ஷேக்//k
|Blackcurrant=பிளாக்கரண்ட்/b|Blueberry=ப்ளூபெரி/b|Bourbon=போர்பன்/b|Butterscotch=பட்டர்ஸ்காட்ச்/b
|Dates=டேட்ஸ்/ɖ|Oreo=ஓரியோ|Pista=பிஸ்தா|Snickers=ஸ்னிக்கர்ஸ்|Dark=டார்க்/ɖ/k|Bounce=பவுன்ஸ்/b|Ice=ஐஸ்
|Cream=கிரீம்|Brownie=பிரௌனி/b|with=வித்|Cake=கேக்//k|Biscuit=பிஸ்கட்/b/ʈ|Biscuits=பிஸ்கட்ஸ்/b|Pongal=பொங்கல்
|Medhu=மெது|Vadai=வடை|Karam=கார|Podi=பொடி|Ghee=நெய்|Roast=ரோஸ்ட்|Parotta=பரோட்டா|Variety=வெரைட்டி|Rice=ரைஸ்
|Pulao=புலாவ்|Biryani=பிரியாணி/b|Biriyani=பிரியாணி/b|Chilli=சில்லி/tʃ|Gobi=கோபி/ɡ|Fried=ஃபிரைட்
|Noodles=நூடுல்ஸ்|Curd=தயிர்|Sambar=சாம்பார்|65=சிக்ஸ்டி ஃபைவ்|Kadai=கடாய்|Coke=கோக்//k|Butter=பட்டர்/b
|Winkies=விங்கீஸ்|Too=டூ/ʈ|Yumm=யம்|Chips=சிப்ஸ்|or=ஆர்'''.replace('\n', '').split('|'))
WHOLE = {
    'Tea Parcel 250 ml': 'டீ பார்சல்',
    'Filter Coffee Parcel 250 ml': 'ஃபில்டர் காஃபி பார்சல்',
    'Dosa 2 pcs': 'ரெண்டு தோசை',
    'Poori 4 pcs': 'நாலு பூரி',
    'Chapathi 3 pcs': 'மூணு சப்பாத்தி',
    'Parotta 2 pcs': 'ரெண்டு பரோட்டா',
    'Curd Rice': 'தயிர் சாதம்',
    'Sambar Rice': 'சாம்பார் சாதம்',
    'Lime Others': 'லைம் ஜூஸ்',
    'Coke, Fanta, Sprite or Thums Up': 'கூல் டிரிங்க்ஸ்',
    'Water Bottle 1 L': 'ஒரு லிட்டர் வாட்டர் பாட்டில்/b',
    'Water Bottle 2 L': 'ரெண்டு லிட்டர் வாட்டர் பாட்டில்/b',
    'Water Bottle 5 L': 'அஞ்சு லிட்டர் வாட்டர் பாட்டில்/b',
    'Water Bottle 500 ml': 'அரை லிட்டர் வாட்டர் பாட்டில்/b',
    'Medhu Vadai': 'மெதுவடை',
    'Sweetcorn': 'ஸ்வீட் கார்ன்',
}

UNITS = ['', 'ஒண்ணு', 'ரெண்டு', 'மூணு', 'நாலு', 'அஞ்சு', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒம்பது']
TEENS = {10: 'பத்து', 12: 'பன்னெண்டு', 15: 'பதினஞ்சு', 18: 'பதினெட்டு'}
# Each ten on its own, and the way it joins a unit.
TENS = {
    20: ('இருபது', 'இருபத்தி'), 30: ('முப்பது', 'முப்பத்தி'), 40: ('நாப்பது', 'நாப்பத்தி'), 50: ('அம்பது', 'அம்பத்தி'),
    60: ('அறுபது', 'அறுபத்தி'), 70: ('எழுபது', 'எழுபத்தி'), 80: ('எண்பது', 'எண்பத்தி'), 90: ('தொண்ணூறு', 'தொண்ணூத்தி'),
}


def number(n):
    if n == 100:
        return 'நூறு'
    if n > 100:
        return 'நூத்தி ' + number(n - 100)
    if n < 10:
        return UNITS[n]
    if n in TEENS:
        return TEENS[n]
    alone, joined = TENS[n // 10 * 10]
    if n % 10 == 0:
        return alone
    return joined[:-2] + 'தஞ்சு' if n % 10 == 5 else joined + ' ' + UNITS[n % 10]


def spell(name):
    return WHOLE.get(name) or ' '.join(WORDS[word] for word in name.split())


# "Dosa" becomes "Dosaiyaa?", the way an anna repeats an order back.
def asked(text):
    *rest, last = text.split(' ')
    body, *marks = last.split('/')
    if body[-2:] in ('க்', 'ட்', 'ப்', 'ச்') and body not in ('சாலட்', 'ஃபிக்', 'பஃப்') and body[-3:-1] != body[-2] * 2:
        # Loan words double a hard last sound: "keekkaa?", "omlettaa?".
        body += body[-2] + 'ா'
    elif body[-1] in '்ு':
        body = body[:-1] + 'ா'
    else:
        body += 'யா' if body[-1] in 'ிீெேை' else 'வா'
    return ' '.join(rest + ['/'.join([body] + marks[:1])]) + '?'


SOFT = {'k': 'ɡ', 'ʈ': 'ɖ', 'p': 'b'}


# Sounds of a line, with the first and last sounds of each word set as marked.
def phonemes(voice, text):
    out = []
    for word in text.split(' '):
        stop = word[-1] if word[-1] in ',.!?' else ''
        body, *marks = word.removesuffix(stop).split('/')
        sounds = [c for part in voice.phonemize(body + stop) for c in part]
        if marks and marks[0]:
            first = next(i for i, c in enumerate(sounds) if c not in 'ˈˌʲ')
            sounds[first:first + 1] = marks[0]
        if len(marks) > 1:
            last = max(i for i, c in enumerate(sounds) if c not in ',.!? ')
            if sounds[last] == SOFT[marks[1]]:
                sounds[last] = marks[1]
        out += [' '] * bool(out) + sounds
    return list(''.join(out).replace('ʈɖ', 'ʈʈ'))


ANNA = {
    'greet.cassandra': 'வாங்க வாங்க! என்ன சாப்பிடுறீங்க?',
    'greet.cafe': 'சொல்லுப்பா, என்ன வேணும்?',
    'greet.sankar': 'வா நண்பா, பசிக்குதா?',
    'greet.gg': 'வாங்க பாஸ்/b! இன்னைக்கு எல்லாமே செம்மையா இருக்கு!',
    'cook': 'சுட சுட போட்டு தரேன்!',
    'pour': 'ஸ்ட்ராங்கா ஒண்ணு போடறேன்!',
    'blend': 'ஜில்லுனு போட்டு தரேன்!',
    'pick': 'இதோ, எடுத்து தரேன்!',
    'ready': 'ஆயிடுச்சு, ஆயிடுச்சு!',
    'hot': 'இந்தாப்பா, சூடா இருக்கு, பாத்து!',
    'cold': 'இந்தாப்பா, ஜில்லுனு இருக்கு!',
    'plain': 'இந்தாப்பா, எடுத்துக்கோ!',
}
STUDENT = {
    'order': 'அண்ணா, இது ஒண்ணு குடுங்க!',
    'hurry': 'சீக்கிரம் ணா, கிளாஸுக்கு டைம் ஆச்சு!',
    'thanks': 'ரொம்ப தேங்க்ஸ் ணா!',
    'taste': 'செம்ம டேஸ்ட்!',
    'taste.drink': 'ஆஹா, செம்ம!',
    'full': 'வயிறு ஃபுல்!',
    'full.drink': 'இப்போ தான் தெம்பா இருக்கு!',
}

SR = 22050
MODELS = {g: PiperVoice.load(f'{VOICES}/ta_IN-rasa_{g}-medium.onnx') for g in ('male', 'female')}
# Speaker: voice model, how much higher it is played, and how much slower.
SPEAKERS = {'anna': ('male', .96, 1.34), 'him': ('male', 1.1, 1.38), 'her': ('female', 1.0, 1.0)}


def resample(a, step):
    return np.interp(np.arange(0, len(a) - 1, step), np.arange(len(a)), a)


def loudness(a, window=220):
    return np.sqrt(np.convolve(a * a, np.ones(window) / window, 'same'))


# Trims silence, removes rumble, evens out the volume and softens both ends.
def clean(a):
    level = loudness(a)
    loud = np.where(level > level.max() * .03)[0]
    a = a[max(0, loud[0] - 500):loud[-1] + 900].copy()
    spectrum = np.fft.rfft(a)
    spectrum[np.fft.rfftfreq(len(a), 1 / SR) < 70] = 0
    a = np.fft.irfft(spectrum, len(a))
    level = loudness(a)
    a *= .17 / np.sqrt((a[level > level.max() * .15] ** 2).mean())
    a = np.tanh(a * 1.05) / 1.05
    a[:110] *= np.linspace(0, 1, 110)
    a[-600:] *= np.linspace(1, 0, 600)
    return a


def take(who, text, pace):
    model, higher, slower = SPEAKERS[who]
    voice = MODELS[model]
    config = SynthesisConfig(length_scale=pace * slower * higher, noise_scale=.6, noise_w_scale=.7)
    a = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(phonemes(voice, text)), config)
    a = np.asarray(a[0] if isinstance(a, tuple) else a, dtype='f8').reshape(-1)
    return clean(a if higher == 1 else resample(a, higher))


# Each take differs a little, so keep the one of middle length.
def say(who, text, pace=1.0):
    return sorted((take(who, text, pace) for _ in range(3)), key=len)[1]


def load(path):
    parts, to_mono = [], av.AudioResampler('flt', 'mono', SR)
    for frame in [*av.open(path).decode(audio=0), None]:
        parts += [out.to_ndarray()[0] for out in to_mono.resample(frame)]
    return np.concatenate(parts)


def mp3(a, rate, kbps):
    a = np.clip(a, -1, 1)
    if rate != SR:
        spectrum = np.fft.rfft(a)
        spectrum[np.fft.rfftfreq(len(a), 1 / SR) > rate * .48] = 0
        a = resample(np.fft.irfft(spectrum, len(a)), SR / rate)
    data = io.BytesIO()
    with av.open(data, 'w', format='mp3', options={'id3v2_version': '0', 'write_id3v1': '0'}) as file:
        stream = file.add_stream('libmp3lame', rate=rate, layout='mono')
        stream.codec_context.bit_rate = kbps * 1000
        frame = av.AudioFrame.from_ndarray((a * 32767).astype('<i2')[None], format='s16', layout='mono')
        frame.sample_rate = rate
        planar = av.AudioResampler('s16p', 'mono', rate)
        for part in [*planar.resample(frame), *planar.resample(None), None]:
            file.mux(stream.encode(part))
    return data.getvalue()


kitchen = {}


# Takes seconds start to end of a recording, at an average (rms) or a peak volume.
def cut(name, number, start, end, rms=None, peak=.7, loop=False):
    a = load(f'{KITCHEN}/{number}.ogg')[int(start * SR):int(end * SR)].astype('f8')
    spectrum, hz = np.fft.rfft(a), np.fft.rfftfreq(len(a), 1 / SR)
    spectrum[hz < 60] = 0
    a = np.fft.irfft(spectrum, len(a))
    seconds = None
    if loop:
        # Fold the end over the start, then repeat 0.3 s so any loop point inside is seamless.
        fold = int(.25 * SR)
        rise, length = np.linspace(0, 1, fold), len(a) - fold
        once = a[:length].copy()
        once[:fold] = a[:fold] * np.sqrt(rise) + a[length:] * np.sqrt(1 - rise)
        a, seconds = np.concatenate([once, once[:int(.3 * SR)]]), length / SR
    else:
        a[:100] *= np.linspace(0, 1, 100)
        a[-900:] *= np.linspace(1, 0, 900)
    a *= rms / np.sqrt((a ** 2).mean()) if rms else peak / abs(a).max()
    kitchen['kitchen.' + name] = np.tanh(a), seconds


cut('fry', '0314', 6, 9.25, rms=.15, loop=True)
cut('spatula', '0485', 6.95, 7.8)
cut('mixer', '1752', 3, 5.25, rms=.15, loop=True)
cut('pour', '1155', 1, 3.3, rms=.14)
cut('packet', '1433', 1.6, 3.15, rms=.13)
cut('plate', '1190', 12.45, 13.05)
cut('glass', '1204', 9.05, 9.6)


# One whole chew, sip or swallow, without rumble or hiss, that starts and ends in silence.
def bit(number, start, end, peak, low, high, rise=.012, fall=.08):
    a = load(f'{KITCHEN}/{number}.ogg')[int(start * SR):int(end * SR)].astype('f8')
    spectrum, hz = np.fft.rfft(a), np.fft.rfftfreq(len(a), 1 / SR)
    spectrum *= 1 / np.sqrt(1 + (low / np.maximum(hz, 1)) ** 6) / np.sqrt(1 + (hz / high) ** 4)
    a = np.fft.irfft(spectrum, len(a))
    up, down = int(rise * SR), int(fall * SR)
    a[:up] *= np.sin(np.linspace(0, np.pi / 2, up)) ** 2
    a[-down:] *= np.cos(np.linspace(0, np.pi / 2, down)) ** 2
    return a * peak / abs(a).max()


# Puts the bits of one mouthful at their times in seconds.
def mouthful(name, *bits):
    a = np.zeros(int(max(at + len(b) / SR for at, b in bits) * SR) + 1)
    for at, b in bits:
        a[int(at * SR):int(at * SR) + len(b)] += b
    kitchen['kitchen.' + name] = a, None


def chew(start, end, peak):
    return bit('0407', start, end, peak, 260, 5200, rise=.02, fall=.12)


def crunch(start, end, peak):
    return bit('1430', start, end, peak, 180, 7500, fall=.1)


def swallow(start, end, peak):
    return bit('3247', start, end, peak, 90, 2200, rise=.015, fall=.06)


def slurp(start, end, peak):
    return bit('1244', start, end, peak, 250, 3800, rise=.12, fall=.16)


# Three different mouthfuls of each kind, all shorter than the 1.15 s between bites.
mouthful('soft.0', (0, chew(1.66, 2.0, .35)), (.54, chew(3.78, 4.1, .25)))
mouthful('soft.1', (0, chew(3.08, 3.42, .33)), (.56, chew(8.38, 8.7, .23)))
mouthful('soft.2', (0, chew(7.66, 7.98, .33)), (.48, chew(4.5, 4.76, .21)), (.82, swallow(2.92, 3.16, .13)))
mouthful('crunch.0', (0, crunch(2.87, 3.16, .46)), (.36, crunch(4.08, 4.32, .27)), (.72, crunch(5.22, 5.46, .18)))
mouthful('crunch.1', (0, crunch(10.8, 11.06, .46)), (.38, crunch(11.88, 12.14, .26)), (.74, crunch(12.94, 13.18, .18)))
mouthful('crunch.2', (0, crunch(3.5, 3.76, .43)), (.36, crunch(4.66, 4.92, .24)), (.76, swallow(5.52, 5.76, .16)))
mouthful('straw.0', (0, slurp(.9, 1.45, .17)), (.62, swallow(4.62, 4.8, .24)))
mouthful('straw.1', (0, slurp(1.7, 2.2, .16)), (.58, swallow(2.92, 3.16, .22)))
mouthful('straw.2', (0, slurp(2.4, 2.95, .17)), (.62, swallow(5.52, 5.76, .24)))
mouthful('sip.0', (0, slurp(1.0, 1.32, .1)), (.42, swallow(4.62, 4.8, .24)))
mouthful('sip.1', (0, slurp(2.0, 2.3, .1)), (.4, swallow(5.52, 5.76, .22)))
mouthful('sip.2', (0, slurp(2.7, 3.02, .1)), (.42, swallow(2.92, 3.16, .22)))

rows, lengths = [], []


def add(name, a, rate, kbps, seconds=None):
    data = base64.b64encode(mp3(a, rate, kbps)).decode()
    rows.append(f"  {json.dumps(name)}: '{data}',\n")
    lengths.append(f'  {json.dumps(name)}: {round(seconds or len(a) / SR, 2)},\n')


for key, text in ANNA.items():
    add(f'anna.{key}', say('anna', text), 16000, 24)
for who in ('him', 'her'):
    for key, text in STUDENT.items():
        add(f'{who}.{key}', say(who, text), 16000, 24)
for price in menu['prices']:
    add(f'price.{price}', say('anna', number(price) + ' ரூபா.', .85), 16000, 16)
for name in menu['names']:
    add(f'item.{name}', say('anna', asked(spell(name)), .84), 16000, 16)
for name, (a, seconds) in kitchen.items():
    add(name, a, SR, 32, seconds)

HEAD = '''// Sound clips for the canteen film, as MP3 in base64. Made by tools/canteen-audio.py.
// The tour loads this file at a canteen counter, so it stays outside index.html.
// Voices: Piper Tamil "Rasa" male and female by tinisoft, trained on AI4Bharat
// Rasa, CC BY 4.0, edited. Kitchen: recordings from BigSoundBank.com, CC0.
'''
with open(OUT, 'w', newline='\n', encoding='utf-8') as file:
    file.write(HEAD + 'globalThis.CANTEEN_CLIPS = {\n' + ''.join(rows) + '};\n')
with open(SECONDS, 'w', newline='\n', encoding='utf-8') as file:
    file.write('// Seconds each clip in canteen-audio.js lasts, or the length of its loop.\n// Made by tools/canteen-audio.py.\nexport const CLIP_SECONDS = {\n' + ''.join(lengths) + '};\n')
print(OUT, len(rows), 'clips,', sum(map(len, rows)) // 1024, 'KB')
