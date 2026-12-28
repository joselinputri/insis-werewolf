/**
 * AI Narrator — Dynamic story generator for Werewolf game events
 * Generates dramatic, gothic narrative text for each game event
 */

const narratorLines = {
  NIGHT_START: [
    "The moon bleeds crimson over the village... Something ancient stirs in the darkwood.",
    "Candles flicker and die. The night has come for its tithe of flesh and soul.",
    "Silence falls like a funeral shroud. The wolves are awake — and they are hungry.",
    "The clock tower strikes midnight. In the shadows, predators choose their prey.",
    "Dark clouds swallow the stars. Tonight, someone shall not see the dawn.",
    "The village holds its breath. The howling wind carries whispers of death.",
  ],
  DAY_START: [
    "Dawn breaks — cold and merciless. Count the living. One soul is missing from the roll.",
    "The rooster crows over fresh graves. Gather, villagers — truth must be found before nightfall.",
    "Morning light reveals what darkness hath wrought. Blood stains the cobblestones.",
    "The sun rises on a village of suspects. Trust no one. Fear everyone.",
    "With daylight comes dread revelation. Another innocent has paid the butcher's price.",
    "The fog lifts. A body lies in the square. Justice demands blood in return.",
  ],
  DEATH_VILLAGER: [
    "{{name}} — the {{role}} — was found with the marks of the beast upon their throat. The wolves feed well tonight.",
    "At dawn, the village mourned {{name}}, a {{role}}, torn from this world by shadows with teeth.",
    "{{name}} fought bravely as a {{role}}, but courage alone cannot stop fangs in the dark.",
    "The crows circle where {{name}} once stood. Another {{role}} lost to the howling midnight.",
  ],
  DEATH_LYNCH: [
    "The mob's justice was swift. {{name}}, a {{role}}, was dragged to the gallows and silenced forever.",
    "By unanimous condemnation, {{name}} the {{role}} met the village's fury. Was justice served... or did the wolves smile?",
    "With righteous rage or tragic error, the villagers hung {{name}} — who was only a {{role}}. Doubt festers.",
    "{{name}}'s last words were drowned by the crowd. The {{role}} is dead. The wolves watch and wait.",
  ],
  GAME_OVER_WOLVES: [
    "The wolves have won. The village falls into eternal darkness. Their howls echo forever in these cursed hills.",
    "Night claims its final victory. The werewolves feast upon the ashes of hope. All is lost.",
    "The last candle of humanity sputters and dies. The beasts rule this village now — and forever.",
  ],
  GAME_OVER_VILLAGERS: [
    "The final wolf is slain! Light returns to the village. The nightmare is over — the survivors weep tears of relief.",
    "Justice triumphs over darkness! The werewolves are purged, their curse broken by the will of the righteous!",
    "Dawn rises eternal over the liberated village. Evil has been vanquished. The survivors rebuild... and remember.",
  ],
  LOBBY: [
    "Travelers gather at the village inn, unaware that among them lurks a creature of the night...",
    "The village of Ravenhollow prepares for another dark gathering. Not all who smile are innocent.",
    "Fate has drawn these souls together. Some are hunters. Some are prey. None know which is which... yet.",
  ],
  ROLE_WEREWOLF: [
    "You are the wolf in sheep's clothing. Hunt well. Leave no witnesses.",
    "The bloodlust awakens within you. You are WEREWOLF. Devour the innocent, one by one.",
  ],
  ROLE_VILLAGER: [
    "You are a simple villager with a torch and a prayer. Trust your instincts — your life depends on it.",
    "You are a VILLAGER. Find the wolves before they find you. The village is counting on you.",
  ],
  ROLE_DOCTOR: [
    "Your healing hands hold the power of life. Choose wisely who you protect each night.",
    "You are the DOCTOR. One life saved each night — but choose wrong, and the wolves feast anyway.",
  ],
  ROLE_SEER: [
    "The spirits whisper truths to you. Each night, you may peer into one soul and see their true nature.",
    "You are the SEER. The veil between truth and lies is thin for you alone. Use this gift wisely.",
  ],
};

/**
 * Get narrator text for a specific event
 */
function getNarration(eventType, playerName = '', playerRole = '', dayCount = 1, winner = '') {
  let lines = narratorLines[eventType];
  
  if (!lines || lines.length === 0) {
    return {
      text: 'The fates remain silent for now...',
      tone: 'dark',
    };
  }

  let text = lines[Math.floor(Math.random() * lines.length)];
  
  // Replace template variables
  text = text.replace('{{name}}', playerName || 'The fallen');
  text = text.replace('{{role}}', playerRole || 'soul');
  text = text.replace('{{day}}', dayCount);
  text = text.replace('{{winner}}', winner);

  const toneMap = {
    NIGHT_START: 'dread',
    DAY_START: 'dramatic',
    DEATH_VILLAGER: 'dark',
    DEATH_LYNCH: 'dark',
    GAME_OVER_WOLVES: 'dark',
    GAME_OVER_VILLAGERS: 'hopeful',
    LOBBY: 'mysterious',
    ROLE_WEREWOLF: 'dread',
    ROLE_VILLAGER: 'dramatic',
    ROLE_DOCTOR: 'hopeful',
    ROLE_SEER: 'mysterious',
  };

  return {
    text,
    tone: toneMap[eventType] || 'dark',
  };
}

/**
 * Get role-specific intro narration
 */
function getRoleNarration(role) {
  const key = 'ROLE_' + role.toUpperCase();
  return getNarration(key);
}

module.exports = { getNarration, getRoleNarration, narratorLines };
