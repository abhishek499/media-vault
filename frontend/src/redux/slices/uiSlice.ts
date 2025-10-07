import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ViewMode } from '@/types';

interface UiState {
  viewMode: ViewMode;
  sidebarCollapsed: boolean;
  uploadDialogOpen: boolean;
}

const initialState: UiState = {
  viewMode: 'grid',
  sidebarCollapsed: false,
  uploadDialogOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setViewMode: (state, action: PayloadAction<ViewMode>) => {
      state.viewMode = action.payload;
    },
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setUploadDialogOpen: (state, action: PayloadAction<boolean>) => {
      state.uploadDialogOpen = action.payload;
    },
  },
});

export const { setViewMode, toggleSidebar, setUploadDialogOpen } = uiSlice.actions;
export default uiSlice.reducer;
