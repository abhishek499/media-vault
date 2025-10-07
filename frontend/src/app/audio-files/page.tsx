'use client';

import { MediaGrid } from '@/components/media/MediaGrid';

export default function AudioFilesPage() {
  return (
    <div className="space-y-6">
      <MediaGrid title="Audio Files" filter="audio" />
    </div>
  );
}
