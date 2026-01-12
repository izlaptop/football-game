import { PlayerCard, Rarity, PlayerVisuals } from '../types';

const FIRST_NAMES = [
  'Alex', 'Jordan', 'Sam', 'Casey', 'Riley', 'Taylor', 'Morgan', 'Quinn', 'Dakota', 'Reese',
  'Leo', 'Max', 'Kai', 'Jay', 'Ash', 'Finn', 'Zion', 'Nova', 'Luca', 'Jude', 'Axel',
  'Cristiano', 'Lionel', 'Kylian', 'Erling', 'Vinicius', 'Jude', 'Harry', 'Kevin', 'Mo',
  'Diego', 'Pele', 'Ronaldo', 'Zidane', 'Maldini', 'Cafu', 'Xavi', 'Andres', 'Thierry'
];

const LAST_NAMES = [
  'Striker', 'Goal', 'Speed', 'Wall', 'Kick', 'Santos', 'Silva', 'Rossi', 'Muller', 'Schmidt',
  'Dubois', 'Kowalski', 'Tanaka', 'Kim', 'Chen', 'Singh', 'Patel', 'Smith', 'Johnson', 'Williams',
  'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez',
  'Messi', 'Mbappe', 'Haaland', 'Neymar', 'Kane', 'De Bruyne', 'Salah', 'Van Dijk', 'Modric'
];

const SKIN_TONES = [
  '#f8d9ce', // Light
  '#f0c0a8', // Light-Medium
  '#e0ac69', // Medium
  '#cf9b66', // Medium-Tan
  '#8d5524', // Dark
  '#543219'  // Darker
];

const HAIR_COLORS = [
  '#000000', // Black
  '#3b2512', // Dark Brown
  '#6b4519', // Brown
  '#e6be8a', // Blonde
  '#992929', // Red
  '#d1d5db', // Grey/Silver (Rare)
  '#fca5a5', // Dyed Pink (Super Rare)
  '#93c5fd'  // Dyed Blue (Super Rare)
];

const generateName = () => {
  return `${FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)]}`;
};

const generateVisuals = (): PlayerVisuals => {
    return {
        skinColor: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
        hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
        hairStyle: Math.floor(Math.random() * 3) + 1 // 1, 2, or 3
    };
};

export const generateCard = (): PlayerCard => {
  const rand = Math.random();
  let rarity = Rarity.COMMON;
  
  if (rand > 0.98) rarity = Rarity.LEGENDARY;
  else if (rand > 0.85) rarity = Rarity.EPIC;
  else if (rand > 0.60) rarity = Rarity.RARE;

  const position = Math.random() > 0.5 ? 'FW' : 'DF';
  
  // Base stat ranges by rarity
  let baseMin = 50, baseMax = 65;
  if (rarity === Rarity.RARE) { baseMin = 65; baseMax = 75; }
  if (rarity === Rarity.EPIC) { baseMin = 75; baseMax = 88; }
  if (rarity === Rarity.LEGENDARY) { baseMin = 88; baseMax = 99; }

  const rollStat = () => Math.floor(baseMin + Math.random() * (baseMax - baseMin));

  const stats = {
    pace: rollStat(),
    shooting: rollStat(),
    defense: rollStat(),
  };

  // Bias stats based on position
  if (position === 'FW') {
      stats.shooting = Math.min(99, stats.shooting + 5);
      stats.pace = Math.min(99, stats.pace + 5);
  } else {
      stats.defense = Math.min(99, stats.defense + 5);
  }

  return {
    id: `card_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name: generateName(),
    rarity,
    position,
    stats,
    visuals: generateVisuals()
  };
};

export const createStarterCards = (): PlayerCard[] => {
  const c1 = generateCard(); c1.rarity = Rarity.COMMON; c1.position = 'FW'; c1.stats = { pace: 65, shooting: 65, defense: 40 }; c1.name = "Rookie FW"; c1.isStarter = true;
  const c2 = generateCard(); c2.rarity = Rarity.COMMON; c2.position = 'DF'; c2.stats = { pace: 60, shooting: 40, defense: 65 }; c2.name = "Rookie DF 1"; c2.isStarter = true;
  const c3 = generateCard(); c3.rarity = Rarity.COMMON; c3.position = 'DF'; c3.stats = { pace: 60, shooting: 40, defense: 65 }; c3.name = "Rookie DF 2"; c3.isStarter = true;
  return [c1, c2, c3];
};
