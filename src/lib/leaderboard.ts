import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  getDocs, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';

export interface LeaderboardEntry {
  name: string;
  score: number;
  level: number;
  timestamp?: any;
}

const LOCAL_STORAGE_KEY = 'popQuest_local_leaderboard';

export const saveScore = async (entry: LeaderboardEntry) => {
  // Always save to local storage first as a backup
  try {
    const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
    const scores = localData ? JSON.parse(localData) : [];
    scores.push({ ...entry, timestamp: new Date().toISOString() });
    scores.sort((a: any, b: any) => b.score - a.score);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(scores.slice(0, 50)));
  } catch (e) {
    console.warn("Failed to save to local storage:", e);
  }

  // Try saving to Firebase if available
  if (!db) return false;
  
  try {
    await addDoc(collection(db, 'leaderboard'), {
      ...entry,
      timestamp: serverTimestamp()
    });
    return true;
  } catch (e) {
    console.error("Error saving score to Firebase: ", e);
    return false;
  }
};

export const getTopScores = async (maxEntries: number = 10) => {
  // Try Firebase first
  if (db) {
    try {
      const q = query(
        collection(db, 'leaderboard'), 
        orderBy('score', 'desc'), 
        limit(maxEntries)
      );
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        return querySnapshot.docs.map(doc => doc.data() as LeaderboardEntry);
      }
    } catch (e) {
      console.error("Error getting scores from Firebase: ", e);
    }
  }

  // Fallback to local storage
  try {
    const localData = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (localData) {
      return JSON.parse(localData).slice(0, maxEntries) as LeaderboardEntry[];
    }
  } catch (e) {
    console.error("Error reading local scores: ", e);
  }

  return [];
};

