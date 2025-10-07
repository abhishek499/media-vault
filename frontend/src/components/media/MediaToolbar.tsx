'use client';

import { useDispatch, useSelector } from 'react-redux';
import { Grid, List, Upload } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toggle } from '@/components/ui/toggle';
import { Button } from '@/components/ui/button';
import { RootState } from '@/redux/store';
import { setFilter } from '@/redux/slices/mediaSlice';
import { setViewMode, setUploadDialogOpen } from '@/redux/slices/uiSlice';
import { MediaFilter, ViewMode } from '@/types';

interface MediaToolbarProps {
  title?: string;
}

export function MediaToolbar({ title = 'Media Library' }: MediaToolbarProps) {
  const dispatch = useDispatch();
  const { activeFilter } = useSelector((state: RootState) => state.media);
  const { viewMode } = useSelector((state: RootState) => state.ui);

  const handleFilterChange = (value: string) => {
    dispatch(setFilter(value as MediaFilter));
  };

  const handleViewModeChange = (mode: ViewMode) => {
    dispatch(setViewMode(mode));
  };

  const handleUploadClick = () => {
    dispatch(setUploadDialogOpen(true));
  };

  return (
    <div className="flex flex-col gap-6 mb-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <div className="flex items-center gap-2">
          <Button onClick={handleUploadClick} variant="outline" size="sm" className="gap-2">
            <Upload className="h-4 w-4" />
            <span>Upload</span>
          </Button>
          <div className="border rounded-md flex">
            <Toggle
              pressed={viewMode === 'grid'}
              onPressedChange={() => handleViewModeChange('grid')}
              aria-label="Grid view"
              size="sm"
            >
              <Grid className="h-4 w-4" />
            </Toggle>
            <Toggle
              pressed={viewMode === 'list'}
              onPressedChange={() => handleViewModeChange('list')}
              aria-label="List view"
              size="sm"
            >
              <List className="h-4 w-4" />
            </Toggle>
          </div>
        </div>
      </div>
      <Tabs
        value={activeFilter}
        onValueChange={handleFilterChange}
        className="w-full"
      >
        <TabsList>
          <TabsTrigger value="all">All Media</TabsTrigger>
          <TabsTrigger value="audio">Audio</TabsTrigger>
          <TabsTrigger value="video">Video</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
