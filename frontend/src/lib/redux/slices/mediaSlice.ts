import { PayloadAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { v4 as uuidv4 } from 'uuid';
import { ApiFile, askAI, fetchFiles } from '@/lib/services/api';
import { chatWithAI } from '../Actions/media.Actions';

export type MediaType = 'music' | 'podcast' | 'video' | 'nature' | 'documentary' | 'unknown';
export type FileFormat = 'MP3' | 'WAV' | 'MP4' | 'MOV' | 'FLAC' | 'M4A' | string;

export interface Song {
  // Descriptive: {
  //   title: string;
  //   description?: string;
  //   tags: string[];
  //   genre: string;
  // };
  descriptive: {
    title: string;
    description?: string;
    tags: string[];
    genre: string;
  };
  // access_discovery: {
  //   language: string;
  // };
  // lyrics: string;
}
export interface InstrumentInfo {
  name: string;
  duration: number;
  percentage?: number;
  confidence?: number;
}
export interface InstrumentAnalysis {
  success: boolean;
  total_duration: number;
  confidence_threshold: number;
  instruments_count: number;
  instruments: InstrumentInfo[];
  analyzed_at?: string; // ISO string format
  model_version?: string;
  processing_time?: number;
  error?: string;
}
export interface MediaItem {
  id: string;
  title: string;
  fileFormat: FileFormat;
  type: MediaType;
  duration:number,

   // Format: "MM:SS"
  size: string; // Format: "X.X MB"
  sizeInBytes: number;
  uploadDate: string;
  thumbnailUrl?: string;
  fileUrl: string;
  transcription?: string | null;
  instrument_analysis:InstrumentAnalysis
   parameters: {
      songs: Song[];
      // administrative: {
      //   date_uploaded: string;
      // };
    };
 AISummary?:string
}

interface ChatMessage {
  id: number;
  text: string;
  sender: 'bot' | 'user';
  timestamp: Date;
}

interface MediaState {
  items: MediaItem[];
  isUploading: boolean;
  uploadProgress: number;
  isLoading: boolean;
  error: string | null;
  isChatSending: boolean;
  chatError: string | null;
  isChatSuccess: boolean;
  chatResponse: string | null;
  chats: ChatMessage[];
}

// Convert API file object to MediaItem
const convertApiFileToMediaItem = (apiFile: ApiFile): MediaItem => {
  // Determine file type based on file format
  let type: MediaType = 'unknown';
  let fileFormat: FileFormat = 'MP3';

  if (apiFile.fileFormat.startsWith('audio/')) {
    type = 'music';
    if (apiFile.fileFormat.includes('mp3')) {
      fileFormat = 'MP3';
    } else if (apiFile.fileFormat.includes('wav')) {
      fileFormat = 'WAV';
    } else if (apiFile.fileFormat.includes('flac')) {
      fileFormat = 'FLAC';
    } else if (apiFile.fileFormat.includes('mp4') || apiFile.fileFormat.includes('m4a')) {
      fileFormat = 'M4A';
    } else {
      fileFormat = apiFile.fileFormat.split('/')[1].toUpperCase();
    }
  } else if (apiFile.fileFormat.startsWith('video/')) {
    type = 'video';
    if (apiFile.fileFormat.includes('mp4')) {
      fileFormat = 'MP4';
    } else if (apiFile.fileFormat.includes('quicktime') || apiFile.fileFormat.includes('mov')) {
      fileFormat = 'MOV';
    } else {
      fileFormat = apiFile.fileFormat.split('/')[1].toUpperCase();
    }
  }

  // Format file size
  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Format upload date
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMilliseconds = now.getTime() - date.getTime();
    const diffInDays = diffInMilliseconds / (1000 * 60 * 60 * 24);

    if (diffInDays < 1) {
      return 'Today';
    } else if (diffInDays < 2) {
      return 'Yesterday';
    } else if (diffInDays < 7) {
      return `${Math.floor(diffInDays)} days ago`;
    } else if (diffInDays < 30) {
      return `${Math.floor(diffInDays / 7)} weeks ago`;
    } else if (diffInDays < 365) {
      return `${Math.floor(diffInDays / 30)} months ago`;
    } else {
      return `${Math.floor(diffInDays / 365)} years ago`;
    }
  };

  // Get default thumbnail based on file type
  const getThumbnail = (type: MediaType): string | undefined => {
    if (type === 'video') {
      return 'https://ext.same-assets.com/1512244014/3348205116.jpeg';
    } else if (type === 'music') {
      return undefined;
    } else {
      return undefined;
    }
  };

  // Create and return MediaItem
  return {
    id: apiFile.id,
    title: apiFile.fileName,
    fileFormat,
    type,
    // Since we don't have duration info, use placeholder based on file size
    duration: apiFile?.duration ?? 0, // In a real app, we would extract this from the file
    size: formatSize(apiFile.fileSize),
    sizeInBytes: apiFile.fileSize,
    uploadDate: formatDate(apiFile.created_at),
    thumbnailUrl: getThumbnail(type),
    fileUrl: apiFile.file_url,
    transcription: apiFile.transcription,
    parameters: apiFile.parameters,
    instrument_analysis:apiFile?.instrument_analysis,
 AISummary:apiFile?.AISummary
        
  };
};

