'use client';

import { MediaGrid } from '@/components/media/MediaGrid';

export default function VideoFilesPage() {
  return (
    <div className="space-y-6">
      <MediaGrid title="Video Files" filter="video" />
    </div>
  );
}
