import React, { useState, useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import Button from './components/Button';
import Input from './components/Input';
import PlayerCard from './components/PlayerCard';
import { getCurrentUser, createProfile, loginUser, logoutUser, getProfiles, saveProfile } from './services/storage';
import { UserProfile, PlayerCard as CardType, Rarity, GameSettings } from './types';
import { generateCard } from './services/cardSystem';
import { Trophy, User, Play, LogOut, MessageSquare, Users, List, ShoppingBag, Coins, Shirt, ArrowRight, Zap, Settings, X, Smartphone, UserRound, Music } from 'lucide-react';

enum View {
  MENU = 'MENU',
  GAME = 'GAME',
  SQUAD = 'SQUAD',
  STORE = 'STORE',
  GAMEOVER = 'GAMEOVER',
  LEADERBOARD = 'LEADERBOARD',
}

const App: React.FC = () => {
  const [view, setView] = useState<View>(View.MENU);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [lastScore, setLastScore] = useState<{ home: number; away: number } | null>(null);
  const [commentary, setCommentary] = useState<string>("Welcome to Gemini League!");
  const [difficulty, setDifficulty] = useState<'EASY' | 'NORMAL' | 'HARD'>('NORMAL');
  const [earnedCoins, setEarnedCoins] = useState(0);

  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [gameSettings, setGameSettings] = useState<GameSettings>({
      stickmanMode: false,
      showMobileControls: false,
      soundEnabled: true
  });

  // Pack Opening State
  const [packState, setPackState] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [revealedCard, setRevealedCard] = useState<CardType | null>(null);

  // Auth Form State
  const [isLoginMode, setIsLoginMode] = useState(false);
  const [formName, setFormName] = useState('');
  const [formTeam, setFormTeam] = useState('');
  const [formColor, setFormColor] = useState('#3b82f6');
  const [loginError, setLoginError] = useState('');

  const [existingUsers, setExistingUsers] = useState<string[]>([]);

  useEffect(() => {
    const profile = getCurrentUser();
    if (profile) setUser(profile);
    setExistingUsers(Object.keys(getProfiles()));
  }, []);

  const refreshUser = () => {
    const u = getCurrentUser();
    if (u) setUser(u);
  };

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (isLoginMode) {
        const profile = loginUser(formName);
        if (profile) setUser(profile);
        else setLoginError('Manager not found. Please check spelling or create a new club.');
    } else {
        if (!formName || !formTeam) return;
        if (existingUsers.includes(formName)) {
            setLoginError('Manager name already taken.');
            return;
        }
        const newUser = createProfile(formName, formTeam, formColor);
        setUser(newUser);
    }
  };

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    setView(View.MENU);
    setFormName('');
    setFormTeam('');
    setExistingUsers(Object.keys(getProfiles()));
  };

  const startGame = () => {
    setCommentary("The players are warming up...");
    setView(View.GAME);
  };

  const handleGameOver = (score: { home: number; away: number }, coins: number) => {
    setLastScore(score);
    setEarnedCoins(coins);
    setView(View.GAMEOVER);
    refreshUser();
  };

  // STORE LOGIC
  const buyPack = () => {
      if (!user || user.coins < 100) return;
      
      user.coins -= 100;
      const newCard = generateCard();
      user.collection.push(newCard);
      saveProfile(user);
      setUser({...user}); 
      
      // Animation Sequence
      setRevealedCard(newCard);
      setPackState('shaking');
      
      setTimeout(() => {
          setPackState('revealed');
      }, 1000); 
  };

  const closePack = () => {
      setPackState('idle');
      setRevealedCard(null);
  };

  // SQUAD LOGIC
  const setLineup = (position: 'striker' | 'defender1' | 'defender2', cardId: string) => {
      if (!user) return;
      user.lineup[position] = cardId;
      saveProfile(user);
      setUser({...user});
  };

  const autoEquipBest = () => {
      if (!user) return;
      
      const sorted = [...user.collection].sort((a,b) => {
          const scoreA = a.stats.pace + a.stats.shooting + a.stats.defense;
          const scoreB = b.stats.pace + b.stats.shooting + b.stats.defense;
          return scoreB - scoreA;
      });
      
      // Find best striker (prefer Shooting > 60)
      let bestStriker = sorted.find(c => c.position === 'FW') || sorted[0];
      
      // Remove striker from pool for defenders
      let remaining = sorted.filter(c => c.id !== bestStriker.id);
      
      // Find best defenders
      let bestDef1 = remaining.find(c => c.position === 'DF') || remaining[0];
      remaining = remaining.filter(c => c.id !== bestDef1.id);
      let bestDef2 = remaining.find(c => c.position === 'DF') || remaining[0];

      if (bestStriker && bestDef1 && bestDef2) {
          user.lineup.strikerId = bestStriker.id;
          user.lineup.defender1Id = bestDef1.id;
          user.lineup.defender2Id = bestDef2.id;
          saveProfile(user);
          setUser({...user});
      }
  };

  const getLineupCards = () => {
      if (!user) return [];
      const s = user.collection.find(c => c.id === user.lineup.strikerId) || user.collection[0];
      const d1 = user.collection.find(c => c.id === user.lineup.defender1Id) || user.collection[1];
      const d2 = user.collection.find(c => c.id === user.lineup.defender2Id) || user.collection[2];
      return [s, d1, d2];
  };

  // RENDERERS
  const renderStore = () => (
      <div className="w-full max-w-4xl animate-fade-in flex flex-col items-center">
          <h2 className="text-3xl font-bold mb-6 flex items-center gap-2 text-yellow-400">
              <ShoppingBag /> Transfer Market
          </h2>
          
          <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-xl flex flex-col items-center text-center">
              <div className="text-6xl mb-4 animate-bounce">📦</div>
              <h3 className="text-2xl font-bold text-white">Standard Pack</h3>
              <p className="text-slate-400 mb-6">Contains 1 player. Chance for Legendary!</p>
              <div className="text-sm mb-4 space-y-1 text-slate-500">
                  <p>Rare: 15% | Epic: 5% | Legendary: 2%</p>
              </div>
              <Button 
                onClick={buyPack} 
                disabled={!user || user.coins < 100}
                className="w-full py-3 text-lg flex items-center justify-center gap-2"
              >
                  <Coins className="w-5 h-5 text-yellow-400" />
                  {user && user.coins >= 100 ? 'Buy for 100' : 'Insufficient Coins'}
              </Button>
          </div>
          
          {/* Pack Opening Overlay */}
          {packState !== 'idle' && (
              <div className="fixed inset-0 bg-black/95 z-50 flex flex-col items-center justify-center cursor-pointer" onClick={packState === 'revealed' ? closePack : undefined}>
                  
                  {packState === 'shaking' && (
                      <div className="text-9xl animate-shake drop-shadow-[0_0_50px_rgba(255,255,255,0.5)]">📦</div>
                  )}

                  {packState === 'revealed' && revealedCard && (
                      <div className="animate-pop-in flex flex-col items-center gap-8 relative">
                          {/* Rays background */}
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent w-[500px] h-[500px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2 rounded-full animate-spin-slow pointer-events-none"></div>
                          
                          <div className="text-center z-10">
                              <h2 className="text-4xl font-bold text-white mb-2 drop-shadow-lg">NEW SIGNING!</h2>
                              <div className={`text-2xl font-black mb-6 ${revealedCard.rarity === 'LEGENDARY' ? 'text-yellow-400 animate-pulse' : 'text-slate-300'}`}>
                                  {revealedCard.rarity}
                              </div>
                              <PlayerCard card={revealedCard} size="xl" showStats={true} />
                              <div className="mt-8 text-slate-400 animate-pulse text-sm">Tap anywhere to continue</div>
                          </div>
                      </div>
                  )}
              </div>
          )}

          <div className="mt-8">
              <Button variant="secondary" onClick={() => setView(View.MENU)}>Back to Menu</Button>
          </div>
      </div>
  );

  const renderSquad = () => {
      if (!user) return null;
      const striker = user.collection.find(c => c.id === user.lineup.strikerId);
      const def1 = user.collection.find(c => c.id === user.lineup.defender1Id);
      const def2 = user.collection.find(c => c.id === user.lineup.defender2Id);

      const availableCards = user.collection.sort((a,b) => (b.stats.pace + b.stats.shooting) - (a.stats.pace + a.stats.shooting));

      return (
          <div className="w-full max-w-6xl animate-fade-in flex flex-col md:flex-row gap-8 items-start h-[calc(100vh-140px)]">
              {/* Pitch / Lineup */}
              <div className="flex-1 bg-slate-800 p-6 rounded-2xl border border-slate-700 h-full flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                      <h2 className="text-2xl font-bold flex items-center gap-2"><Shirt /> Starting XI</h2>
                      <Button onClick={autoEquipBest} className="text-xs py-1 px-3 bg-yellow-600 hover:bg-yellow-500 border-yellow-800 flex items-center gap-2">
                          <Zap size={14} /> Auto Best
                      </Button>
                  </div>
                  
                  <div className="flex-1 bg-green-800/30 rounded-xl border-2 border-slate-600 relative flex flex-col items-center justify-center gap-8 p-4">
                      {/* Striker */}
                      <div className="flex flex-col items-center gap-2">
                          <span className="text-xs font-bold text-slate-300 bg-black/50 px-2 rounded">STRIKER</span>
                          {striker ? <PlayerCard card={striker} /> : <div className="w-32 h-48 bg-black/20 rounded-xl border-2 border-dashed border-white/20"></div>}
                      </div>
                      
                      {/* Defenders */}
                      <div className="flex gap-16">
                          <div className="flex flex-col items-center gap-2">
                            <span className="text-xs font-bold text-slate-300 bg-black/50 px-2 rounded">DEFENDER 1</span>
                            {def1 ? <PlayerCard card={def1} /> : <div className="w-32 h-48 bg-black/20 rounded-xl border-2 border-dashed border-white/20"></div>}
                          </div>
                          <div className="flex flex-col items-center gap-2">
                            <span className="text-xs font-bold text-slate-300 bg-black/50 px-2 rounded">DEFENDER 2</span>
                            {def2 ? <PlayerCard card={def2} /> : <div className="w-32 h-48 bg-black/20 rounded-xl border-2 border-dashed border-white/20"></div>}
                          </div>
                      </div>
                  </div>
              </div>

              {/* Collection Side Panel */}
              <div className="w-96 bg-slate-900 border-l border-slate-800 flex flex-col h-full overflow-hidden">
                  <div className="p-4 bg-slate-800 border-b border-slate-700">
                      <h3 className="font-bold">My Collection ({user.collection.length})</h3>
                      <p className="text-xs text-slate-400">Click a card to swap into position</p>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                      {availableCards.map(card => {
                          const isUsed = [user.lineup.strikerId, user.lineup.defender1Id, user.lineup.defender2Id].includes(card.id);
                          return (
                            <div key={card.id} className="flex items-center gap-3 bg-slate-800 p-2 rounded-lg border border-slate-700 hover:bg-slate-700 transition-colors">
                                <div className="scale-75 origin-left">
                                    <PlayerCard card={card} size="sm" showStats={false} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-bold text-sm truncate">{card.name}</div>
                                    <div className="text-xs text-slate-400">{card.rarity} • {card.position}</div>
                                    <div className="text-xs font-mono mt-1 text-slate-500">
                                        PAC {card.stats.pace} / SHO {card.stats.shooting} / DEF {card.stats.defense}
                                    </div>
                                </div>
                                <div className="flex flex-col gap-1">
                                    {isUsed ? (
                                        <span className="text-xs bg-green-900 text-green-300 px-2 py-1 rounded">In Team</span>
                                    ) : (
                                        <>
                                            <button onClick={() => setLineup('striker', card.id)} className="text-[10px] bg-blue-600 px-2 py-1 rounded hover:bg-blue-500">ST</button>
                                            <button onClick={() => setLineup('defender1', card.id)} className="text-[10px] bg-slate-600 px-2 py-1 rounded hover:bg-slate-500">DF1</button>
                                            <button onClick={() => setLineup('defender2', card.id)} className="text-[10px] bg-slate-600 px-2 py-1 rounded hover:bg-slate-500">DF2</button>
                                        </>
                                    )}
                                </div>
                            </div>
                          );
                      })}
                  </div>
                  <div className="p-4 border-t border-slate-800">
                      <Button variant="secondary" className="w-full" onClick={() => setView(View.MENU)}>Done</Button>
                  </div>
              </div>
          </div>
      );
  };

  const renderLeaderboard = () => {
      const allProfiles = Object.values(getProfiles());
      allProfiles.sort((a, b) => b.wins - a.wins || b.goalsScored - a.goalsScored);
      return (
          <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-xl w-full max-w-2xl animate-fade-in">
              <h2 className="text-3xl font-bold mb-6 flex items-center gap-3 text-yellow-400">
                  <Trophy /> League Standings
              </h2>
              <div className="overflow-hidden rounded-lg border border-slate-600">
                  <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-700 text-slate-300">
                          <tr>
                              <th className="p-4">Rank</th>
                              <th className="p-4">Club</th>
                              <th className="p-4 text-center">Wins</th>
                              <th className="p-4 text-center">Collection</th>
                          </tr>
                      </thead>
                      <tbody>
                          {allProfiles.map((p, idx) => (
                              <tr key={p.username} className={`border-t border-slate-600 ${p.username === user?.username ? 'bg-blue-900/30' : ''}`}>
                                  <td className="p-4 font-mono text-slate-400">#{idx + 1}</td>
                                  <td className="p-4 font-bold flex items-center gap-2">
                                      <div className="w-3 h-3 rounded-full" style={{backgroundColor: p.teamColor}}></div>
                                      {p.teamName} <span className="text-xs font-normal text-slate-400">({p.username})</span>
                                  </td>
                                  <td className="p-4 text-center font-bold text-green-400">{p.wins}</td>
                                  <td className="p-4 text-center text-xs">{p.collection?.length || 3} Cards</td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>
              <div className="mt-8 text-center"><Button variant="secondary" onClick={() => setView(View.MENU)}>Back</Button></div>
          </div>
      );
  };

  const renderSettingsModal = () => (
      <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 p-8 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl animate-pop-in">
              <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Settings /> Game Settings</h2>
                  <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white"><X /></button>
              </div>
              
              <div className="space-y-4">
                  <div className="flex justify-between items-center p-4 bg-slate-900 rounded-lg">
                      <div className="flex items-center gap-3">
                          <UserRound className="text-blue-400" />
                          <div>
                              <div className="font-bold">Stickman Mode</div>
                              <div className="text-xs text-slate-400">Render players as tiny stickmen</div>
                          </div>
                      </div>
                      <button 
                        onClick={() => setGameSettings(s => ({...s, stickmanMode: !s.stickmanMode}))}
                        className={`w-12 h-6 rounded-full transition-colors relative ${gameSettings.stickmanMode ? 'bg-green-500' : 'bg-slate-600'}`}
                      >
                          <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${gameSettings.stickmanMode ? 'translate-x-6' : ''}`}></div>
                      </button>
                  </div>

                  <div className="flex justify-between items-center p-4 bg-slate-900 rounded-lg">
                      <div className="flex items-center gap-3">
                          <Smartphone className="text-green-400" />
                          <div>
                              <div className="font-bold">Mobile Controls</div>
                              <div className="text-xs text-slate-400">Always show touch controls</div>
                          </div>
                      </div>
                      <button 
                        onClick={() => setGameSettings(s => ({...s, showMobileControls: !s.showMobileControls}))}
                        className={`w-12 h-6 rounded-full transition-colors relative ${gameSettings.showMobileControls ? 'bg-green-500' : 'bg-slate-600'}`}
                      >
                          <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${gameSettings.showMobileControls ? 'translate-x-6' : ''}`}></div>
                      </button>
                  </div>

                  <div className="flex justify-between items-center p-4 bg-slate-900 rounded-lg">
                      <div className="flex items-center gap-3">
                          <Music className="text-purple-400" />
                          <div>
                              <div className="font-bold">Sound Effects</div>
                              <div className="text-xs text-slate-400">Enable in-game audio</div>
                          </div>
                      </div>
                      <button 
                        onClick={() => setGameSettings(s => ({...s, soundEnabled: !s.soundEnabled}))}
                        className={`w-12 h-6 rounded-full transition-colors relative ${gameSettings.soundEnabled ? 'bg-green-500' : 'bg-slate-600'}`}
                      >
                          <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${gameSettings.soundEnabled ? 'translate-x-6' : ''}`}></div>
                      </button>
                  </div>
              </div>

              <div className="mt-8">
                  <Button className="w-full" onClick={() => setShowSettings(false)}>Save & Close</Button>
              </div>
          </div>
      </div>
  );

  // Login View
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white p-4">
        <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-700">
          <div className="flex justify-center mb-6"><Trophy className="w-16 h-16 text-yellow-400" /></div>
          <h1 className="text-3xl font-bold text-center mb-2">Gemini League</h1>
          <p className="text-slate-400 text-center mb-8">{isLoginMode ? 'Welcome back, Manager.' : 'Create your Ultimate Team.'}</p>
          <form onSubmit={handleAuth} className="space-y-4">
            {isLoginMode ? (
                <div className="flex flex-col gap-1 w-full">
                    <label className="text-sm font-semibold text-slate-300 ml-1">Select Manager</label>
                    <select className="bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white" value={formName} onChange={e => setFormName(e.target.value)}>
                        <option value="" disabled>Select a profile...</option>
                        {existingUsers.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                </div>
            ) : (
                <>
                    <Input label="Manager Name" placeholder="e.g. Sir Alex" value={formName} onChange={e => setFormName(e.target.value)} maxLength={12} />
                    <Input label="Team Name" placeholder="e.g. React Rovers" value={formTeam} onChange={e => setFormTeam(e.target.value)} maxLength={15} />
                    <div>
                        <label className="text-sm font-semibold text-slate-300 ml-1">Team Color</label>
                        <div className="flex gap-2 mt-2">
                            {['#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f59e0b'].map(c => (
                                <div key={c} onClick={() => setFormColor(c)} className={`w-8 h-8 rounded-full cursor-pointer border-2 ${formColor === c ? 'border-white scale-110' : 'border-transparent opacity-70'}`} style={{backgroundColor: c}} />
                            ))}
                        </div>
                    </div>
                </>
            )}
            {loginError && <p className="text-red-400 text-sm text-center">{loginError}</p>}
            <Button type="submit" className="w-full mt-4">{isLoginMode ? 'Load Club' : 'Create Club'}</Button>
          </form>
          <div className="mt-6 pt-6 border-t border-slate-700 text-center">
             <button onClick={() => { setIsLoginMode(!isLoginMode); setLoginError(''); }} className="text-blue-400 text-sm hover:underline">{isLoginMode ? "Create Club" : "Login"}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center p-4">
      {/* Header */}
      <header className="w-full max-w-6xl flex justify-between items-center mb-6 p-4 bg-slate-800/50 rounded-xl backdrop-blur-sm border border-slate-700 sticky top-4 z-40 shadow-lg">
        <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl border-2 border-white shadow-lg" style={{backgroundColor: user.teamColor}}>
                {user.teamName[0]}
             </div>
             <div>
                 <h2 className="font-bold text-xl leading-none">{user.teamName}</h2>
                 <p className="text-xs text-slate-400 mt-1">EST. 2024</p>
             </div>
        </div>
        
        {view === View.GAME ? (
             <div className="flex-1 mx-8 bg-black/40 p-2 rounded-lg flex items-center gap-3 border border-slate-600/50 hidden md:flex">
                <MessageSquare className="w-5 h-5 text-blue-400 shrink-0" />
                <p className="text-sm text-blue-100 italic animate-pulse">{commentary}</p>
             </div>
        ) : (
            <div className="flex-1"></div>
        )}

        <div className="flex items-center gap-6">
            <div className="bg-black/30 px-4 py-2 rounded-lg flex items-center gap-2 border border-slate-700">
                <Coins className="text-yellow-400 fill-yellow-400" size={18} />
                <span className="font-mono font-bold text-lg">{user.coins}</span>
            </div>
            
            <button onClick={() => setShowSettings(true)} className="p-2 hover:bg-slate-700 rounded-full transition-colors">
                <Settings className="text-slate-300" />
            </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full flex flex-col items-center justify-center flex-1">
        
        {view === View.MENU && (
            <div className="text-center animate-fade-in w-full max-w-4xl">
                <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-green-400 mb-2 drop-shadow-2xl italic tracking-tighter">
                    ULTIMATE TEAM
                </h1>
                <p className="text-slate-400 mb-12 text-lg">Build your dream squad. Conquer the league.</p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                    <div 
                        onClick={() => setView(View.SQUAD)}
                        className="bg-slate-800 p-6 rounded-2xl border border-slate-700 hover:border-blue-400 hover:bg-slate-750 transition-all cursor-pointer group shadow-xl"
                    >
                        <div className="w-16 h-16 bg-blue-900/50 rounded-full flex items-center justify-center mb-4 mx-auto group-hover:scale-110 transition-transform">
                            <Users className="w-8 h-8 text-blue-400" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">My Squad</h3>
                        <p className="text-slate-400 text-sm">Manage your lineup and tactics.</p>
                    </div>

                    <div 
                        onClick={startGame}
                        className="bg-gradient-to-br from-green-900 to-slate-900 p-6 rounded-2xl border border-green-700 hover:border-green-400 transition-all cursor-pointer group shadow-xl transform scale-105"
                    >
                        <div className="w-16 h-16 bg-green-900/50 rounded-full flex items-center justify-center mb-4 mx-auto group-hover:scale-110 transition-transform">
                            <Play className="w-8 h-8 text-green-400 fill-current" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">Kick Off</h3>
                        <p className="text-green-100 text-sm">Play a match to earn coins.</p>
                         <div className="flex justify-center mt-4 gap-1">
                            {['EASY', 'NORMAL', 'HARD'].map((d) => (
                                <button
                                    key={d}
                                    onClick={(e) => { e.stopPropagation(); setDifficulty(d as any); }}
                                    className={`px-3 py-1 rounded text-[10px] font-bold border ${difficulty === d ? 'bg-green-500 border-green-400 text-black' : 'bg-black/40 border-slate-600 text-slate-400'}`}
                                >
                                    {d}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div 
                        onClick={() => setView(View.STORE)}
                        className="bg-slate-800 p-6 rounded-2xl border border-slate-700 hover:border-yellow-400 hover:bg-slate-750 transition-all cursor-pointer group shadow-xl"
                    >
                        <div className="w-16 h-16 bg-yellow-900/30 rounded-full flex items-center justify-center mb-4 mx-auto group-hover:scale-110 transition-transform">
                            <ShoppingBag className="w-8 h-8 text-yellow-400" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">Store</h3>
                        <p className="text-slate-400 text-sm">Open packs to find Legendary players.</p>
                    </div>
                </div>

                <div className="flex justify-center gap-4">
                     <Button variant="secondary" onClick={() => setView(View.LEADERBOARD)} className="flex items-center gap-2">
                        <List size={18} /> Leaderboards
                    </Button>
                     <Button variant="secondary" onClick={handleLogout} className="flex items-center gap-2">
                        <LogOut size={18} /> Logout
                    </Button>
                </div>
            </div>
        )}

        {view === View.SQUAD && renderSquad()}
        {view === View.STORE && renderStore()}
        {view === View.LEADERBOARD && renderLeaderboard()}

        {view === View.GAME && (
            <GameCanvas 
                onGameOver={handleGameOver} 
                userTeamName={user.teamName} 
                userTeamColor={user.teamColor}
                playerName={user.username}
                setCommentary={setCommentary}
                difficulty={difficulty}
                homeLineup={getLineupCards()}
                settings={gameSettings}
            />
        )}

        {view === View.GAMEOVER && (
            <div className="text-center bg-slate-800 p-12 rounded-3xl border-4 border-slate-700 shadow-2xl animate-bounce-in">
                <h2 className="text-4xl font-bold mb-2 text-slate-200">FULL TIME</h2>
                <div className="text-8xl font-black mb-8 flex items-center justify-center gap-8">
                    <span className="text-blue-400">{lastScore?.home}</span>
                    <span className="text-slate-600 text-6xl">-</span>
                    <span className="text-red-400">{lastScore?.away}</span>
                </div>
                <div className="bg-yellow-900/30 text-yellow-400 px-6 py-3 rounded-xl font-mono font-bold text-2xl mb-8 border border-yellow-700/50 inline-block">
                    +{earnedCoins} Coins Earned
                </div>
                <div className="flex justify-center gap-4">
                     <Button onClick={startGame}>Play Again</Button>
                     <Button variant="secondary" onClick={() => setView(View.MENU)}>Main Menu</Button>
                </div>
            </div>
        )}
      </main>
      
      {showSettings && renderSettingsModal()}
    </div>
  );
};

export default App;