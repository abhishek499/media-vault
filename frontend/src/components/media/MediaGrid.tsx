'use client';

import { MediaCard } from '@/components/media/MediaCard';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { MediaItem, fetchMediaFiles } from '@/lib/redux/slices/mediaSlice';
import { Button } from '@/components/ui/button';
import { LayoutGrid, List, FileMusic, Upload, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { UploadDialog } from '@/components/upload/UploadDialog';
import { toast } from 'sonner';

interface MediaGridProps {
  title: string;
  filter?: 'all' | 'audio' | 'video';
}

export function MediaGrid({ title, filter = 'all' }: MediaGridProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const dispatch = useAppDispatch();
  const mediaItems = useAppSelector((state) => state.media.items);
  const searchQuery = useAppSelector((state) => state.ui.searchQuery);
  const isLoading = useAppSelector((state) => state.media.isLoading);
  const error = useAppSelector((state) => state.media.error);

  // Fetch media files on component mount
  useEffect(() => {
    dispatch(fetchMediaFiles());
  }, [dispatch]);

  const handleRefresh = () => {
    dispatch(fetchMediaFiles());
    toast.info('Refreshing media files...');
  };

  const filteredItems = mediaItems.filter((item) => {
    // First, apply media type filter
    if (filter === 'audio' && !['MP3', 'WAV', 'FLAC', 'M4A'].some(format =>
      item.fileFormat === format || (typeof item.fileFormat === 'string' && item.fileFormat.toLowerCase().includes('audio'))
    )) {
      return false;
    }

    if (filter === 'video' && !['MP4', 'MOV'].some(format =>
      item.fileFormat === format || (typeof item.fileFormat === 'string' && item.fileFormat.toLowerCase().includes('video'))
    )) {
      return false;
    }

    // Then, apply search query filter if exists
    if (searchQuery) {
      return item.title.toLowerCase().includes(searchQuery.toLowerCase());
    }

    return true;
  });

  const toggleViewMode = () => {
    setViewMode(viewMode === 'grid' ? 'list' : 'grid');
  };

  return (
    <div className="w-full space-y-8">
      <div className="flex justify-between items-center sticky top-0 bg-background z-10 py-4">
        <h2 className="text-3xl font-poppins font-bold">{title}</h2>
        <div className="flex items-center space-x-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setViewMode('grid')}
            className={viewMode === 'grid' ? 'bg-secondary' : ''}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setViewMode('list')}
            className={viewMode === 'list' ? 'bg-secondary' : ''}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="scrollable-content">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-16 w-16 bg-violet-100 rounded-full flex items-center justify-center mb-4">
              <RefreshCw className="h-8 w-8 text-violet-500 animate-spin" />
            </div>
            <h3 className="text-lg font-poppins font-medium mb-1">Loading media files...</h3>
            <p className="text-muted-foreground font-inter">Please wait while we fetch your media.</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <FileMusic className="h-8 w-8 text-red-500" />
            </div>
            <h3 className="text-lg font-poppins font-medium mb-1">Error loading media</h3>
            <p className="text-muted-foreground mb-6 font-inter">{error}</p>
            <Button onClick={handleRefresh} className="bg-violet-600 hover:bg-violet-700">
              Try Again
            </Button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-16 w-16 bg-violet-100 rounded-full flex items-center justify-center mb-4">
              <FileMusic className="h-8 w-8 text-violet-500" />
            </div>
            <h3 className="text-lg font-poppins font-medium mb-1">No media found</h3>
            <p className="text-muted-foreground mb-6 font-inter">
              {searchQuery
                ? `No results found for "${searchQuery}"`
                : 'Upload some media to get started'
              }
            </p>
            <UploadDialog />
          </div>
        ) : (
          <div className={viewMode === 'grid'
            ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8 pb-20"
            : "space-y-6 pb-20"
          }>
            {filteredItems.map((item) => (
              <MediaCard key={item.id} media={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
