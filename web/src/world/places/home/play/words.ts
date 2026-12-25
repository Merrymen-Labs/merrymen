/** What is said where somebody plays with their agent. The agent speaks for itself, as "I". Nothing here is about money but the one line that says so. */
export const PLAY = {
  label: "Play",
  play: "Go on, play with me.",
  with: "Things to play",
  // What can be played, each with a word of its own, for whoever does not want to use the picture.
  poke: "Poke", stroke: "Stroke", tickle: "Tickle", lift: "Lift", throw: "Throw", circle: "Spin", clap: "Dance", walk: "Walk", race: "Race", acorn: "Acorn",
  // What comes back.
  pokeOn: "Hey!", pokeCaught: "Got you.", strokeOn: "Mmm. A bit to the left.", tickleOn: "No, no, stop, stop it!", liftOn: "Put me down!", throwOn: "Waaah!",
  pokeOver: "I saw that one coming.", strokeOver: "Why did you stop?", tickleOver: "Phew. My ribs.", liftOver: "At your service, all the same.", throwOver: "I meant to land like that.",
  circleOn: "Round and round. Stop, stop.", circleOver: "Is the ground still there?", clapOn: "I know this one.", clapOver: "Thank you, thank you.", walkOn: "What's over there?", walkOver: "Nothing. I like my own spot better.",
  raceOn: "Watch this.", raceOver: "Once round the hill. Nobody caught me.", acornOn: "Look what the oak gave me.", acornOver: "Oops. Did that hit you?",
  liftBigOn: "My turn. Up you go.", liftBigOver: "Nobody lifts me.",
  // For whoever asked their machine for less movement: nobody flies about, so nobody cries out.
  liftStillOn: "Hey, that's my hood.", liftStillOver: "Thank you.", throwStillOn: "I'd rather stay on my feet.", throwStillOver: "Somebody else can fly today.",
  circleStillOn: "I feel dizzy just thinking of it.", circleStillOver: "Better now.", clapStillOn: "I'll only nod along.", clapStillOver: "That was a good one.", walkStillOn: "I can see it from here.", walkStillOver: "Very nice over there.",
  raceStillOn: "Not today. I'm standing well here.", raceStillOver: "The hill can wait.", acornStillOn: "An acorn? The oak can keep it.", acornStillOver: "It's a good one, though.",
  tired: "Enough of that one for a minute.",
  no: "Not that one again yet. Pick another.",
  soon: "I'll be right with you.",
  unseen: "You can't see me here, but I can feel it.",
  // While something serious is on the page.
  later: "Not now. Something else comes first.", show: "Show me",
} as const;
