'use client';

import React from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/header/Header';
import { MediaPlayer } from '@/components/player/MediaPlayer';
import { useAppSelector } from '@/lib/redux/hooks';

export function ClientBody({ children }: { children: React.ReactNode }) {
  const currentMedia = useAppSelector((state) => state.player.currentMedia);

  return (
    <div className="flex min-h-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-h-screen border-l border-gray-200">
        <Header />
        <main
          // className="flex-1"
          style={{
            scrollbarWidth: 'thin',
            height: 'calc(100vh - 64px)' // Adjust based on your header height
          }}
        >
          {/* <div className="h-[100%] px-6 py-6 pb-20">
            {children}
          </div> */}
          <div className="h-[100%] px-6 py-6  pb-10  overflow-y-auto">
            {children}
          </div>
        </main>
        {currentMedia && <MediaPlayer />}
      </div>
    </div>
  );
}
