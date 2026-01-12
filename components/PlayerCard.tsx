import React from 'react';
import { PlayerCard as CardType, Rarity } from '../types';
import { Shield, Zap, Target } from 'lucide-react';

interface PlayerCardProps {
  card: CardType;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClick?: () => void;
  selected?: boolean;
  showStats?: boolean;
}

const PlayerCard: React.FC<PlayerCardProps> = ({ card, size = 'md', onClick, selected, showStats = true }) => {
  
  const rarityColors = {
    [Rarity.COMMON]: 'from-slate-400 to-slate-600 border-slate-300',
    [Rarity.RARE]: 'from-blue-500 to-blue-700 border-blue-300',
    [Rarity.EPIC]: 'from-purple-500 to-purple-700 border-purple-300',
    [Rarity.LEGENDARY]: 'from-yellow-400 to-yellow-600 border-yellow-200',
  };

  const rarityText = {
    [Rarity.COMMON]: 'text-slate-200',
    [Rarity.RARE]: 'text-blue-100',
    [Rarity.EPIC]: 'text-purple-100',
    [Rarity.LEGENDARY]: 'text-yellow-100',
  };

  const sizeClasses = {
    sm: 'w-24 h-36 text-xs',
    md: 'w-32 h-48 text-sm',
    lg: 'w-48 h-72 text-base',
    xl: 'w-64 h-96 text-lg',
  };

  const stats = card.stats;
  const avg = Math.floor((stats.pace + stats.shooting + stats.defense) / 3);

  return (
    <div 
      onClick={onClick}
      className={`
        relative rounded-xl p-[4px] shadow-xl transition-all duration-300 cursor-pointer group
        bg-gradient-to-br ${rarityColors[card.rarity]}
        ${selected ? 'ring-4 ring-white scale-105 z-10' : 'hover:scale-105 hover:z-10'}
        ${sizeClasses[size]}
      `}
    >
        {/* Card Inner */}
        <div className="w-full h-full bg-slate-900/90 rounded-lg flex flex-col p-2 relative overflow-hidden">
            
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>

            {/* Header: Rating & Position */}
            <div className="flex justify-between items-start font-bold mb-1 relative z-10">
                <div className="flex flex-col items-center">
                    <span className={`text-2xl leading-none ${rarityText[card.rarity]}`}>{avg}</span>
                    <span className="text-[10px] opacity-80">{card.position}</span>
                </div>
                {card.rarity === Rarity.LEGENDARY && <span className="text-yellow-400">★</span>}
            </div>

            {/* Portrait Placeholder */}
            <div className="flex-1 bg-gradient-to-b from-transparent to-slate-800/50 flex items-center justify-center mb-1">
                 <div className="w-12 h-12 rounded-full bg-slate-700 border-2 border-slate-600 flex items-center justify-center text-slate-400 font-bold text-xl">
                     {card.name.charAt(0)}
                 </div>
            </div>

            {/* Name */}
            <div className="text-center font-bold truncate mb-2 text-white relative z-10 px-1">
                {card.name}
            </div>

            {/* Stats */}
            {showStats && (
                <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-slate-300 relative z-10">
                    <div className="flex flex-col items-center">
                        <span className="text-green-400 font-bold">{stats.pace}</span>
                        <span className="text-[8px] opacity-70">PAC</span>
                    </div>
                    <div className="flex flex-col items-center">
                        <span className="text-red-400 font-bold">{stats.shooting}</span>
                        <span className="text-[8px] opacity-70">SHO</span>
                    </div>
                    <div className="flex flex-col items-center">
                        <span className="text-blue-400 font-bold">{stats.defense}</span>
                        <span className="text-[8px] opacity-70">DEF</span>
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

export default PlayerCard;
