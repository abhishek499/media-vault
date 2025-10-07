'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Home,
  Library,
  Music,
  Headphones,
  Video,
  Album,
  ListMusic,
  File,
  FileVideo,
  Plus
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function Sidebar() {
  const pathname = usePathname();

  const isActive = (path: string) => {
    return pathname === path || pathname?.startsWith(path);
  };

  return (
    <aside className="w-60 h-screen flex flex-col border-r bg-white">
      <div className="p-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Library className="h-5 w-5 text-primary" />
          </div>
          <span className="font-semibold text-xl text-primary">MediaVault</span>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-2">
        <div className="mb-6">
          <p className="text-xs font-semibold text-muted-foreground mb-2 px-3 uppercase">
            Navigation
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                href="/"
                className={cn(
                  "sidebar-item",
                  isActive("/") && !isActive("/library") && "active"
                )}
              >
                <Home className="h-5 w-5" />
                <span>Home</span>
              </Link>
            </li>
            <li>
              <Link
                href="/library"
                className={cn(
                  "sidebar-item",
                  isActive("/library") && "active"
                )}
              >
                <Library className="h-5 w-5" />
                <span>Library</span>
              </Link>
            </li>
          </ul>
        </div>

        <div className="mb-6">
          <p className="text-xs font-semibold text-muted-foreground mb-2 px-3 uppercase">
            Media
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                href="/music"
                className={cn(
                  "sidebar-item",
                  isActive("/music") && "active"
                )}
              >
                <Music className="h-5 w-5" />
                <span>Music</span>
              </Link>
            </li>
            <li>
              <Link
                href="/podcasts"
                className={cn(
                  "sidebar-item",
                  isActive("/podcasts") && "active"
                )}
              >
                <Headphones className="h-5 w-5" />
                <span>Podcasts</span>
              </Link>
            </li>
            <li>
              <Link
                href="/videos"
                className={cn(
                  "sidebar-item",
                  isActive("/videos") && "active"
                )}
              >
                <Video className="h-5 w-5" />
                <span>Videos</span>
              </Link>
            </li>
            <li>
              <Link
                href="/albums"
                className={cn(
                  "sidebar-item",
                  isActive("/albums") && "active"
                )}
              >
                <Album className="h-5 w-5" />
                <span>Albums</span>
              </Link>
            </li>
          </ul>
        </div>

        <div className="mb-6">
          <div className="flex items-center justify-between px-3 mb-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase">
              Playlists
            </p>
            <Button variant="ghost" size="icon" className="h-5 w-5">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <ul className="space-y-1">
            {/* Playlists would be dynamically generated here */}
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-2 px-3 uppercase">
            Media Types
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                href="/audio-files"
                className={cn(
                  "sidebar-item",
                  isActive("/audio-files") && "active"
                )}
              >
                <File className="h-5 w-5" />
                <span>Audio Files</span>
              </Link>
            </li>
            <li>
              <Link
                href="/video-files"
                className={cn(
                  "sidebar-item",
                  isActive("/video-files") && "active"
                )}
              >
                <FileVideo className="h-5 w-5" />
                <span>Video Files</span>
              </Link>
            </li>
          </ul>
        </div>
      </nav>
    </aside>
  );
}
