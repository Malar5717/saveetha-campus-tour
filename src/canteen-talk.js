import { CLIP_SECONDS } from './canteen-clips.js';

// What the shop anna and the student say. Each line has the Tamil as it is
// spoken, the same words in English letters, what they mean, and its sound clips.
const line = (who, ta, say, en, ...clips) => ({ who, ta, say, en, clips });
export const LINE_GAP = 0.12;

export const GREETINGS = {
  cassandra: line('anna', 'வாங்க வாங்க! என்ன சாப்பிடுறீங்க?', 'Vaanga vaanga! Enna saapdureenga?', 'Come, come! What will you have?', 'anna.greet.cassandra'),
  cafe: line('anna', 'சொல்லுப்பா, என்ன வேணும்?', 'Sollu pa, enna venum?', 'Tell me, what do you want?', 'anna.greet.cafe'),
  sankar: line('anna', 'வா நண்பா, பசிக்குதா?', 'Vaa nanba, pasikkudha?', 'Come, my friend. Hungry?', 'anna.greet.sankar'),
  gg: line('anna', 'வாங்க பாஸ்! இன்னைக்கு எல்லாமே செம்மையா இருக்கு!', 'Vaanga boss! Innaikku ellaame semmaya irukku!', 'Come, boss! Everything is great today!', 'anna.greet.gg'),
};

// How each kind of food gets ready behind the counter.
export function prepFor({ name, kind }) {
  if (kind === 'cup') return 'pour';
  if (kind === 'glass') return 'blend';
  if (['cone', 'cake', 'packet', 'biscuit', 'bottle'].includes(kind) || /salad|curd/i.test(name)) return 'pick';
  return 'cook';
}

const REPLIES = {
  cook: ['சுட சுட போட்டு தரேன்!', 'Suda suda pottu tharen!', "I'll make it piping hot!"],
  pour: ['ஸ்ட்ராங்கா ஒண்ணு போடறேன்!', 'Strong-a onnu podaren!', 'One strong one coming!'],
  blend: ['ஜில்லுனு போட்டு தரேன்!', 'Jillunu pottu tharen!', 'I will make it nice and chilled!'],
  pick: ['இதோ, எடுத்து தரேன்!', 'Idho, eduthu tharen!', 'Here, let me get it!'],
};

const HANDOVERS = {
  hot: line('anna', 'இந்தாப்பா, சூடா இருக்கு, பாத்து!', 'Indhaa pa, soodaa irukku, paathu!', 'Here you go. It is hot, careful!', 'anna.hot'),
  cold: line('anna', 'இந்தாப்பா, ஜில்லுனு இருக்கு!', 'Indhaa pa, jillunu irukku!', 'Here you go, nice and cold!', 'anna.cold'),
  plain: line('anna', 'இந்தாப்பா, எடுத்துக்கோ!', 'Indhaa pa, eduthukko!', 'Here you go, take it!', 'anna.plain'),
};

export function banter(item) {
  const prep = prepFor(item);
  const served = { cook: 'hot', pour: 'hot', blend: 'cold', pick: item.kind === 'bottle' || item.kind === 'cone' ? 'cold' : 'plain' }[prep];
  const drink = ['cup', 'glass', 'bottle'].includes(item.kind);
  const [ta, say, en] = REPLIES[prep], drank = drink ? '.drink' : '';
  return {
    order: line('you', 'அண்ணா, இது ஒண்ணு குடுங்க!', 'Anna, idhu onnu kudunga!', 'Brother, one of this please!', 'order'),
    reply: line('anna', `${item.name}-ஆ? ${item.price} ரூபா. ${ta}`, `${item.name}-aa? ${item.price} rooba. ${say}`, `${item.name}? ${item.price} rupees. ${en}`, `item.${item.name}`, `price.${item.price}`, `anna.${prep}`),
    hurry: line('you', 'சீக்கிரம் ணா, கிளாஸுக்கு டைம் ஆச்சு!', 'Seekiram na, class-ku time aachu!', 'Quick, brother, I am late for class!', 'hurry'),
    ready: line('anna', 'ஆயிடுச்சு, ஆயிடுச்சு!', 'Aayiduchu, aayiduchu!', 'Almost done, almost done!', 'anna.ready'),
    handover: HANDOVERS[served],
    thanks: line('you', 'ரொம்ப தேங்க்ஸ் ணா!', 'Romba thanks na!', 'Thanks a lot, brother!', 'thanks'),
    taste: line('you', drink ? 'ஆஹா, செம்ம!' : 'செம்ம டேஸ்ட்!', drink ? 'Aahaa, semma!' : 'Semma taste!', drink ? 'Ah, superb!' : 'Superb taste!', `taste${drank}`),
    full: line('you', drink ? 'இப்போ தான் தெம்பா இருக்கு!' : 'வயிறு ஃபுல்!', drink ? 'Ippo dhaan thembaa irukku!' : 'Vayiru full!', drink ? 'Now I feel fresh!' : 'I am full!', `full${drank}`),
  };
}

// The student has a male and a female voice, to match the chosen walker.
export const clipsFor = ({ who, clips }, gender) => who === 'anna' ? clips : clips.map((name) => `${gender === 'female' ? 'her' : 'him'}.${name}`);

const length = (names) => names.reduce((sum, name) => sum + CLIP_SECONDS[name] + LINE_GAP, 0);
// Long enough for the slower of the two student voices, and to read the words.
export const lineSeconds = (line) => Math.max(1.3, length(clipsFor(line, 'male')), length(clipsFor(line, 'female')));
