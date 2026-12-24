// The level catalogue. To add a level, add an entry to a world: everything else
// (map, unlocking, clock, keyboard size) is worked out from the melody.
//
// Melodies are written as text, see parsePiece() in engine.js. "|" ends a phrase,
// and in Normal mode a wrong note sends the player back to the start of it.

// `bar` is the number of beats in a bar, counted in quarter notes, and `pickup` the beats before the first bar line.
// They draw the bar lines on the sheet music. Leave them out for free music.
//
// `picture` is optional, `focus` says which part to keep when it is cropped, and `credit` names a work of art.
// The credited pictures are public domain, from The Metropolitan Museum of Art's Open Access collection.

import { parsePiece } from "./engine.js";

const catalogue = [
  {
    id: "first-notes",
    title: "First notes",
    blurb: "Five fingers, one hand, tunes you already know.",
    color: "#00cea3",
    starsToOpen: 0,
    levels: [
      {
        id: "brother-john",
        title: "Brother John",
        composer: "French nursery rhyme",
        bpm: 120,
        bar: 4,
        picture: "./images/brotherjohn.jpg",
        story: "A friar has overslept and has to be woken up to ring the bell for matins, the midnight prayers. It is usually sung as a round.",
        success: "Well done! Brother John is awake.",
        piece: "C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2",
      },
      {
        id: "mary-had-a-little-lamb",
        title: "Mary Had a Little Lamb",
        composer: "American nursery rhyme",
        bpm: 120,
        bar: 4,
        picture: "./images/mary.jpg",
        credit: "Shepherd and Shepherdess, American embroidery",
        story: "In 1877 Thomas Edison recited this rhyme to test his new phonograph. You only need four keys for it.",
        success: "The lamb is following you to the next level.",
        piece: `E4 D4 C4 D4 E4 E4 E4:2 | D4 D4 D4:2 E4 G4 G4:2 |
                E4 D4 C4 D4 E4 E4 E4 E4 | D4 D4 E4 D4 C4:4`,
      },
      {
        id: "ode-to-joy",
        title: "Ode to Joy",
        composer: "Ludwig van Beethoven",
        bpm: 126,
        bar: 4,
        picture: "./images/ode.jpg",
        credit: "Wheat Field with Cypresses, Vincent van Gogh",
        story: "The theme from the last movement of the Ninth Symphony, first played in 1824, when Beethoven was almost completely deaf. It moves by step, so your fingers hardly travel.",
        success: "Joy! The whole choir is behind you.",
        piece: `E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 |
                E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2`,
      },
      {
        id: "au-clair-de-la-lune",
        title: "Au clair de la lune",
        composer: "French folk song",
        bpm: 112,
        bar: 4,
        picture: "./images/moon.jpg",
        credit: "Two Men Contemplating the Moon, Caspar David Friedrich",
        focus: "50% 45%",
        story: "A few seconds of this song, captured in Paris in 1860, are among the oldest recordings of a human voice. The middle part takes you below middle C for the first time.",
        success: "Pierrot has lent you his pen.",
        piece: `C4 C4 C4 D4 E4:2 D4:2 | C4 E4 D4 D4 C4:4 |
                D4 D4 D4 D4 A3:2 A3:2 | D4 C4 B3 A3 G3:4 |
                C4 C4 C4 D4 E4:2 D4:2 | C4 E4 D4 D4 C4:4`,
      },
      {
        id: "twinkle-twinkle",
        title: "Twinkle, Twinkle",
        composer: "French melody, 18th century",
        bpm: 112,
        bar: 4,
        picture: "./images/stars.jpg",
        credit: "Landscape with Stars, Henri-Edmond Cross",
        story: "The tune is an old French song, Ah! vous dirai-je, maman. Mozart wrote twelve variations on it. The jump at the start is your first big leap.",
        success: "World one complete. You are a star.",
        piece: `C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2 |
                G4 G4 F4 F4 E4 E4 D4:2 | G4 G4 F4 F4 E4 E4 D4:2 |
                C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2`,
      },
    ],
  },
  {
    id: "around-the-world",
    title: "Around the world",
    blurb: "Folk tunes with rhythm, and your first black keys.",
    color: "#ffc83d",
    starsToOpen: 5,
    levels: [
      {
        id: "london-bridge",
        title: "London Bridge",
        composer: "English nursery rhyme",
        bpm: 126,
        bar: 4,
        picture: "./images/bridge.jpg",
        credit: "Capriccio with St. Paul's and Old London Bridge, Antonio Joli",
        focus: "50% 80%",
        story: "The bridge falls down and is built up again, and so does the melody. Listen for the long and short notes at the start.",
        success: "The bridge is still standing.",
        piece: `G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4 E4 F4:2 | E4 F4 G4:2 |
                G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4:2 G4:2 | E4 C4:3`,
      },
      {
        id: "jingle-bells",
        title: "Jingle Bells",
        composer: "James Lord Pierpont",
        bpm: 168,
        bar: 4,
        picture: "./images/sleigh.jpg",
        credit: "Winter Morning in the Country, Currier & Ives",
        focus: "60% 70%",
        story: "Published in 1857 as The One Horse Open Sleigh. Mind the repeated notes: it is easy to lose count.",
        success: "Dashing! On to the next stop.",
        piece: `E4 E4 E4:2 E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 E4:4 |
                F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 D4:2 G4:2 |
                E4 E4 E4:2 E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 E4:4 |
                F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 C4:4`,
      },
      {
        id: "when-the-saints",
        title: "When the Saints Go Marching In",
        composer: "American spiritual",
        bpm: 160,
        bar: 4,
        picture: "./images/saints.jpg",
        credit: "Paradise, Giovanni di Paolo",
        focus: "50% 40%",
        story: "A gospel hymn that became the signature tune of New Orleans jazz bands. Every line starts just after the beat.",
        success: "You are in that number.",
        piece: `r C4 E4 F4 G4:4 | r C4 E4 F4 G4:4 | r C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 |
                r E4 E4 D4 C4:3 C4 E4:2 G4 G4 G4 F4:3 | r:2 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4`,
      },
      {
        id: "greensleeves",
        title: "Greensleeves",
        composer: "English ballad, 16th century",
        bpm: 144,
        bar: 3,
        pickup: 1,
        picture: "./images/lady.jpg",
        credit: "Portrait of a Woman, British painter",
        focus: "50% 12%",
        story: "Legend says Henry VIII wrote it for Anne Boleyn. The style is too young for that, but the legend is hard to kill. Here come the black keys, F sharp and G sharp.",
        success: "The court applauds.",
        piece: `A4 C5:2 D5 E5:1.5 F#5:.5 E5 | D5:2 B4 G4:1.5 A4:.5 B4 |
                C5:2 A4 A4:1.5 G#4:.5 A4 | B4:2 G#4 E4:2 |
                A4 C5:2 D5 E5:1.5 F#5:.5 E5 | D5:2 B4 G4:1.5 A4:.5 B4 |
                C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 | A4:5`,
      },
      {
        id: "korobeiniki",
        title: "Korobeiniki",
        composer: "Russian folk song",
        bpm: 144,
        bar: 4,
        picture: "./images/pedlar.jpg",
        credit: "Buttermilk Pedlar, William P. Chappel",
        focus: "50% 75%",
        story: "A song about a travelling pedlar, from the 1860s. You probably know it from falling blocks on a Game Boy.",
        success: "Four lines cleared!",
        piece: `E5 B4:.5 C5:.5 D5 C5:.5 B4:.5 | A4 A4:.5 C5:.5 E5 D5:.5 C5:.5 |
                B4:1.5 C5:.5 D5 E5 | C5 A4 A4:2 |
                r:.5 D5 F5:.5 A5 G5:.5 F5:.5 | E5:1.5 C5:.5 E5 D5:.5 C5:.5 |
                B4 B4:.5 C5:.5 D5 E5 | C5 A4 A4:2`,
      },
    ],
  },
  {
    id: "concert-hall",
    title: "Concert hall",
    blurb: "The great themes. Leaps, speed and drama.",
    color: "#ff4f7b",
    starsToOpen: 10,
    levels: [
      {
        id: "eine-kleine-nachtmusik",
        title: "Eine kleine Nachtmusik",
        composer: "Wolfgang Amadeus Mozart",
        bpm: 132,
        bar: 4,
        picture: "./images/serenade.jpg",
        credit: "Mezzetin, Antoine Watteau",
        focus: "50% 48%",
        story: "A little night music, finished in Vienna in August 1787. The opening is a fanfare built from the notes of a single chord, then its answer.",
        success: "Bravo, maestro.",
        piece: `G4 r:.5 D4:.5 G4 r:.5 D4:.5 | G4:.5 D4:.5 G4:.5 B4:.5 D5:2 |
                C5 r:.5 A4:.5 C5 r:.5 A4:.5 | C5:.5 A4:.5 F#4:.5 A4:.5 D4:2`,
      },
      {
        id: "fifth-symphony",
        title: "Fifth Symphony",
        composer: "Ludwig van Beethoven",
        bpm: 160,
        bar: 2,
        picture: "./images/storm.jpg",
        credit: "Northeaster, Winslow Homer",
        story: "Short, short, short, long. The most famous four notes in music, from 1808. The whole movement grows out of them.",
        success: "Fate has opened the door.",
        piece: `r:.5 G4:.5 G4:.5 G4:.5 D#4:2 | r:.5 F4:.5 F4:.5 F4:.5 D4:4 |
                r:.5 G4:.5 G4:.5 G4:.5 D#4:.5 G#4:.5 G#4:.5 G#4:.5 | G4:.5 D#5:.5 D#5:.5 D#5:.5 C5:2 |
                r:.5 G4:.5 G4:.5 G4:.5 D4:.5 G#4:.5 G#4:.5 G#4:.5 | G4:.5 F5:.5 F5:.5 F5:.5 D5:2 |
                r:.5 G5:.5 G5:.5 F5:.5 D#5:2`,
      },
      {
        id: "mountain-king",
        title: "In the Hall of the Mountain King",
        composer: "Edvard Grieg",
        bpm: 126,
        bar: 4,
        picture: "./images/mountain.jpg",
        credit: "Mountain Scene, Albert Bierstadt",
        story: "Peer Gynt sneaks into the troll king's castle. Written in 1875. Start on tiptoe, then bring the tempo up until the trolls notice you.",
        success: "You got out before the mountain fell.",
        piece: `A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4 | D#4:.5 B3:.5 D#4 D4:.5 A#3:.5 D4 |
                A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4:.5 A4:.5 | G4:.5 E4:.5 C4:.5 E4:.5 G4:2`,
      },
      {
        id: "can-can",
        title: "Can-can",
        composer: "Jacques Offenbach",
        bpm: 144,
        bar: 2,
        picture: "./images/cancan.jpg",
        credit: "Moulin Rouge: La Goulue, Henri de Toulouse-Lautrec",
        focus: "50% 52%",
        story: "The Infernal Galop from Orpheus in the Underworld, Paris, 1858. The second half runs down a whole scale.",
        success: "What a kick!",
        piece: `C4:2 D4:.5 F4:.5 E4:.5 D4:.5 | G4 G4 G4:.5 A4:.5 E4:.5 F4:.5 |
                D4 D4 D4:.5 F4:.5 E4:.5 D4:.5 | C4:.5 C5:.5 B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 | C4:2`,
      },
      {
        id: "fur-elise",
        title: "Für Elise",
        composer: "Ludwig van Beethoven",
        bpm: 72,
        bar: 1.5,
        pickup: 0.5,
        picture: "./images/piano.jpg",
        credit: "Two Young Girls at the Piano, Auguste Renoir",
        focus: "50% 28%",
        story: "Published forty years after Beethoven's death, and nobody knows for sure who Elise was. The opening rocks between two neighbouring keys, one white and one black.",
        success: "Elise would be proud.",
        piece: `E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.75 |
                C4:.25 E4:.25 A4:.25 B4:.75 | E4:.25 G#4:.25 B4:.25 C5:.75 | E4:.25
                E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.75 |
                C4:.25 E4:.25 A4:.25 B4:.75 | E4:.25 C5:.25 B4:.25 A4:1`,
      },
    ],
  },
  {
    id: "bach-to-bach",
    title: "Bach to Bach",
    blurb: "Back to the master. Long lines that never stop.",
    color: "#58a6ff",
    starsToOpen: 15,
    levels: [
      {
        id: "minuet-in-g",
        title: "Minuet in G",
        composer: "Christian Petzold",
        bpm: 120,
        bar: 3,
        picture: "./images/dance.jpg",
        credit: "A Dance in the Country, Giovanni Domenico Tiepolo",
        focus: "50% 65%",
        story: "Bach's family copied it into Anna Magdalena's notebook in 1725, so for two centuries everyone thought Bach had written it. It is by Christian Petzold.",
        success: "Anna Magdalena turns the page for you.",
        piece: `D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 |
                C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 | F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3 |
                D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 |
                C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 | A4 B4:.5 A4:.5 G4:.5 F#4:.5 G4:3`,
      },
      {
        id: "toccata-in-d-minor",
        title: "Toccata in D minor",
        composer: "Johann Sebastian Bach",
        bpm: 80,
        picture: "./images/church.jpg",
        credit: "Interior of the Oude Kerk, Delft, Emanuel de Witte",
        focus: "50% 30%",
        story: "One gesture on a huge church organ, repeated lower and lower. Every haunted castle in the cinema owes it something.",
        success: "The organ pipes are still shaking.",
        piece: `A4:.25 G4:.25 A4:2 r:.5 | G4:.25 F4:.25 E4:.25 D4:.25 C#4:1 D4:2 r:.5 |
                A3:.25 G3:.25 A3:2 r:.5 | E3:.5 F3:.5 C#3:.5 D3:2`,
      },
      {
        id: "jesu-joy",
        title: "Jesu, Joy of Man's Desiring",
        composer: "Johann Sebastian Bach",
        bpm: 84,
        bar: 4.5,
        picture: "./images/angels.jpg",
        credit: "Virgin and Child with Four Angels, Gerard David",
        focus: "50% 45%",
        story: "From a cantata Bach first performed in Leipzig in 1723. The notes come in threes and flow without a break.",
        success: "Pure joy.",
        piece: `r:.5 G4:.5 A4:.5 B4:.5 D5:.5 C5:.5 | C5:.5 E5:.5 D5:.5 D5:.5 G5:.5 F#5:.5 |
                G5:.5 D5:.5 B4:.5 G4:.5 A4:.5 B4:.5 | C5:.5 D5:.5 E5:.5 D5:.5 C5:.5 B4:.5 |
                A4:.5 B4:.5 G4:.5 F#4:.5 G4:.5 A4:.5 | D4:.5 F#4:.5 A4:.5 C5:.5 B4:.5 A4:.5 |
                B4:.5 G4:.5 A4:.5 B4:.5 D5:.5 C5:.5 | C5:.5 E5:.5 D5:.5 D5:.5 G5:.5 F#5:.5 |
                G5:.5 D5:.5 B4:.5 G4:.5 A4:.5 B4:.5 | E4:.5 D5:.5 C5:.5 B4:.5 A4:.5 G4:.5 |
                D4:.5 G4:.5 F#4:.5 G4:1.5`,
      },
      {
        id: "prelude-in-c",
        title: "Prelude in C major",
        composer: "Johann Sebastian Bach",
        bpm: 72,
        bar: 4,
        picture: "./images/bach.jpg",
        story: "The first prelude of the Well-Tempered Clavier, from 1722. Each bar is one chord, rolled out twice. Learn the shape once and your hand will remember it.",
        success: "You are a master of baroque music.",
        piece: ["C4 E4 G4 C5 E5 G4 C5 E5", "C4 D4 A4 D5 F5 A4 D5 F5", "B3 D4 G4 D5 F5 G4 D5 F5", "C4 E4 G4 C5 E5 G4 C5 E5"]
          .flatMap((half) => [half, half])
          .join(" | ")
          .replace(/\d(?= |$)/g, "$&:.25"),
      },
    ],
  },
  {
    id: "legends",
    title: "Legends",
    blurb: "Off the stave and onto the stage.",
    color: "#b28cff",
    starsToOpen: 19,
    levels: [
      {
        id: "zelda",
        title: "The Legend of Zelda",
        composer: "Koji Kondo",
        bpm: 120,
        picture: "./images/zelda.jpg",
        story: "The main theme from the original 1986 game. It climbs a whole octave in one breath.",
        success: "Princess saved! On to the next level.",
        piece: `A4 E4:1.5 A4 A4:.25 B4:.25 C#5:.25 D5:.25 E5:2.5 |
                E5:2 E5:.33 F5:.33 G5:.34 A5:1.5 |
                A5:.5 A5:.33 G5:.33 F5:.34 G5:.75 F5:.25 E5:2`,
      },
      {
        id: "here-comes-the-sun",
        title: "Here Comes the Sun",
        composer: "George Harrison",
        bpm: 129,
        picture: "./images/beatles.jpg",
        story: "From Abbey Road, 1969. Harrison wrote it in Eric Clapton's garden on a spring day, instead of going to a business meeting.",
        success: "You made the sun shine today.",
        piece: `C#5:.5 A4:.5 B4:.5 C#5 A4:1.5 | C#5:.5 B4 A4 F#4:1.5 |
                A4 B4 A4 F#4:.5 | G#4:.5 F#4:.5 G#4:.5 A4 B4:2.5 |
                C#5:.5 A4:.5 B4:.5 C#5 A4:1.5 | C#5:.5 B4 A4 F#4:1.5 | C#5:.5 B4 A4 G#4:2.5`,
      },
      {
        id: "bohemian-rhapsody",
        title: "Bohemian Rhapsody",
        composer: "Freddie Mercury",
        bpm: 92,
        bar: 4,
        picture: "./images/queen.jpg",
        story: "The piano part from 1975. Freddie Mercury crosses his hands to play it. Here one hand does all the work, so watch the jumps down to F and G.",
        success: "You rock. See you at Wembley.",
        piece: ["D4 F3 A#3 D4 G4 F3 F4 F3", "D4 F3 A#3 D4 G4 F3 F4 F3", "D4 G3 A#3 D4 A4 G3 G4 G3", "D4 G3 A#3 D4 A4 G3 G4 G3",
          "D#4 C4 D#4 G4 D5 C4 C5 C4", "D#4 C4 D#4 G4 D5 C4 C5 C4", "A#4 C4 D#4 G4 A4 D#4 F4 C5", "D4 F3 A#3 D4 G4 F3 F4 F3"]
          .join(" | ")
          .replace(/\d(?= |$)/g, "$&:.5"),
      },
    ],
  },
];

let number = 0;

export const worlds = catalogue.map((world) => ({
  ...world,
  levels: world.levels.map((level) => ({
    ...level,
    ...parsePiece(level.piece),
    number: ++number,
    world: world.id,
    color: world.color,
  })),
}));

export const levels = worlds.flatMap((world) => world.levels);
