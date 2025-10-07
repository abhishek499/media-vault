import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import { MediaItem } from './mediaSlice';

interface PlayerState {
  isPlaying: boolean;
  currentMedia: MediaItem | null;
  volume: number;
  currentTime: number;
  duration: number;
}

const initialState: PlayerState = {
  isPlaying: false,
  currentMedia: null,
  volume: 1.0,
  currentTime: 0,
  duration: 0,
};

const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    playMedia: (state, action: PayloadAction<MediaItem>) => {
      state.currentMedia = action.payload;
      state.isPlaying = true;
    },
    pauseMedia: (state) => {
      state.isPlaying = false;
    },
    resumeMedia: (state) => {
      state.isPlaying = true;
    },
    stopMedia: (state) => {
      state.isPlaying = false;
      state.currentMedia = null;
      state.currentTime = 0;
      state.duration = 0;
    },
    setVolume: (state, action: PayloadAction<number>) => {
      state.volume = action.payload;
    },
    setCurrentTime: (state, action: PayloadAction<number>) => {
      state.currentTime = action.payload;
    },
    setDuration: (state, action: PayloadAction<number>) => {
      state.duration = action.payload;
    },
  },
});

export const {
  playMedia,
  pauseMedia,
  resumeMedia,
  stopMedia,
  setVolume,
  setCurrentTime,
  setDuration,
} = playerSlice.actions;
export default playerSlice.reducer;
