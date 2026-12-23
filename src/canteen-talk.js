// What the shop anna and the student say. Each line has the Tamil as it is
// spoken, the same words in English letters, and what they mean.
const line = (who, ta, say, en) => ({ who, ta, say, en });

export const GREETINGS = {
  cassandra: line('anna', 'வாங்க வாங்க! என்ன சாப்பிடுறீங்க?', 'Vaanga vaanga! Enna saapdureenga?', 'Come, come! What will you have?'),
  cafe: line('anna', 'சொல்லுப்பா, என்ன வேணும்?', 'Sollu pa, enna venum?', 'Tell me, what do you want?'),
  sankar: line('anna', 'வா நண்பா, பசிக்குதா?', 'Vaa nanba, pasikkudha?', 'Come, my friend. Hungry?'),
  gg: line('anna', 'வாங்க பாஸ்! இன்னைக்கு எல்லாமே செம்மையா இருக்கு!', 'Vaanga boss! Innaikku ellaame semmaya irukku!', 'Come, boss! Everything is great today!'),
};

// How each kind of food gets ready behind the counter.
export function prepFor({ name, kind }) {
  if (kind === 'cup') return 'pour';
  if (kind === 'glass') return 'blend';
  if (['cone', 'cake', 'packet', 'biscuit', 'bottle'].includes(kind) || /salad|curd/i.test(name)) return 'pick';
  return 'cook';
}

const REPLIES = {
  cook: (price) => line('anna', `சரிப்பா, ${price} ரூபா. சுட சுட போட்டு தரேன்!`, `Seri pa, ${price} rooba. Suda suda pottu tharen!`, `Sure, ${price} rupees. I'll make it piping hot!`),
  pour: (price) => line('anna', `சரிப்பா, ${price} ரூபா. ஸ்ட்ராங்கா ஒண்ணு போடறேன்!`, `Seri pa, ${price} rooba. Strong-a onnu podaren!`, `Sure, ${price} rupees. One strong one coming!`),
  blend: (price) => line('anna', `சரிப்பா, ${price} ரூபா. ஜில்லுனு போட்டு தரேன்!`, `Seri pa, ${price} rooba. Jillunu pottu tharen!`, `Sure, ${price} rupees. I'll make it nice and chilled!`),
  pick: (price) => line('anna', `சரிப்பா, ${price} ரூபா. இதோ எடுத்து தரேன்!`, `Seri pa, ${price} rooba. Idho eduthu tharen!`, `Sure, ${price} rupees. Here, let me get it!`),
};

const HANDOVERS = {
  hot: line('anna', 'இந்தாப்பா, சூடா இருக்கு, பாத்து!', 'Indhaa pa, soodaa irukku, paathu!', 'Here you go. It is hot, careful!'),
  cold: line('anna', 'இந்தாப்பா, ஜில்லுனு இருக்கு!', 'Indhaa pa, jillunu irukku!', 'Here you go, nice and cold!'),
  plain: line('anna', 'இந்தாப்பா, எடுத்துக்கோ!', 'Indhaa pa, eduthukko!', 'Here you go, take it!'),
};

export function banter(item) {
  const prep = prepFor(item);
  const served = { cook: 'hot', pour: 'hot', blend: 'cold', pick: item.kind === 'bottle' || item.kind === 'cone' ? 'cold' : 'plain' }[prep];
  const drink = ['cup', 'glass', 'bottle'].includes(item.kind);
  return {
    order: line('you', `அண்ணா, ஒரு ${item.name} குடுங்க!`, `Anna, oru ${item.name} kudunga!`, `Brother, one ${item.name} please!`),
    reply: REPLIES[prep](item.price),
    hurry: line('you', 'சீக்கிரம் ணா, கிளாஸுக்கு டைம் ஆச்சு!', 'Seekiram na, class-ku time aachu!', 'Quick, brother, I am late for class!'),
    ready: line('anna', 'ஆயிடுச்சு, ஆயிடுச்சு!', 'Aayiduchu, aayiduchu!', 'Almost done, almost done!'),
    handover: HANDOVERS[served],
    thanks: line('you', 'ரொம்ப தேங்க்ஸ் ணா!', 'Romba thanks na!', 'Thanks a lot, brother!'),
    taste: line('you', drink ? 'ஆஹா, செம்ம!' : 'செம்ம டேஸ்ட்!', drink ? 'Aahaa, semma!' : 'Semma taste!', drink ? 'Ah, superb!' : 'Superb taste!'),
    full: line('you', drink ? 'இப்போ தான் தெம்பா இருக்கு!' : 'வயிறு ஃபுல்!', drink ? 'Ippo dhaan thembaa irukku!' : 'Vayiru full!', drink ? 'Now I feel fresh!' : 'I am full!'),
  };
}

export const lineSeconds = ({ say }) => Math.min(3.6, 0.9 + say.length * 0.05);
