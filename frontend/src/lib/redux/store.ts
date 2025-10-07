import { configureStore } from '@reduxjs/toolkit';
import uiReducer from './slices/uiSlice';
import mediaReducer from './slices/mediaSlice';
import playerReducer from './slices/playerSlice';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    media: mediaReducer,
    player: playerReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