// Async thunk to fetch files from API
export const fetchMediaFiles = createAsyncThunk(
  'media/fetchMediaFiles',
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetchFiles();
console.log(response)
      if (response.documents) {
        // Convert API files to MediaItems
        const mediaItems = response.documents.map(convertApiFileToMediaItem);
        return mediaItems;
      }

      return rejectWithValue('No documents found in the response');
    } catch (error) {
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Unknown error occurred');
    }
  }
);

const initialState: MediaState = {
  items: [],
  isUploading: false,
  uploadProgress: 0,
  isLoading: false,
  error: null,
  isChatSending: false,
  chatError: null,
  isChatSuccess: false,
  chatResponse: null,
  chats:[
    { 
      id: 1, 
      text: "👋 Hi there! I'm your AI assistant. How can I help you today?", 
      sender: 'bot', 
      timestamp: new Date() 
    } ]
};

const mediaSlice = createSlice({
  name: 'media',
  initialState,
  reducers: {
    addMedia: (state, action: PayloadAction<Omit<MediaItem, 'id'>>) => {
      const newMedia = {
        ...action.payload,
        id: uuidv4(),
      };
      state.items.push(newMedia);
    },
    removeMedia: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
    setUploadingStatus: (state, action: PayloadAction<boolean>) => {
      state.isUploading = action.payload;
      if (!action.payload) {
        state.uploadProgress = 0;
      }
    },
    setUploadProgress: (state, action: PayloadAction<number>) => {
      state.uploadProgress = action.payload;
    },
  addChatfromUser: (state, action: PayloadAction<ChatMessage>) => {
      state.chats=[...state.chats,action.payload];
    },
  clearChat: (state) => {
      state.chats = initialState.chats; // Reset to initial state
    }  
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMediaFiles.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMediaFiles.fulfilled, (state, action) => {
        state.isLoading = false;
        console.log(action.payload)
        state.items = action.payload;
      })
      .addCase(fetchMediaFiles.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
       .addCase(chatWithAI.pending, (state) => {
        state.isChatSending = true;
        state.error = null;
      })
      .addCase(chatWithAI.fulfilled, (state, action) => {
      state.chats=[...state.chats,{
          id: Date.now(),
          text: action.payload?.answer || 'Sorry, I could not process your request.',
          sender: 'bot',
          timestamp: new Date(),
      }];

         state.isChatSending = false;
        state.error = null;
      })
      .addCase(chatWithAI.rejected, (state, action) => {
         state.isChatSending = false;
       
      })
      
  },
});

export const {clearChat, addMedia, removeMedia, setUploadingStatus, setUploadProgress,addChatfromUser } = mediaSlice.actions;
export default mediaSlice.reducer;


