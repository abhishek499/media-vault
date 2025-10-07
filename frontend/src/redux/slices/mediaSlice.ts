import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { MediaItem, MediaFilter } from '@/types';
import { mediaData } from '@/data/mediaData';

interface MediaState {
  items: MediaItem[];
  filteredItems: MediaItem[];
  activeFilter: MediaFilter;
  searchQuery: string;
}

const initialState: MediaState = {
  items: mediaData,
  filteredItems: mediaData,
  activeFilter: 'all',
  searchQuery: '',
};

const mediaSlice = createSlice({
  name: 'media',
  initialState,
  reducers: {
    setFilter: (state, action: PayloadAction<MediaFilter>) => {
      state.activeFilter = action.payload;
      state.filteredItems = filterMedia(state.items, action.payload, state.searchQuery);
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
      state.filteredItems = filterMedia(state.items, state.activeFilter, action.payload);
    },
    uploadMedia: (state, action: PayloadAction<MediaItem>) => {
      state.items = [action.payload, ...state.items];
      state.filteredItems = filterMedia(state.items, state.activeFilter, state.searchQuery);
    },
  },
});

// Helper function to filter media items
const filterMedia = (items: MediaItem[], filter: MediaFilter, searchQuery: string): MediaItem[] => {
  let filtered = [...items];

  // Apply category filter
  if (filter === 'audio') {
    filtered = filtered.filter(item =>
      item.fileType === 'MP3' || item.fileType === 'WAV');
  } else if (filter === 'video') {
    filtered = filtered.filter(item =>
      item.fileType === 'MP4');
  }

  // Apply search filter
  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    filtered = filtered.filter(item =>
      item.title.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query));
  }

  return filtered;
};

export const { setFilter, setSearchQuery, uploadMedia } = mediaSlice.actions;
export default mediaSlice.reducer;
