export const FIELD_WIDTH = 800;
export const FIELD_HEIGHT = 500;
export const GOAL_WIDTH = 120;
export const PLAYER_RADIUS = 12;
export const BALL_RADIUS = 6;
export const MATCH_DURATION = 90; // seconds

export const COLORS = {
  GRASS_LIGHT: '#4ade80', // green-400
  GRASS_DARK: '#22c55e', // green-500
  LINES: '#ffffff',
  BALL: '#ffffff',
  TEAM_HOME_DEFAULT: '#3b82f6', // blue-500
  TEAM_AWAY: '#ef4444', // red-500
};

export const PHYSICS = {
  FRICTION: 0.98, // Ball air resistance
  PLAYER_ACCEL: 0.8,
  PLAYER_MAX_SPEED: 4.5,
  PLAYER_DAMPING: 0.88, // Ground friction for players
  BOT_SPEED: 4.0,
  KICK_POWER: 12.0,
  BALL_CONTROL_DIST: 22,
  BALL_BOUNCINESS: 0.7, // Wall bounce energy retention
};