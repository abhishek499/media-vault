'use client';

import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UploadDialog } from '@/components/upload/UploadDialog';
import { MediaGrid } from '@/components/media/MediaGrid';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { setActiveTab } from '@/lib/redux/slices/uiSlice';
import { useState } from 'react';
import { LayoutGrid, List, MessageSquare, Upload } from 'lucide-react';
import ChatbotDrawer from './Chatbot';

export default function LibraryPage() {
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.ui.activeTab);

  const handleTabChange = (value: string) => {
    dispatch(setActiveTab(value as 'all' | 'audio' | 'video'));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-poppins font-bold">Media Library</h1>

        <div className="flex items-center space-x-2">
          <Button
          disabled={true}
          size={'sm'}
          variant={'default'}
          >
          <MessageSquare />
            Chat with Media
          </Button>
          <ChatbotDrawer/>
          <UploadDialog />
        </div>
      </div>

      <Tabs
        defaultValue={activeTab}
        onValueChange={handleTabChange}
        className="space-y-6"
      >
        <TabsList className="font-poppins">
          <TabsTrigger value="all">All Media</TabsTrigger>
          <TabsTrigger value="audio">Audio</TabsTrigger>
          <TabsTrigger value="video">Video</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <MediaGrid title="All Media" filter="all" />
        </TabsContent>

        <TabsContent value="audio">
          <MediaGrid title="Audio Files" filter="audio" />
        </TabsContent>

        <TabsContent value="video">
          <MediaGrid title="Video Files" filter="video" />
        </TabsContent>
      </Tabs>
    </div>
  );
}
