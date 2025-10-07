import { PayloadAction, createSlice } from '@reduxjs/toolkit';

interface UiState {
  sidebarOpen: boolean;
  activeTab: 'all' | 'audio' | 'video';
  searchQuery: string;
}

const initialState: UiState = {
  sidebarOpen: true,
  activeTab: 'all',
  searchQuery: '',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload;
    },
    setActiveTab: (state, action: PayloadAction<'all' | 'audio' | 'video'>) => {
      state.activeTab = action.payload;
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
  },
});

export const { toggleSidebar, setSidebarOpen, setActiveTab, setSearchQuery } = uiSlice.actions;
export default uiSlice.reducer;
