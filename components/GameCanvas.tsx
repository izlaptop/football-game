import React, { useRef, useEffect, useState, useCallback } from 'react';
import { FIELD_WIDTH, FIELD_HEIGHT, COLORS, PHYSICS, PLAYER_RADIUS, BALL_RADIUS, GOAL_WIDTH, MATCH_DURATION } from '../constants';
import { GameState, Player, Ball, Team, Vector2, ReplayFrame, PlayerCard, PlayerVisuals, GameSettings } from '../types';
import { soundManager } from '../services/audio';
import { updateStats } from '../services/storage';
import { generateMatchCommentary } from '../services/gemini';
import { RefreshCw, CheckCircle, Video, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface GameCanvasProps {
  onGameOver: (score: { home: number; away: number }, earnedCoins: number) => void;
  userTeamName: string;
  userTeamColor: string;
  playerName: string;
  setCommentary: (text: string) => void;
  difficulty: 'EASY' | 'NORMAL' | 'HARD';
  homeLineup: PlayerCard[];
  settings: GameSettings;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  type: 'circle' | 'spark' | 'confetti';
  angle?: number; 
}

interface TrailPoint {
    x: number;
    y: number;
    alpha: number;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onGameOver, userTeamName, userTeamColor, playerName, setCommentary, difficulty, homeLineup, settings }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(0);
  const [timeLeft, setTimeLeft] = useState(MATCH_DURATION);
  const [score, setScore] = useState({ home: 0, away: 0 });
  const [showPostMatchMenu, setShowPostMatchMenu] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [scale, setScale] = useState(1);
  const [isMobile, setIsMobile] = useState(false);

  // Visual Effects State
  const particles = useRef<Particle[]>([]);
  const ballTrail = useRef<TrailPoint[]>([]);
  const shake = useRef(0);
  const ballRotation = useRef(0);

  // Replay System
  const replayBuffer = useRef<ReplayFrame[]>([]);
  const replayIndex = useRef(0);

  // Game State
  const gameState = useRef<GameState>({
    players: [],
    ball: {
      id: 'ball',
      pos: { x: FIELD_WIDTH / 2, y: FIELD_HEIGHT / 2 },
      vel: { x: 0, y: 0 },
      radius: BALL_RADIUS,
      color: COLORS.BALL,
      friction: PHYSICS.FRICTION,
      ownerId: null,
    },
    score: { home: 0, away: 0 },
    timeRemaining: MATCH_DURATION,
    isPlaying: false,
    isGoal: false,
    lastScorer: null,
  });

  const keys = useRef<{ [key: string]: boolean }>({});

  useEffect(() => {
      const checkMobile = () => {
          setIsMobile(window.innerWidth < 768 || settings.showMobileControls);
          if (containerRef.current) {
              const maxWidth = window.innerWidth - 32;
              const maxHeight = window.innerHeight - 100;
              const scaleX = maxWidth / FIELD_WIDTH;
              const scaleY = maxHeight / FIELD_HEIGHT;
              setScale(Math.min(scaleX, scaleY, 1));
          }
      };
      window.addEventListener('resize', checkMobile);
      checkMobile();
      return () => window.removeEventListener('resize', checkMobile);
  }, [settings.showMobileControls]);

  // --- Visual Systems ---
  const spawnParticles = (x: number, y: number, color: string, count: number, speed: number, type: 'circle' | 'spark' | 'confetti' = 'circle') => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = Math.random() * speed + (speed * 0.5);
      particles.current.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 1.0,
        color,
        size: Math.random() * 3 + 2,
        type,
        angle: Math.random() * Math.PI
      });
    }
  };

  const updateParticles = () => {
    particles.current.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.life -= 0.02;
      if (p.type === 'confetti') { p.vy += 0.1; p.vx *= 0.95; p.angle = (p.angle || 0) + 0.1; }
      else if (p.type === 'spark') { p.life -= 0.04; }
      else { p.size *= 0.95; }
    });
    particles.current = particles.current.filter(p => p.life > 0);
  };

  const drawParticles = (ctx: CanvasRenderingContext2D) => {
    particles.current.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.life;
        if (p.type === 'confetti') {
             ctx.translate(p.x, p.y);
             ctx.rotate(p.angle || 0);
             ctx.fillStyle = p.color;
             ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
        } else {
             ctx.fillStyle = p.color;
             ctx.beginPath();
             ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
             ctx.fill();
        }
        ctx.restore();
    });
  };

  const updateTrail = (ballPos: Vector2, ballVel: Vector2) => {
      if (Math.sqrt(ballVel.x**2 + ballVel.y**2) > 1) {
          ballTrail.current.push({ x: ballPos.x, y: ballPos.y, alpha: 0.6 });
      }
      ballTrail.current.forEach(p => p.alpha -= 0.05);
      ballTrail.current = ballTrail.current.filter(p => p.alpha > 0);
  };

  const initGame = useCallback(() => {
    let botSpeed = 3.0;
    if (difficulty === 'EASY') botSpeed = 2.5;
    if (difficulty === 'NORMAL') botSpeed = 3.5;
    if (difficulty === 'HARD') botSpeed = 4.8;

    const mapSpeed = (pace: number) => 2.5 + (pace / 100) * 3.0; 
    const mapPower = (sho: number) => 8.0 + (sho / 100) * 8.0;   

    const players: Player[] = [];
    const botVisuals: PlayerVisuals = { skinColor: '#8d5524', hairColor: '#000000', hairStyle: 1 };

    const createPlayer = (id: string, name: string, x: number, y: number, team: Team, role: Player['role'], isBot: boolean, stats?: PlayerCard['stats'], visuals?: PlayerVisuals): Player => ({
      id, name, pos: { x, y }, vel: { x: 0, y: 0 }, radius: settings.stickmanMode ? PLAYER_RADIUS * 0.8 : PLAYER_RADIUS,
      color: team === Team.HOME ? userTeamColor : COLORS.TEAM_AWAY,
      team, hasBall: false, role, 
      speed: stats ? mapSpeed(stats.pace) : (isBot ? botSpeed : PHYSICS.PLAYER_MAX_SPEED),
      kickPower: stats ? mapPower(stats.shooting) : PHYSICS.KICK_POWER, 
      isBot, cooldown: 0, stats, 
      visuals: visuals || { skinColor: '#e0ac69', hairColor: '#3b2512', hairStyle: 2 },
      aiState: 'IDLE'
    });

    // Home Team
    const [striker, def1, def2] = homeLineup;
    players.push(createPlayer('p1', striker.name, 200, FIELD_HEIGHT / 2, Team.HOME, 'striker', false, striker.stats, striker.visuals));
    players.push(createPlayer('p2', def1.name, 150, FIELD_HEIGHT / 3, Team.HOME, 'defender', true, def1.stats, def1.visuals));
    players.push(createPlayer('p3', def2.name, 150, FIELD_HEIGHT * 2/3, Team.HOME, 'defender', true, def2.stats, def2.visuals));

    // Away Team
    const botStats = difficulty === 'EASY' ? { pace: 40, shooting: 40, defense: 40 } :
                     difficulty === 'NORMAL' ? { pace: 65, shooting: 65, defense: 65 } :
                     { pace: 85, shooting: 85, defense: 85 };

    players.push(createPlayer('a1', 'Bot Striker', FIELD_WIDTH - 200, FIELD_HEIGHT / 2, Team.AWAY, 'striker', true, botStats, botVisuals));
    players.push(createPlayer('a2', 'Bot Def 1', FIELD_WIDTH - 150, FIELD_HEIGHT / 3, Team.AWAY, 'defender', true, botStats, botVisuals));
    players.push(createPlayer('a3', 'Bot Def 2', FIELD_WIDTH - 150, FIELD_HEIGHT * 2/3, Team.AWAY, 'defender', true, botStats, botVisuals));

    gameState.current.players = players;
    gameState.current.score = { home: 0, away: 0 };
    gameState.current.timeRemaining = MATCH_DURATION;
    gameState.current.isPlaying = true;
    gameState.current.ball = {
      id: 'ball',
      pos: { x: FIELD_WIDTH / 2, y: FIELD_HEIGHT / 2 },
      vel: { x: 0, y: 0 },
      radius: BALL_RADIUS,
      color: COLORS.BALL,
      friction: PHYSICS.FRICTION,
      ownerId: null,
    };

    replayBuffer.current = [];
    replayIndex.current = 0;
    setIsReplaying(false);
    setShowPostMatchMenu(false);
    setCoinsEarned(0);
    setScore({home: 0, away: 0});
    setTimeLeft(MATCH_DURATION);
    soundManager.playWhistle();
    generateMatchCommentary('START', undefined, userTeamName).then(setCommentary);
  }, [userTeamColor, userTeamName, playerName, setCommentary, difficulty, homeLineup, settings.stickmanMode]);

  const dist = (p1: Vector2, p2: Vector2) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));

  // --- IMPROVED AI LOGIC ---
  const updateBot = (bot: Player, ball: Ball, allPlayers: Player[]) => {
      const OPPONENT_GOAL_X = bot.team === Team.HOME ? FIELD_WIDTH : 0;
      const OWN_GOAL_X = bot.team === Team.HOME ? 0 : FIELD_WIDTH;
      const OPPONENT_GOAL_POS = { x: OPPONENT_GOAL_X, y: FIELD_HEIGHT / 2 };

      // 1. Determine Team State (Attack/Defend) based on ball possession
      const teamWithBall = allPlayers.find(p => p.hasBall)?.team;
      const isAttacking = teamWithBall === bot.team || teamWithBall === undefined;

      // 2. Bot Logic with Ball
      if (bot.hasBall) {
          const distToGoal = Math.abs(bot.pos.x - OPPONENT_GOAL_X);
          
          // SHOOTING LOGIC
          // Shoot if close enough OR clear angle and somewhat close
          if (distToGoal < 300 && bot.cooldown <= 0) {
              const spread = (Math.random() - 0.5) * GOAL_WIDTH * 0.9;
              const targetY = (FIELD_HEIGHT / 2) + spread;
              const angle = Math.atan2(targetY - bot.pos.y, OPPONENT_GOAL_X - bot.pos.x);
              
              // Shoot faster if close
              const powerMult = distToGoal < 150 ? 1.2 : 0.9;
              const shootPower = bot.kickPower * powerMult;
              
              ball.vel.x = Math.cos(angle) * shootPower;
              ball.vel.y = Math.sin(angle) * shootPower;
              bot.hasBall = false; ball.ownerId = null; bot.cooldown = 40;
              soundManager.playKick(); shake.current = 5;
              spawnParticles(bot.pos.x, bot.pos.y, '#ffffff', 8, 3, 'spark');
              return;
          }

          // DRIBBLING LOGIC - Drive towards goal, avoid running into walls
          let targetX = OPPONENT_GOAL_X;
          let targetY = FIELD_HEIGHT / 2;

          // Simple "don't run into enemy" logic
          const nearestEnemy = allPlayers
              .filter(p => p.team !== bot.team)
              .sort((a,b) => dist(bot.pos, a.pos) - dist(bot.pos, b.pos))[0];

          if (nearestEnemy && dist(bot.pos, nearestEnemy.pos) < 60) {
               // Dodge away from enemy
               targetY = bot.pos.y + (bot.pos.y - nearestEnemy.pos.y) * 2;
          }

          const angle = Math.atan2(targetY - bot.pos.y, targetX - bot.pos.x);
          bot.vel.x += Math.cos(angle) * (bot.speed * 0.2);
          bot.vel.y += Math.sin(angle) * (bot.speed * 0.2);
          return;
      }

      // 3. Bot Logic OFF Ball
      let targetX = ball.pos.x;
      let targetY = ball.pos.y;

      if (isAttacking) {
          // SUPPORT / ATTACK FORMATION
          if (bot.role === 'striker') {
             // Stay forward, anticipate pass
             targetX = bot.team === Team.HOME ? Math.max(ball.pos.x + 100, FIELD_WIDTH/2) : Math.min(ball.pos.x - 100, FIELD_WIDTH/2);
             targetY = ball.pos.y; // Mirror ball Y
          } else {
             // Defenders support midfield but stay back a bit
             targetX = bot.team === Team.HOME ? ball.pos.x - 100 : ball.pos.x + 100;
             // Spread out vertically
             const offset = bot.id.includes('2') ? -80 : 80;
             targetY = ball.pos.y + offset;
          }
      } else {
          // DEFENSIVE FORMATION
          // Get between ball and goal
          const defenseLineX = bot.team === Team.HOME ? 150 : FIELD_WIDTH - 150;
          
          if (bot.role === 'striker') {
              // Striker presses the ball
              targetX = ball.pos.x;
              targetY = ball.pos.y;
          } else {
              // Defenders stay in formation box
              targetX = defenseLineX;
              const ballYRatio = (ball.pos.y / FIELD_HEIGHT);
              // Defenders mirror ball Y but clamped to goal area
              const defY = (FIELD_HEIGHT/2) + (ball.pos.y - FIELD_HEIGHT/2) * 0.5;
              const offset = bot.id.includes('2') ? -60 : 60;
              targetY = defY + offset;

              // If ball gets too close to goal, rush it
              const distToOwnGoal = Math.abs(ball.pos.x - OWN_GOAL_X);
              if (distToOwnGoal < 200) {
                  targetX = ball.pos.x;
                  targetY = ball.pos.y;
              }
          }
      }

      // Move towards calculated target
      const dx = targetX - bot.pos.x;
      const dy = targetY - bot.pos.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      
      if (d > 10) {
          bot.vel.x += ((dx / d) * bot.speed - bot.vel.x) * 0.15;
          bot.vel.y += ((dy / d) * bot.speed - bot.vel.y) * 0.15;
      }
  };

  const updatePhysics = () => {
    const state = gameState.current;
    if (!state.isPlaying || state.isGoal) return;

    replayBuffer.current.push({
        ballPos: { ...state.ball.pos },
        ballRotation: ballRotation.current,
        players: state.players.map(p => ({
            id: p.id, pos: { ...p.pos }, vel: { ...p.vel }, hasBall: p.hasBall, cooldown: p.cooldown
        })),
        score: { ...state.score }, time: state.timeRemaining
    });

    updateTrail(state.ball.pos, state.ball.vel);

    // Ball movement
    if (!state.ball.ownerId) {
      state.ball.pos.x += state.ball.vel.x; state.ball.pos.y += state.ball.vel.y;
      state.ball.vel.x *= state.ball.friction; state.ball.vel.y *= state.ball.friction;
      ballRotation.current += Math.sqrt(state.ball.vel.x**2 + state.ball.vel.y**2) * 0.1;
    } else {
      const owner = state.players.find(p => p.id === state.ball.ownerId);
      if (owner) {
          state.ball.pos.x = owner.pos.x + owner.vel.x * 2.5 + Math.cos(ballRotation.current)*4;
          state.ball.pos.y = owner.pos.y + owner.vel.y * 2.5 + Math.sin(ballRotation.current)*4;
          state.ball.vel.x = owner.vel.x; state.ball.vel.y = owner.vel.y;
          ballRotation.current += 0.2;
      }
    }

    // Ball Boundaries
    if (state.ball.pos.y < BALL_RADIUS) { state.ball.pos.y = BALL_RADIUS; state.ball.vel.y *= -PHYSICS.BALL_BOUNCINESS; }
    if (state.ball.pos.y > FIELD_HEIGHT - BALL_RADIUS) { state.ball.pos.y = FIELD_HEIGHT - BALL_RADIUS; state.ball.vel.y *= -PHYSICS.BALL_BOUNCINESS; }
    if (state.ball.pos.x < 0 || state.ball.pos.x > FIELD_WIDTH) {
        if (state.ball.pos.y > (FIELD_HEIGHT - GOAL_WIDTH) / 2 && state.ball.pos.y < (FIELD_HEIGHT + GOAL_WIDTH) / 2) {
             handleGoal(state.ball.pos.x < 0 ? Team.AWAY : Team.HOME); return;
        }
        if (state.ball.pos.x < BALL_RADIUS) { state.ball.pos.x = BALL_RADIUS; state.ball.vel.x *= -PHYSICS.BALL_BOUNCINESS; }
        if (state.ball.pos.x > FIELD_WIDTH - BALL_RADIUS) { state.ball.pos.x = FIELD_WIDTH - BALL_RADIUS; state.ball.vel.x *= -PHYSICS.BALL_BOUNCINESS; }
    }

    state.players.forEach(p => {
      if (p.cooldown > 0) p.cooldown--;
      if (!p.isBot) {
        const ax = (keys.current['arrowleft'] || keys.current['a'] ? -1 : 0) + (keys.current['arrowright'] || keys.current['d'] ? 1 : 0);
        const ay = (keys.current['arrowup'] || keys.current['w'] ? -1 : 0) + (keys.current['arrowdown'] || keys.current['s'] ? 1 : 0);
        const len = Math.sqrt(ax*ax + ay*ay);
        if (len > 0) {
            p.vel.x += (ax/len) * PHYSICS.PLAYER_ACCEL; p.vel.y += (ay/len) * PHYSICS.PLAYER_ACCEL;
            const currentSpeed = Math.sqrt(p.vel.x**2 + p.vel.y**2);
            if (currentSpeed > p.speed) {
                p.vel.x = (p.vel.x / currentSpeed) * p.speed;
                p.vel.y = (p.vel.y / currentSpeed) * p.speed;
            }
        }
        if ((keys.current[' '] || keys.current['x']) && p.hasBall && p.cooldown <= 0) {
            const goalX = p.team === Team.HOME ? FIELD_WIDTH : 0;
            const angle = Math.atan2(FIELD_HEIGHT / 2 - p.pos.y, goalX - p.pos.x);
            // Angle adjustment based on movement for user aiming
            // If moving, bias shot towards movement direction slightly
            let shotAngle = angle;
            if (Math.abs(p.vel.x) > 0.1 || Math.abs(p.vel.y) > 0.1) {
                shotAngle = Math.atan2(p.vel.y, p.vel.x);
            } else {
                // If stationary, shoot towards goal
                shotAngle = angle;
            }
            
            state.ball.vel.x = Math.cos(shotAngle) * p.kickPower * 1.5; 
            state.ball.vel.y = Math.sin(shotAngle) * p.kickPower * 1.5;
            p.hasBall = false; state.ball.ownerId = null; p.cooldown = 30;
            soundManager.playKick(); shake.current = 8;
            spawnParticles(p.pos.x, p.pos.y, '#ffffff', 10, 3, 'spark');
        }
      } else {
        updateBot(p, state.ball, state.players);
      }
      p.vel.x *= PHYSICS.PLAYER_DAMPING; p.vel.y *= PHYSICS.PLAYER_DAMPING;
      p.pos.x += p.vel.x; p.pos.y += p.vel.y;
      p.pos.x = Math.max(PLAYER_RADIUS, Math.min(FIELD_WIDTH - PLAYER_RADIUS, p.pos.x));
      p.pos.y = Math.max(PLAYER_RADIUS, Math.min(FIELD_HEIGHT - PLAYER_RADIUS, p.pos.y));

      const d = dist(p.pos, state.ball.pos);
      if (d < PHYSICS.BALL_CONTROL_DIST && !state.ball.ownerId && p.cooldown <= 0) {
        state.ball.ownerId = p.id; p.hasBall = true; state.lastScorer = p.id;
      }
      if (d < PLAYER_RADIUS + BALL_RADIUS && !p.hasBall && state.ball.ownerId !== p.id) {
         const nx = (state.ball.pos.x - p.pos.x) / d; const ny = (state.ball.pos.y - p.pos.y) / d;
         const overlap = (PLAYER_RADIUS + BALL_RADIUS) - d;
         state.ball.pos.x += nx * overlap; state.ball.pos.y += ny * overlap;
         const dot = state.ball.vel.x * nx + state.ball.vel.y * ny;
         state.ball.vel.x = (state.ball.vel.x - 2 * dot * nx) * 0.8; state.ball.vel.y = (state.ball.vel.y - 2 * dot * ny) * 0.8;
         state.ball.vel.x += p.vel.x * 0.5; state.ball.vel.y += p.vel.y * 0.5;
      }
    });

    for(let i=0; i<state.players.length; i++) {
        for(let j=i+1; j<state.players.length; j++) {
            const p1 = state.players[i]; const p2 = state.players[j];
            const d = dist(p1.pos, p2.pos); const minDist = PLAYER_RADIUS * 2;
            if (d < minDist) {
                const p1Def = p1.stats?.defense || 50;
                const p2Def = p2.stats?.defense || 50;
                const stealChance1 = 0.3 + (p1Def / 200); 
                const stealChance2 = 0.3 + (p2Def / 200);

                if (p1.hasBall && !p2.hasBall && p2.cooldown <= 0 && Math.random() < stealChance2) { 
                     p1.hasBall = false; state.ball.ownerId = p2.id; p2.hasBall = true; p1.cooldown = 45;
                     soundManager.playKick(); spawnParticles(p1.pos.x, p1.pos.y, '#ffff00', 5, 1, 'spark');
                } else if (p2.hasBall && !p1.hasBall && p1.cooldown <= 0 && Math.random() < stealChance1) {
                     p2.hasBall = false; state.ball.ownerId = p1.id; p1.hasBall = true; p2.cooldown = 45;
                     soundManager.playKick(); spawnParticles(p2.pos.x, p2.pos.y, '#ffff00', 5, 1, 'spark');
                }
                const angle = Math.atan2(p2.pos.y - p1.pos.y, p2.pos.x - p1.pos.x);
                const push = (minDist - d) / 2;
                const tx = Math.cos(angle) * push; const ty = Math.sin(angle) * push;
                p1.pos.x -= tx; p1.pos.y -= ty; p2.pos.x += tx; p2.pos.y += ty;
                p1.vel.x -= tx * 0.5; p1.vel.y -= ty * 0.5; p2.vel.x += tx * 0.5; p2.vel.y += ty * 0.5;
            }
        }
    }
  };

  const handleGoal = (scoringTeam: Team) => {
    const state = gameState.current;
    state.isGoal = true;
    soundManager.playGoal();
    shake.current = 25;
    const goalX = scoringTeam === Team.HOME ? FIELD_WIDTH : 0;
    spawnParticles(goalX, FIELD_HEIGHT/2, scoringTeam === Team.HOME ? userTeamColor : COLORS.TEAM_AWAY, 100, 10, 'confetti');
    const scorer = state.players.find(p => p.id === state.lastScorer) || state.players[0];
    if (scoringTeam === Team.HOME) {
        state.score.home += 1;
        generateMatchCommentary('GOAL', scorer.name, userTeamName, state.score).then(setCommentary);
    } else {
        state.score.away += 1;
        generateMatchCommentary('GOAL', 'Opponent', 'The Opponents', state.score).then(setCommentary);
    }
    setScore({...state.score});
    setTimeout(() => { resetPositions(); state.isGoal = false; soundManager.playWhistle(); }, 3000);
  };

  const resetPositions = () => {
    const state = gameState.current;
    state.ball.pos = { x: FIELD_WIDTH / 2, y: FIELD_HEIGHT / 2 }; state.ball.vel = { x: 0, y: 0 }; state.ball.ownerId = null;
    state.players.forEach(p => {
        p.hasBall = false; p.cooldown = 0; p.vel = {x:0, y:0};
        if (p.team === Team.HOME) {
            if (p.role === 'striker') p.pos = { x: FIELD_WIDTH * 0.45, y: FIELD_HEIGHT / 2 };
            else if (p.id.includes('2')) p.pos = { x: FIELD_WIDTH * 0.2, y: FIELD_HEIGHT * 0.3 };
            else p.pos = { x: FIELD_WIDTH * 0.2, y: FIELD_HEIGHT * 0.7 };
        } else {
            if (p.role === 'striker') p.pos = { x: FIELD_WIDTH * 0.55, y: FIELD_HEIGHT / 2 };
            else if (p.id.includes('2')) p.pos = { x: FIELD_WIDTH * 0.8, y: FIELD_HEIGHT * 0.3 };
            else p.pos = { x: FIELD_WIDTH * 0.8, y: FIELD_HEIGHT * 0.7 };
        }
    });
  };

  const drawStickman = (ctx: CanvasRenderingContext2D, p: Player, speed: number, walkCycle: number) => {
      // Stickman Body
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.pos.x, p.pos.y - 10);
      ctx.lineTo(p.pos.x, p.pos.y + 5);
      ctx.stroke();

      // Head
      ctx.fillStyle = p.visuals?.skinColor || '#f0c0a8';
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y - 14, 4, 0, Math.PI*2);
      ctx.fill();

      // Limbs (Animated)
      const limbO = Math.sin(walkCycle * 1.5) * Math.min(speed * 2, 8);
      ctx.beginPath();
      ctx.moveTo(p.pos.x, p.pos.y + 5); ctx.lineTo(p.pos.x - 3 + limbO, p.pos.y + 12);
      ctx.moveTo(p.pos.x, p.pos.y + 5); ctx.lineTo(p.pos.x + 3 - limbO, p.pos.y + 12);
      ctx.moveTo(p.pos.x, p.pos.y - 8); ctx.lineTo(p.pos.x - 5 - limbO, p.pos.y);
      ctx.moveTo(p.pos.x, p.pos.y - 8); ctx.lineTo(p.pos.x + 5 + limbO, p.pos.y);
      ctx.stroke();

      // Selection Ring
      if (!p.isBot) { 
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1; 
        ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, 8, 0, Math.PI*2); ctx.stroke();
      }
  };

  const drawScene = (ctx: CanvasRenderingContext2D, ball: any, ballRot: number, players: Player[]) => {
      if (shake.current > 0) { ctx.save(); const dx = (Math.random() - 0.5) * shake.current; const dy = (Math.random() - 0.5) * shake.current; ctx.translate(dx, dy); shake.current *= 0.9; if(shake.current < 0.5) shake.current = 0; }
      
      // Pitch
      ctx.fillStyle = COLORS.GRASS_LIGHT; ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
      ctx.fillStyle = COLORS.GRASS_DARK; for (let i = 50; i < FIELD_WIDTH; i += 100) ctx.fillRect(i, 0, 50, FIELD_HEIGHT);
      ctx.beginPath(); ctx.arc(FIELD_WIDTH/2, FIELD_HEIGHT/2, 70, 0, Math.PI*2); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
      ctx.strokeRect(50, 50, FIELD_WIDTH - 100, FIELD_HEIGHT - 100); 
      ctx.beginPath(); ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 60, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(FIELD_WIDTH / 2, 50); ctx.lineTo(FIELD_WIDTH / 2, FIELD_HEIGHT - 50); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      for(let i=0; i<10; i++) { ctx.fillRect(0, (FIELD_HEIGHT-GOAL_WIDTH)/2 + i*12, 40, 2); ctx.fillRect(FIELD_WIDTH-40, (FIELD_HEIGHT-GOAL_WIDTH)/2 + i*12, 40, 2); }
      ctx.strokeRect(0, (FIELD_HEIGHT - GOAL_WIDTH)/2, 50, GOAL_WIDTH); ctx.strokeRect(FIELD_WIDTH - 50, (FIELD_HEIGHT - GOAL_WIDTH)/2, 50, GOAL_WIDTH);
      
      if (ballTrail.current.length > 1) { ctx.beginPath(); ctx.moveTo(ballTrail.current[0].x, ballTrail.current[0].y); for(let i=1; i<ballTrail.current.length; i++) ctx.lineTo(ballTrail.current[i].x, ballTrail.current[i].y); ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'; ctx.stroke(); }
      drawParticles(ctx);

      // Players
      players.forEach(p => {
          const speed = Math.sqrt(p.vel.x**2 + p.vel.y**2); const angle = Math.atan2(p.vel.y, p.vel.x);
          const walkCycle = Date.now() / 100;

          if (settings.stickmanMode) {
              drawStickman(ctx, p, speed, walkCycle);
              return;
          }

          const visuals = p.visuals || { skinColor: '#e0ac69', hairColor: '#3b2512', hairStyle: 1 };

          // Aura for Legendary cards (Gold) or Ball Carrier
          if (p.hasBall || (p.stats && p.stats.pace > 85 && p.stats.shooting > 85)) { 
              ctx.save(); ctx.translate(p.pos.x, p.pos.y); 
              const pulse = 1 + Math.sin(Date.now() / 150) * 0.15; 
              ctx.scale(pulse, pulse); 
              const gradient = ctx.createRadialGradient(0, 0, p.radius, 0, 0, p.radius * 2.5); 
              const auraColor = (p.hasBall) ? '255, 255, 255' : '255, 215, 0';
              gradient.addColorStop(0, `rgba(${auraColor}, 0.6)`); gradient.addColorStop(1, `rgba(${auraColor}, 0)`); 
              ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(0, 0, p.radius * 2.5, 0, Math.PI * 2); ctx.fill(); 
              ctx.restore(); 
          }

          const stride = Math.min(speed * 3, 10);
          const footLX = Math.sin(walkCycle) * stride; const flx = Math.cos(angle) * footLX; const fly = Math.sin(angle) * footLX; const frx = -flx; const fry = -fly;
          
          // Feet
          ctx.fillStyle = '#1f2937'; // Cleats
          ctx.beginPath(); ctx.arc(p.pos.x + flx, p.pos.y + fly + 5, p.radius * 0.4, 0, Math.PI*2); ctx.fill(); 
          ctx.beginPath(); ctx.arc(p.pos.x + frx, p.pos.y + fry + 5, p.radius * 0.4, 0, Math.PI*2); ctx.fill();

          // Kicking Leg
          if (p.cooldown > 20 && !p.hasBall && p.cooldown < 40) { ctx.save(); ctx.translate(p.pos.x, p.pos.y); ctx.rotate(angle); ctx.fillStyle = visuals.skinColor; ctx.beginPath(); ctx.rect(0, -4, p.radius + 8, 8); ctx.fill(); ctx.restore(); }

          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.pos.x, p.pos.y + 8, p.radius, p.radius*0.5, 0, 0, Math.PI*2); ctx.fill();

          // Body (Jersey)
          const bob = Math.abs(Math.sin(walkCycle * 2)) * Math.min(speed, 2);
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y - bob, p.radius, 0, Math.PI * 2); ctx.fill();
          
          // Head (Skin)
          ctx.fillStyle = visuals.skinColor;
          ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y - bob - 8, p.radius * 0.7, 0, Math.PI*2); ctx.fill();

          // Hair
          ctx.fillStyle = visuals.hairColor;
          ctx.beginPath();
          if (visuals.hairStyle === 1) {
            ctx.arc(p.pos.x, p.pos.y - bob - 10, p.radius * 0.75, Math.PI, Math.PI * 2);
          } else if (visuals.hairStyle === 2) {
             ctx.arc(p.pos.x, p.pos.y - bob - 9, p.radius * 0.8, Math.PI * 0.8, Math.PI * 2.2);
          } else {
             ctx.arc(p.pos.x, p.pos.y - bob - 9, p.radius * 0.8, 0, Math.PI * 2);
             ctx.moveTo(p.pos.x + 8, p.pos.y - bob - 6); ctx.arc(p.pos.x + 8, p.pos.y - bob - 6, 4, 0, Math.PI*2);
          }
          ctx.fill();

          if (!p.isBot) { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(p.pos.x, p.pos.y - 30 - bob); ctx.lineTo(p.pos.x - 6, p.pos.y - 38 - bob); ctx.lineTo(p.pos.x + 6, p.pos.y - 38 - bob); ctx.fill(); } else { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.stroke(); }
          
          if (p.cooldown > 30) { const time = Date.now() / 150; ctx.fillStyle = '#facc15'; for(let i=0; i<3; i++) { const cx = p.pos.x + Math.cos(time + i * (Math.PI*2/3)) * 12; const cy = p.pos.y - 18 - bob + Math.sin(time + i * (Math.PI*2/3)) * 3; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI*2); ctx.fill(); } }
      });

      const bx = ball.pos.x; const by = ball.pos.y; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(bx + 4, by + 4, ball.radius, ball.radius*0.6, 0, 0, Math.PI*2); ctx.fill();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ballRot); ctx.fillStyle = ball.color; ctx.beginPath(); ctx.arc(0, 0, ball.radius, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-ball.radius, 0); ctx.lineTo(ball.radius, 0); ctx.moveTo(0, -ball.radius); ctx.lineTo(0, ball.radius); ctx.stroke(); ctx.restore();
      if (shake.current > 0) ctx.restore();
  };

  const loop = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext('2d'); if (!ctx) return;
    if (isReplaying) {
        if (replayIndex.current < replayBuffer.current.length) {
            const frame = replayBuffer.current[replayIndex.current];
            const livePlayers = gameState.current.players;
            const drawPlayers = frame.players.map(fp => {
                const lp = livePlayers.find(p => p.id === fp.id);
                if (lp) return { ...lp, ...fp };
                return { ...fp, color: '#fff', radius: PLAYER_RADIUS, isBot: true, visuals: { skinColor: '#e0ac69', hairColor: '#3b2512', hairStyle: 1 }, team: Team.AWAY, role: 'player', speed: 0, kickPower: 0, name: 'Unknown' } as Player
            });
            drawScene(ctx, { pos: frame.ballPos, radius: BALL_RADIUS, color: COLORS.BALL }, frame.ballRotation, drawPlayers);
            ctx.fillStyle = 'rgba(255, 0, 0, 0.5)'; ctx.font = 'bold 20px "Courier New"'; ctx.fillText("REPLAY  ▶", 30, 40);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; for(let i=0; i<FIELD_HEIGHT; i+=4) ctx.fillRect(0, i, FIELD_WIDTH, 2);
            replayIndex.current += 1;
        } else { replayIndex.current = 0; setIsReplaying(false); setShowPostMatchMenu(true); }
    } else {
        if (gameState.current.timeRemaining > 0 && gameState.current.isPlaying) { updatePhysics(); updateParticles(); }
        drawScene(ctx, { pos: gameState.current.ball.pos, radius: BALL_RADIUS, color: COLORS.BALL }, ballRotation.current, gameState.current.players);
        if (gameState.current.isPlaying && !gameState.current.isGoal) { ctx.fillStyle = 'red'; ctx.beginPath(); ctx.arc(30, 30, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = 'bold 12px sans-serif'; ctx.fillText("REC", 42, 34); }
        if (gameState.current.isGoal) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT); ctx.fillStyle = '#fff'; ctx.font = 'black 80px "Arial Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'black'; ctx.shadowBlur = 20; ctx.fillText("GOAL!", FIELD_WIDTH / 2, FIELD_HEIGHT / 2); ctx.shadowBlur = 0; }
    }
    requestRef.current = requestAnimationFrame(loop);
  }, [isReplaying]);

  useEffect(() => {
    window.addEventListener('keydown', (e) => { keys.current[e.key.toLowerCase()] = true; if(e.key === ' ') keys.current[' '] = true; });
    window.addEventListener('keyup', (e) => { keys.current[e.key.toLowerCase()] = false; if(e.key === ' ') keys.current[' '] = false; });
    initGame();
    requestRef.current = requestAnimationFrame(loop);
    const timer = setInterval(() => {
        if (gameState.current.isPlaying && !gameState.current.isGoal && !isReplaying) {
            gameState.current.timeRemaining -= 1; setTimeLeft(gameState.current.timeRemaining);
            if (gameState.current.timeRemaining <= 0) {
                gameState.current.isPlaying = false;
                soundManager.playWhistle();
                generateMatchCommentary('END', undefined, userTeamName, gameState.current.score).then(setCommentary);
                const isWin = gameState.current.score.home > gameState.current.score.away;
                const isClean = gameState.current.score.away === 0;
                const earned = updateStats(gameState.current.score.home, isWin, isClean);
                setCoinsEarned(earned);
                setShowPostMatchMenu(true);
            }
        }
    }, 1000);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); clearInterval(timer); window.removeEventListener('keydown', () => {}); window.removeEventListener('keyup', () => {}); };
  }, [initGame, loop, userTeamName, setCommentary, isReplaying]);

  const startReplay = () => { setShowPostMatchMenu(false); setIsReplaying(true); replayIndex.current = 0; };
  const finishGame = () => { onGameOver(gameState.current.score, coinsEarned); };

  // Mobile Handlers
  const handleTouchStart = (key: string) => (e: React.TouchEvent | React.MouseEvent) => { e.preventDefault(); keys.current[key] = true; };
  const handleTouchEnd = (key: string) => (e: React.TouchEvent | React.MouseEvent) => { e.preventDefault(); keys.current[key] = false; };

  return (
    <div className="relative group select-none flex justify-center items-center overflow-hidden" ref={containerRef}>
      <div style={{transform: `scale(${scale})`, transformOrigin: 'top center', transition: 'transform 0.2s'}}>
          <div className="absolute top-4 left-0 w-full flex justify-between px-8 text-white font-bold text-2xl z-10 pointer-events-none drop-shadow-md">
            <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full border border-white" style={{backgroundColor: userTeamColor}}></div>
                <span>{score.home}</span>
            </div>
            <div className="bg-slate-800/80 px-4 py-1 rounded-full text-xl font-mono border border-white/20 flex gap-4">
                {isReplaying ? <span>REPLAY</span> : (
                <><span>{difficulty}</span><span>|</span><span>{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}</span></>
                )}
            </div>
            <div className="flex items-center gap-2">
                <span>{score.away}</span>
                <div className="w-4 h-4 rounded-full bg-red-500 border border-white"></div>
            </div>
          </div>
          <canvas ref={canvasRef} width={FIELD_WIDTH} height={FIELD_HEIGHT} className="rounded-xl shadow-2xl border-[6px] border-slate-700 bg-[#2d6a4f] cursor-none touch-none" />
          
          {/* Mobile Controls Overlay - Show if Mobile OR Settings enabled */}
          {isMobile && (
              <div className="absolute inset-0 pointer-events-none flex justify-between items-end pb-8 px-8">
                  <div className="pointer-events-auto grid grid-cols-3 gap-1 w-36 h-36">
                      <div></div>
                      <div className="dpad-btn" onTouchStart={handleTouchStart('arrowup')} onTouchEnd={handleTouchEnd('arrowup')}><ArrowUp className="text-white opacity-80" /></div>
                      <div></div>
                      <div className="dpad-btn" onTouchStart={handleTouchStart('arrowleft')} onTouchEnd={handleTouchEnd('arrowleft')}><ArrowLeft className="text-white opacity-80" /></div>
                      <div className="bg-white/10 rounded-full"></div>
                      <div className="dpad-btn" onTouchStart={handleTouchStart('arrowright')} onTouchEnd={handleTouchEnd('arrowright')}><ArrowRight className="text-white opacity-80" /></div>
                      <div></div>
                      <div className="dpad-btn" onTouchStart={handleTouchStart('arrowdown')} onTouchEnd={handleTouchEnd('arrowdown')}><ArrowDown className="text-white opacity-80" /></div>
                      <div></div>
                  </div>
                  
                  <div className="pointer-events-auto">
                      <button 
                        className="kick-btn w-24 h-24 flex items-center justify-center font-black text-white text-xl tracking-wider"
                        onTouchStart={handleTouchStart(' ')} onTouchEnd={handleTouchEnd(' ')}
                      >
                        KICK
                      </button>
                  </div>
              </div>
          )}

          {showPostMatchMenu && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-4 z-20 rounded-xl backdrop-blur-sm animate-fade-in pointer-events-auto">
                  <h2 className="text-4xl font-bold text-white mb-2">MATCH FINISHED</h2>
                  <div className="text-yellow-400 font-bold text-xl mb-4">+{coinsEarned} Coins</div>
                  <div className="flex gap-4">
                      <button onClick={startReplay} className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold shadow-lg transition-transform hover:scale-105">
                          <Video size={20} /> Replay
                      </button>
                      <button onClick={finishGame} className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-bold shadow-lg transition-transform hover:scale-105">
                          <CheckCircle size={20} /> Continue
                      </button>
                  </div>
              </div>
          )}
      </div>
    </div>
  );
};

export default GameCanvas;