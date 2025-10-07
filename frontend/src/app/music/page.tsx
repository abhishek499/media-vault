'use client';

import { MediaGrid } from '@/components/media/MediaGrid';
import { useAppSelector } from '@/lib/redux/hooks';

export default function MusicPage() {
  const mediaItems = useAppSelector((state) => state.media.items);

  // Filter only music items
  const musicItems = mediaItems.filter(item => item.type === 'music');

  return (
    <div className="space-y-6">
      <MediaGrid title="Music" />
    </div>
  );
}
