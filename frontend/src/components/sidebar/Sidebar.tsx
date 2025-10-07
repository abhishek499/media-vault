'use client';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { toggleSidebar } from '@/lib/redux/slices/uiSlice';
import {
  Home,
  Library,
  Music,
  Headphones,
  Video,
  ImageIcon,
  Plus,
  FileAudio,
  FileVideo
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.ui.sidebarOpen);
  const pathname = usePathname();

  const handleToggle = () => {
    dispatch(toggleSidebar());
  };

  const isActive = (path: string) => {
    return pathname === path;
  };

  return (
    <div
      className={`
        h-screen bg-background border-r border-gray-200 flex flex-col transition-all duration-300
        ${isOpen ? 'w-60' : 'w-[70px]'}
      `}
    >
      <div className="p-4 flex items-center">
        <div className="bg-violet-100 rounded-md p-2 flex items-center justify-center">
          <FileAudio className="h-5 w-5 text-violet-600" />
        </div>
        {isOpen && (
          <h1 className="ml-2 text-xl font-poppins font-semibold text-violet-700">MediaVault</h1>
        )}
      </div>

      <div className="mt-2 flex flex-col flex-1 overflow-y-auto">
        <div className="px-3">
          <div className={`text-xs font-poppins font-medium ${isOpen ? 'text-muted-foreground px-1' : 'sr-only'}`}>
            NAVIGATION
          </div>
          <div className="space-y-1 mt-2">
            <NavItem
              icon={<Home className="h-4 w-4" />}
              label="Home"
              href="/"
              isActive={isActive('/')}
              isOpen={isOpen}
            />
            <NavItem
              icon={<Library className="h-4 w-4" />}
              label="Library"
              href="/library"
              isActive={isActive('/library')}
              isOpen={isOpen}
            />
          </div>
        </div>

        <div className="mt-6 px-3">
          <div className={`text-xs font-poppins font-medium ${isOpen ? 'text-muted-foreground px-1' : 'sr-only'}`}>
            MEDIA
          </div>
          <div className="space-y-1 mt-2">
            <NavItem
              icon={<Music className="h-4 w-4" />}
              label="Music"
              href="/music"
              isActive={isActive('/music')}
              isOpen={isOpen}
            />
            <NavItem
              icon={<Headphones className="h-4 w-4" />}
              label="Podcasts"
              href="/podcasts"
              isActive={isActive('/podcasts')}
              isOpen={isOpen}
            />
            <NavItem
              icon={<Video className="h-4 w-4" />}
              label="Videos"
              href="/videos"
              isActive={isActive('/videos')}
              isOpen={isOpen}
            />
            <NavItem
              icon={<ImageIcon className="h-4 w-4" />}
              label="Albums"
              href="/albums"
              isActive={isActive('/albums')}
              isOpen={isOpen}
            />
          </div>
        </div>

        <div className="mt-6 px-3">
          <div className="flex items-center justify-between">
            <div className={`text-xs font-poppins font-medium ${isOpen ? 'text-muted-foreground px-1' : 'sr-only'}`}>
              PLAYLISTS
            </div>
            {isOpen && (
              <Button variant="ghost" size="icon" className="h-5 w-5 rounded-full">
                <Plus className="h-3 w-3" />
              </Button>
            )}
          </div>
          <div className="space-y-1 mt-2">
            {isOpen && <p className="text-xs text-muted-foreground p-2 font-inter">No playlists yet</p>}
          </div>
        </div>

        <div className="mt-auto px-3 mb-6">
          <div className={`text-xs font-poppins font-medium ${isOpen ? 'text-muted-foreground px-1' : 'sr-only'}`}>
            MEDIA TYPES
          </div>
          <div className="space-y-1 mt-2">
            <NavItem
              icon={<FileAudio className="h-4 w-4" />}
              label="Audio Files"
              href="/audio-files"
              isActive={isActive('/audio-files')}
              isOpen={isOpen}
            />
            <NavItem
              icon={<FileVideo className="h-4 w-4" />}
              label="Video Files"
              href="/video-files"
              isActive={isActive('/video-files')}
              isOpen={isOpen}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  href: string;
  isActive: boolean;
  isOpen: boolean;
}

function NavItem({ icon, label, href, isActive, isOpen }: NavItemProps) {
  return (
    <Link href={href}>
      <Button
        variant={isActive ? "secondary" : "ghost"}
        className={`w-full justify-start ${!isOpen ? 'px-2' : ''}`}
        size={isOpen ? "default" : "icon"}
      >
        {icon}
        {isOpen && <span className="ml-2 font-medium">{label}</span>}
      </Button>
    </Link>
  );
}
