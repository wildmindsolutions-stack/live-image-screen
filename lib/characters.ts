/**
 * The characters people can pick. To add one: copy a block, change the text,
 * then run `npm run previews <id>` to make its card picture.
 *  look  - what the person wears
 *  scene - where they are
 *  busy  - lines shown while the picture is being made
 */
export type Character = { id: string; name: string; as: string; tagline: string; look: string; scene: string; busy: string[] };

export const characters: Character[] = [
  { id: 'royal', name: 'Royal', as: 'Indian royalty', tagline: 'Gold silk, pearls and a palace',
    look: 'Indian royalty in an embroidered gold silk royal outfit that suits them, a jewelled turban or crown and layered pearl necklaces',
    scene: 'in a grand Rajasthani palace hall', busy: ['Polishing the jewels', 'Opening the palace gates', 'Tying the turban'] },
  { id: 'astronaut', name: 'Astronaut', as: 'an astronaut', tagline: 'One small step on the moon',
    look: 'an astronaut in a detailed plain white space suit with an open neck ring, no helmet, and blank fabric shoulder patches',
    scene: 'on the surface of the moon with Earth in the black sky', busy: ['Checking the oxygen', 'Counting down', 'Landing on the moon'] },
  { id: 'superhero', name: 'Superhero', as: 'a superhero', tagline: 'Cape on, city below',
    look: 'an original superhero in a deep red and midnight blue armoured suit with a plain chest plate without any symbol, and a long flowing cape',
    scene: 'on a skyscraper rooftop above a glowing city at dusk', busy: ['Ironing the cape', 'Charging the powers', 'Scanning the city'] },
  { id: 'knight', name: 'Knight', as: 'a medieval knight', tagline: 'Steel armour, stone castle',
    look: 'a medieval knight in engraved polished steel plate armour with a dark green cloak and no helmet',
    scene: 'in front of a stone castle on a misty morning', busy: ['Hammering the armour', 'Lowering the drawbridge', 'Saddling the horse'] },
  { id: 'samurai', name: 'Samurai', as: 'a samurai', tagline: 'Lacquered armour, blossom',
    look: 'a samurai in traditional black and crimson lacquered armour with silk cords and no helmet',
    scene: 'in a temple garden with falling cherry blossom', busy: ['Lacing the armour', 'Sweeping the petals', 'Lighting the lanterns'] },
  { id: 'wizard', name: 'Wizard', as: 'a wizard', tagline: 'Starry robes, glowing spells',
    look: 'a wizard in deep indigo velvet robes embroidered with silver stars, holding a carved wooden staff with a softly glowing crystal',
    scene: 'in an ancient candle-lit library full of old books', busy: ['Mixing the potion', 'Reading the old books', 'Waking the crystal'] },
  { id: 'pirate', name: 'Pirate', as: 'a pirate captain', tagline: 'Captain of a stormy sea',
    look: 'a pirate captain in a weathered navy coat with brass buttons, a white shirt, a leather belt and a plain tricorn hat',
    scene: 'on the wooden deck of a sailing ship at golden sunset', busy: ['Raising the sails', 'Reading the map', 'Following the compass'] },
  { id: 'detective', name: 'Detective', as: 'a 1940s detective', tagline: 'Trench coat, rain and neon',
    look: 'a 1940s private detective in a beige trench coat, a dark tie and a felt fedora',
    scene: 'on a rainy city street at night with soft neon reflections', busy: ['Following the clues', 'Turning on the neon', 'Waiting for the rain'] },
];

export const findCharacter = (id: string) => characters.find((c) => c.id === id);
