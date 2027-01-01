/**
 * The characters people can pick. To add one: copy a block, change the text,
 * then run `npm run previews <id>` to make its card picture.
 *  look  - what the person wears
 *  scene - where they are
 *  mood  - the expression on their face, see MOODS in workflow.ts
 *  busy  - lines shown while the picture is being made
 *  words - other words that find it while typing
 *  style - only when the picture should not look like a photo
 */
export type Mood = 'proud' | 'brave' | 'focused' | 'sly' | 'confident' | 'warm' | 'joyful' | 'wonder';
export type Character = { id: string; name: string; as: string; tagline: string; look: string; scene: string; light: string; mood: Mood; busy: string[]; words: string; style?: string };

export const characters: Character[] = [
  { id: 'royal', name: 'Royal', as: 'Indian royalty', tagline: 'Gold silk, pearls and a palace',
    look: 'Indian royalty in an embroidered gold silk royal outfit that suits them, a jewelled turban or crown and layered pearl necklaces',
    scene: 'in a grand Rajasthani palace hall', light: 'Warm daylight from tall arched windows on the left', mood: 'proud', busy: ['Polishing the jewels', 'Opening the palace gates', 'Tying the turban'], words: 'maharaja king raja prince rajasthan palace crown turban wedding' },
  { id: 'astronaut', name: 'Astronaut', as: 'an astronaut', tagline: 'One small step on the moon',
    look: 'an astronaut in a bulky, padded white space suit with a wide metal neck ring, a control box with switches on the chest, air hoses, straps and blank shoulder patches, and no helmet',
    scene: 'on the grey, rocky surface of the moon, with the large blue Earth low over the horizon at the left edge of the picture and only tiny stars in the rest of the black sky', light: 'Hard, white sunlight from the right, with deep shadows on the other side and a faint grey glow from the moon dust below', mood: 'wonder', busy: ['Checking the oxygen', 'Counting down', 'Landing on the moon'], words: 'space moon nasa rocket planet' },
  { id: 'superhero', name: 'Superhero', as: 'a superhero', tagline: 'Cape on, city below',
    look: 'an original superhero in a deep red and midnight blue armoured suit with a plain chest plate without any symbol, and a long flowing cape',
    scene: 'on a skyscraper rooftop above a glowing city at dusk', light: 'The last violet daylight from the sky in front, with a thin warm edge of light from the city behind', mood: 'brave', busy: ['Ironing the cape', 'Charging the powers', 'Scanning the city'], words: 'hero cape city power' },
  { id: 'knight', name: 'Knight', as: 'a medieval knight', tagline: 'Steel armour, stone castle',
    look: 'a medieval knight in engraved polished steel plate armour with a dark green cloak and no helmet',
    scene: 'in front of a stone castle on a misty morning', light: 'Soft, cool, overcast morning light through the mist', mood: 'brave', busy: ['Hammering the armour', 'Lowering the drawbridge', 'Saddling the horse'], words: 'medieval castle sword armour king' },
  { id: 'samurai', name: 'Samurai', as: 'a samurai', tagline: 'Lacquered armour, blossom',
    look: 'a samurai in traditional black and crimson lacquered armour with silk cords and no helmet',
    scene: 'in a temple garden with falling cherry blossom', light: 'Soft spring daylight filtered through the blossom from the upper left', mood: 'focused', busy: ['Lacing the armour', 'Sweeping the petals', 'Lighting the lanterns'], words: 'japan warrior sword blossom' },
  { id: 'wizard', name: 'Wizard', as: 'a wizard', tagline: 'Starry robes, glowing spells',
    look: 'a wizard in deep indigo velvet robes embroidered with silver stars, holding a carved wooden staff with a softly glowing crystal',
    scene: 'in an ancient candle-lit library full of old books', light: 'Warm, low candle light from the left, with dark, soft shadows on the right side', mood: 'confident', busy: ['Mixing the potion', 'Reading the old books', 'Waking the crystal'], words: 'magic witch spell library potion' },
  { id: 'pirate', name: 'Pirate', as: 'a pirate captain', tagline: 'Captain of a stormy sea',
    look: 'a pirate captain in a weathered navy coat with brass buttons, a white shirt, a leather belt and a plain tricorn hat',
    scene: 'on the wooden deck of a sailing ship at golden sunset', light: 'Low golden sunlight from the right, with a warm edge on the hat and shoulders', mood: 'sly', busy: ['Raising the sails', 'Reading the map', 'Following the compass'], words: 'ship sea captain treasure' },
  { id: 'detective', name: 'Detective', as: 'a 1940s detective', tagline: 'Trench coat, rain and neon',
    look: 'a 1940s private detective in a beige trench coat, a dark tie and a felt fedora',
    scene: 'on a rainy city street at night with soft neon reflections', light: 'A dim street lamp from the upper left and soft pink and blue neon from the right', mood: 'focused', busy: ['Following the clues', 'Turning on the neon', 'Waiting for the rain'], words: 'spy noir film city rain' },
  { id: 'rockstar', name: 'Rock star', as: 'a rock star on stage', tagline: 'Leather, guitar and lights',
    look: 'a rock star in a black leather jacket and a plain black t-shirt, holding an electric guitar',
    scene: 'on a concert stage with purple and amber spotlights and a cheering crowd behind', light: 'A warm amber stage light from the front right and purple spotlights from behind, which draw a violet edge on the hair and shoulders', mood: 'joyful', busy: ['Tuning the guitar', 'Testing the lights', 'Waking the crowd'], words: 'music singer guitar band concert' },
  { id: 'queen', name: 'Rajput queen', as: 'a royal Rajput person in a palace', tagline: 'Red silk and gold at dusk',
    look: 'Rajput royalty in a deep red silk outfit that suits them with heavy gold embroidery, a kundan necklace, earrings and a forehead jewel',
    scene: 'in a lamp-lit Rajasthan palace courtyard at dusk', light: 'Warm, golden lamp light from the left and the blue light of dusk from the right', mood: 'proud', busy: ['Lighting the lamps', 'Choosing the jewels', 'Folding the silk'], words: 'royal rani princess rajasthan palace wedding bride lehenga' },
  { id: 'explorer', name: 'Explorer', as: 'an explorer at a lost temple', tagline: 'Jungle mist, lost temple',
    look: 'an explorer in a khaki field shirt and a wide-brimmed hat, with binoculars around the neck',
    scene: 'in a misty jungle with sunbeams and an overgrown stone temple', light: 'Soft, green-tinted jungle light from above, with one pale sunbeam from the upper left', mood: 'wonder', busy: ['Opening the map', 'Crossing the river', 'Finding the temple'], words: 'jungle adventure forest safari travel' },
  { id: 'racer', name: 'Racing driver', as: 'a racing driver at sunset', tagline: 'Pit lane at sunset',
    look: 'a racing driver in a plain red and white racing suit without any logos, with one plain white helmet held under the left arm and the right arm hanging down with an empty hand',
    scene: 'in a race track pit lane at sunset', light: 'Low orange sunset light from the left, with long, soft shadows', mood: 'confident', busy: ['Warming the tyres', 'Checking the engine', 'Waiting for green'], words: 'car race sport speed formula' },
  { id: 'painting', name: 'Oil painting', as: 'a classic oil painting', tagline: 'A portrait for the museum',
    look: 'the subject of a classical portrait in elegant, high-necked emerald green silk clothes that suit them',
    scene: 'against a dark, warm studio background', light: 'Soft candle light from the upper left', mood: 'proud', busy: ['Stretching the canvas', 'Mixing the colours', 'Adding the last stroke'], words: 'art portrait museum canvas classic royal',
    style: 'A classical oil painting on canvas with visible brush strokes and soft candle light.' },
  { id: 'neon', name: 'Neon city', as: 'someone from a city of the future', tagline: 'Glowing streets, year 2099',
    look: 'someone from the future in a sleek black jacket with glowing cyan and pink light strips',
    scene: 'on a rainy street in a futuristic neon city at night', light: 'Pink neon light from the left and cyan neon light from the right, in an otherwise dark street', mood: 'focused', busy: ['Charging the jacket', 'Switching on the city', 'Calling a flying car'], words: 'future cyberpunk sci-fi night robot' },
  { id: 'pilot', name: 'Pilot', as: 'a fighter pilot', tagline: 'Ready on the runway',
    look: 'a fighter pilot in an olive green flight suit with blank patches, holding a plain helmet under one arm',
    scene: 'on a runway in front of a jet at golden hour', light: 'Low golden sunlight from the left', mood: 'confident', busy: ['Checking the sky', 'Starting the engines', 'Clearing the runway'], words: 'plane jet air force fly sky' },
  { id: 'chef', name: 'Master chef', as: 'a master chef', tagline: 'Fire in the kitchen',
    look: 'a master chef in a crisp white double-breasted chef jacket and apron',
    scene: 'in a busy restaurant kitchen with flames rising from a pan', light: 'Bright, soft kitchen light from above, with a warm glow from the flames on the left', mood: 'warm', busy: ['Sharpening the knives', 'Heating the pan', 'Tasting the sauce'], words: 'cook food kitchen restaurant' },
];

export const findCharacter = (id: string) => characters.find((c) => c.id === id);

/** Ready ideas that fit what was typed so far, best first. */
export function findIdeas(typed: string) {
  const words = typed.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !/^(an?|the|in|on|at|of|as|me|my|with|and|his|her)$/.test(w));
  const score = (c: Character) => {
    const all = `${c.name} ${c.as} ${c.tagline} ${c.words}`.toLowerCase().split(/[^\p{L}\p{N}]+/u);
    return words.reduce((n, w) => n + (all.some((a) => a.startsWith(w)) ? 1 : 0), 0);
  };
  return characters.map((c) => ({ c, n: score(c) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.c);
}
