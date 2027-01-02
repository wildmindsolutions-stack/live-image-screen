/**
 * The characters people can pick. To add one: copy a block, change the text,
 * then run `npm run previews <id>` to make its card picture.
 *  look  - what the person wears, from head to shoes
 *  pose  - how they stand and what they hold
 *  face  - something worn on the face, such as an eye patch. Only for characters that need it.
 *  scene - where they are
 *  mood  - the expression on their face, see MOODS in workflow.ts
 *  busy  - lines shown while the picture is being made
 *  style - only when the picture should not look like a photo
 */
export type Mood = 'proud' | 'brave' | 'focused' | 'sly' | 'confident' | 'warm' | 'joyful' | 'playful' | 'wonder';
export type Character = { id: string; name: string; as: string; tagline: string; look: string; pose: string; face?: string; scene: string; light: string; mood: Mood; busy: string[]; style?: string };

export const characters: Character[] = [
  { id: 'royal', name: 'Royal', as: 'Indian royalty', tagline: 'Gold silk, pearls and a palace',
    look: 'Indian royalty in an embroidered gold silk royal outfit that suits them, a jewelled turban or crown, layered pearl necklaces and embroidered gold shoes',
    pose: 'standing tall with one hand resting on the golden hilt of a long ceremonial sword that is fully inside its red velvet sheath',
    scene: 'in a grand Rajasthani palace hall with carved marble arches, painted gold ceilings, a silk carpet and a golden throne behind', light: 'Warm daylight from tall arched windows on the left', mood: 'proud', busy: ['Polishing the jewels', 'Opening the palace gates', 'Tying the turban'] },
  { id: 'astronaut', name: 'Astronaut', as: 'an astronaut', tagline: 'One small step on the moon',
    look: 'an astronaut in a bulky, padded white space suit with a wide metal neck ring, a control box with switches on the chest, air hoses, straps, blank shoulder patches, thick gloves and heavy moon boots',
    pose: 'standing on the moon dust between their own footprints, holding a white space helmet with a golden visor under one arm',
    scene: 'on the grey, rocky surface of the moon, with the large blue Earth low over the horizon at the left edge of the picture and only tiny stars in the rest of the black sky', light: 'Hard, white sunlight from the right, with deep shadows on the other side and a faint grey glow from the moon dust below', mood: 'wonder', busy: ['Checking the oxygen', 'Counting down', 'Landing on the moon'] },
  { id: 'superhero', name: 'Superhero', as: 'a superhero', tagline: 'Cape on, city below',
    look: 'an original superhero in a deep red and midnight blue suit of solid armour plates, with a plain chest plate without any symbol, a wide utility belt, armour plates hanging over the hips and thighs, sturdy dark trousers, heavy red boots and a long cape',
    pose: 'standing in a strong hero pose with both fists on the hips and the long cape blowing wide in the wind',
    scene: 'on a skyscraper rooftop above a glowing city at dusk', light: 'The last violet daylight from the sky in front, with a thin warm edge of light from the city behind', mood: 'brave', busy: ['Ironing the cape', 'Charging the powers', 'Scanning the city'] },
  { id: 'knight', name: 'Knight', as: 'a medieval knight', tagline: 'Steel armour, stone castle',
    look: 'a medieval knight in engraved polished steel plate armour from the neck to the steel shoes, with a smooth, flat chest plate, a dark green cloak and a bare head',
    pose: 'standing with both hands on the hilt of a long steel sword whose point rests on the ground, with a painted shield leaning beside them',
    scene: 'in front of a stone castle on a misty morning', light: 'Soft, cool, overcast morning light through the mist', mood: 'brave', busy: ['Hammering the armour', 'Lowering the drawbridge', 'Saddling the horse'] },
  { id: 'samurai', name: 'Samurai', as: 'a samurai', tagline: 'Lacquered armour, blossom',
    look: 'a samurai in traditional black and crimson lacquered armour with silk cords, armoured sleeves, wide dark trousers, shin guards and straw sandals, with a bare head',
    pose: 'standing in a ready stance with the feet apart, both hands close together on the long black handle of a single katana sword at waist height, its one shining blade pointing up and out to the side, away from the face',
    scene: 'in a temple garden with falling cherry blossom', light: 'Soft spring daylight filtered through the blossom from the upper left', mood: 'focused', busy: ['Lacing the armour', 'Sweeping the petals', 'Lighting the lanterns'] },
  { id: 'wizard', name: 'Wizard', as: 'a wizard', tagline: 'Starry robes, glowing spells',
    look: 'a wizard in long, deep indigo velvet robes embroidered with silver stars, a wide leather belt with small glass bottles, a tall pointed hat and soft leather boots',
    pose: 'holding a tall carved wooden staff with a glowing crystal in one hand, while a small ball of blue magic light floats above the other open hand',
    scene: 'in an ancient candle-lit library full of old books', light: 'Warm, low candle light from the left, with dark, soft shadows on the right side', mood: 'confident', busy: ['Mixing the potion', 'Reading the old books', 'Waking the crystal'] },
  { id: 'pirate', name: 'Pirate', as: 'a pirate captain', tagline: 'Captain of a stormy sea',
    look: 'a pirate captain in a long, weathered navy coat with brass buttons, a white shirt, a red sash, a leather belt, dark trousers, tall leather boots and a plain tricorn hat',
    pose: 'standing with one boot on a small treasure chest full of gold coins, holding a curved cutlass sword low in one hand',
    face: 'a black leather eye patch on a thin strap, covering one eye completely, while the other eye is open and looks into the camera',
    scene: 'on the wooden deck of a sailing ship at golden sunset', light: 'Low golden sunlight from the right, with a warm edge on the hat and shoulders', mood: 'sly', busy: ['Raising the sails', 'Reading the map', 'Following the compass'] },
  { id: 'detective', name: 'Detective', as: 'a 1940s detective', tagline: 'Trench coat, rain and neon',
    look: 'a 1940s private detective in a long beige trench coat, a dark tie, a felt fedora, dark trousers and polished leather shoes',
    pose: 'standing on the wet pavement, holding a large brass magnifying glass at chest height in one hand, with the other hand in the coat pocket',
    scene: 'on a rainy city street at night with soft neon reflections', light: 'A dim street lamp from the upper left and soft pink and blue neon from the right', mood: 'focused', busy: ['Following the clues', 'Turning on the neon', 'Waiting for the rain'] },
  { id: 'rockstar', name: 'Rock star', as: 'a rock star on stage', tagline: 'Leather, guitar and lights',
    look: 'a rock star in a black leather jacket, a plain black t-shirt, black jeans, a studded belt and black boots',
    pose: 'standing with the feet wide apart at the front of the stage, playing a shiny red electric guitar on a strap, with one hand on the neck of the guitar and the other on the strings',
    scene: 'on a concert stage with purple and amber spotlights and a cheering crowd behind', light: 'A warm amber stage light from the front right and purple spotlights from behind, which draw a violet edge on the hair and shoulders', mood: 'joyful', busy: ['Tuning the guitar', 'Testing the lights', 'Waking the crowd'] },
  { id: 'queen', name: 'Rajput queen', as: 'a royal Rajput person in a palace', tagline: 'Red silk and gold at dusk',
    look: 'Rajput royalty in a long, deep red silk outfit that suits them with heavy gold embroidery, a kundan necklace, earrings, a forehead jewel and embroidered shoes',
    pose: 'standing gracefully, holding a brass plate with small burning oil lamps and marigold flowers in both hands at waist height',
    scene: 'in a lamp-lit Rajasthan palace courtyard at dusk', light: 'Warm, golden lamp light from the left and the blue light of dusk from the right', mood: 'proud', busy: ['Lighting the lamps', 'Choosing the jewels', 'Folding the silk'] },
  { id: 'explorer', name: 'Explorer', as: 'an explorer at a lost temple', tagline: 'Jungle mist, lost temple',
    look: 'an explorer in a khaki field shirt with rolled sleeves, a canvas backpack on the shoulders, a leather belt, khaki trousers, muddy leather boots and a wide-brimmed hat',
    pose: 'standing on a mossy stone path, holding an old, unfolded paper treasure map open with both hands at waist height',
    scene: 'in a misty jungle with sunbeams and an overgrown stone temple', light: 'Soft, green-tinted jungle light from above, with one pale sunbeam from the upper left', mood: 'wonder', busy: ['Opening the map', 'Crossing the river', 'Finding the temple'] },
  { id: 'racer', name: 'Racing driver', as: 'a racing driver at sunset', tagline: 'Pit lane at sunset',
    look: 'a racing driver in a plain red and white racing suit without any logos, racing gloves and racing shoes',
    pose: 'standing in front of a low red single-seat racing car, holding one plain white helmet with both hands in front of the waist',
    scene: 'in a race track pit lane at sunset', light: 'Low orange sunset light from the left, with long, soft shadows', mood: 'confident', busy: ['Warming the tyres', 'Checking the engine', 'Waiting for green'] },
  { id: 'painting', name: 'Oil painting', as: 'a classic oil painting', tagline: 'A portrait for the museum',
    look: 'the subject of a classical full-length portrait in elegant, high-necked emerald green silk clothes that suit them and polished shoes',
    pose: 'standing beside a small round table with a vase of white roses, holding an old leather book against the chest with one hand',
    scene: 'in front of a warm brown painted wall with a heavy red velvet curtain at one side', light: 'Warm, bright window light from the upper left, which shows the face, the silk and the floor clearly,', mood: 'proud', busy: ['Stretching the canvas', 'Mixing the colours', 'Adding the last stroke'],
    style: 'A classical oil painting on canvas with visible brush strokes and soft candle light.' },
  { id: 'neon', name: 'Neon city', as: 'someone from a city of the future', tagline: 'Glowing streets, year 2099',
    look: 'someone from the future in a sleek black jacket with glowing cyan and pink light strips, black trousers with light strips and tall glowing boots',
    pose: 'standing in the middle of the wet street, holding a glowing cyan skateboard without wheels under one arm',
    scene: 'on a rainy street in a futuristic neon city at night', light: 'Pink neon light from the left and cyan neon light from the right, in an otherwise dark street', mood: 'focused', busy: ['Charging the jacket', 'Switching on the city', 'Calling a flying car'] },
  { id: 'pilot', name: 'Pilot', as: 'a fighter pilot', tagline: 'Ready on the runway',
    look: 'a fighter pilot in an olive green flight suit with blank patches, a survival vest, straps and black boots',
    pose: 'standing in front of the jet holding a grey flight helmet with a dark visor against the hip with one hand, with the other hand on the belt',
    scene: 'on a runway in front of a jet at golden hour', light: 'Low golden sunlight from the left', mood: 'confident', busy: ['Checking the sky', 'Starting the engines', 'Clearing the runway'] },
  { id: 'chef', name: 'Master chef', as: 'a master chef', tagline: 'Fire in the kitchen',
    look: 'a master chef in a crisp white double-breasted chef jacket, a long white apron, a tall chef hat, dark trousers and black kitchen shoes',
    pose: 'standing beside a stove where tall flames rise from a steel pan, holding one large wooden spoon up at chest height in one hand, with the other hand on the hip',
    scene: 'in a busy restaurant kitchen with steel shelves and hanging pans', light: 'Bright, soft kitchen light from above, with a warm glow from the flames', mood: 'playful', busy: ['Sharpening the knives', 'Heating the pan', 'Tasting the sauce'] },
];

export const findCharacter = (id: string) => characters.find((c) => c.id === id);
