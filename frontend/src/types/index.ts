// Media item types
export type MediaType = 'music' | 'podcast' | 'video' | 'documentary' | 'nature';
export type FileType = 'MP3' | 'MP4' | 'WAV';

export interface MediaItem {
  id: string;
  title: string;
  duration: string; // Format: "mm:ss"
  fileSize: string; // Format: "x.x MB"
  fileType: FileType;
  category: MediaType;
  thumbnailUrl?: string;
  createdAt: string;
}

// UI state types
export type ViewMode = 'grid' | 'list';
export type MediaFilter = 'all' | 'audio' | 'video';

// Navigation items type
export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: string;
}
