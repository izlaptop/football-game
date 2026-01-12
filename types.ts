export interface Vector2 {
  x: number;
  y: number;
}

export enum Team {
  HOME = 'HOME',
  AWAY = 'AWAY',
}

export interface Entity {
  id: string;
  pos: Vector2;
  vel: Vector2;
  radius: number;
  color: string;
}

export interface PlayerVisuals {
  skinColor: string;
  hairColor: string;
  hairStyle: number; // 1: Short, 2: Messy, 3: Long/Ponytail
}

export interface Player extends Entity {
  team: Team;
  hasBall: boolean;
  role: 'striker' | 'defender' | 'player';
  speed: number;
  kickPower: number;
  isBot: boolean;
  name: string;
  cooldown: number;
  stats?: CardStats;
  visuals?: PlayerVisuals;
  // AI State
  aiState?: 'IDLE' | 'ATTACK' | 'DEFEND' | 'SUPPORT';
}

export interface Ball extends Entity {
  friction: number;
  ownerId: string | null;
}

export interface GameState {
  players: Player[];
  ball: Ball;
  score: {
    home: number;
    away: number;
  };
  timeRemaining: number;
  isPlaying: boolean;
  isGoal: boolean;
  lastScorer: string | null;
}

export enum Rarity {
  COMMON = 'COMMON',
  RARE = 'RARE',
  EPIC = 'EPIC',
  LEGENDARY = 'LEGENDARY'
}

export interface CardStats {
  pace: number;    // 1-99: Movement Speed
  shooting: number; // 1-99: Kick Power
  defense: number; // 1-99: Tackle radius/success
}

export interface PlayerCard {
  id: string;
  name: string;
  rarity: Rarity;
  position: 'FW' | 'DF';
  stats: CardStats;
  visuals: PlayerVisuals; 
  isStarter?: boolean;
}

export interface UserProfile {
  username: string;
  teamName: string;
  matchesPlayed: number;
  wins: number;
  goalsScored: number;
  teamColor: string;
  
  // Economy & Collection
  coins: number;
  collection: PlayerCard[];
  lineup: {
    strikerId: string;
    defender1Id: string;
    defender2Id: string;
  };
}

export interface CommentaryMessage {
  id: string;
  text: string;
  type: 'info' | 'excitement' | 'analysis';
}

export interface ReplayFrame {
  ballPos: Vector2;
  ballRotation: number;
  players: {
    id: string;
    pos: Vector2;
    vel: Vector2;
    hasBall: boolean;
    cooldown: number;
    aiState?: 'IDLE' | 'ATTACK' | 'DEFEND' | 'SUPPORT';
  }[];
  score: { home: number; away: number };
  time: number;
}

export interface GameSettings {
  stickmanMode: boolean;
  showMobileControls: boolean;
  soundEnabled: boolean;
}