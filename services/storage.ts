import { UserProfile, PlayerCard } from '../types';
import { createStarterCards } from './cardSystem';

const USERS_KEY = 'gemini_soccer_users_v2'; // Version bump for new schema
const CURRENT_USER_KEY = 'gemini_soccer_current_user_v2';

export const getProfiles = (): Record<string, UserProfile> => {
  const data = localStorage.getItem(USERS_KEY);
  return data ? JSON.parse(data) : {};
};

export const getCurrentUser = (): UserProfile | null => {
  const currentKey = localStorage.getItem(CURRENT_USER_KEY);
  const profiles = getProfiles();
  if (currentKey && profiles[currentKey]) {
    return profiles[currentKey];
  }
  return null;
};

export const createProfile = (username: string, teamName: string, teamColor: string): UserProfile => {
  const profiles = getProfiles();
  
  const starterCards = createStarterCards();
  
  const profile: UserProfile = {
    username,
    teamName,
    matchesPlayed: 0,
    wins: 0,
    goalsScored: 0,
    teamColor,
    coins: 500, // Starter bonus
    collection: starterCards,
    lineup: {
        strikerId: starterCards[0].id,
        defender1Id: starterCards[1].id,
        defender2Id: starterCards[2].id
    }
  };
  profiles[username] = profile;
  localStorage.setItem(USERS_KEY, JSON.stringify(profiles));
  localStorage.setItem(CURRENT_USER_KEY, username);
  return profile;
};

export const loginUser = (username: string): UserProfile | null => {
  const profiles = getProfiles();
  if (profiles[username]) {
    localStorage.setItem(CURRENT_USER_KEY, username);
    return profiles[username];
  }
  return null;
};

export const logoutUser = () => {
    localStorage.removeItem(CURRENT_USER_KEY);
};

export const saveProfile = (profile: UserProfile) => {
    const profiles = getProfiles();
    profiles[profile.username] = profile;
    localStorage.setItem(USERS_KEY, JSON.stringify(profiles));
};

export const updateStats = (goals: number, isWin: boolean, isCleanSheet: boolean) => {
  const profile = getCurrentUser();
  if (profile) {
    profile.matchesPlayed += 1;
    profile.goalsScored += goals;
    if (isWin) profile.wins += 1;
    
    // Earn Coins
    let earned = goals * 5; // 5 per goal
    if (isWin) earned += 50; // 50 for win
    else earned += 10; // 10 for participation
    if (isCleanSheet) earned += 20;

    profile.coins += earned;
    
    saveProfile(profile);
    return earned;
  }
  return 0;
};
