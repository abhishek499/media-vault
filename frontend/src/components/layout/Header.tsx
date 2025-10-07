'use client';

import { useState } from 'react';
import { Search, Upload, Bell } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { setSearchQuery } from '@/redux/slices/mediaSlice';
import { setUploadDialogOpen } from '@/redux/slices/uiSlice';

export function Header() {
  const dispatch = useDispatch();
  const [searchText, setSearchText] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(setSearchQuery(searchText));
  };

  const handleUploadClick = () => {
    dispatch(setUploadDialogOpen(true));
  };

  return (
    <header className="flex items-center justify-between p-4 border-b bg-white">
      <div className="w-80">
        <form onSubmit={handleSearch} className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search media"
            className="pl-10"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </form>
      </div>

      <div className="flex items-center gap-2">
        <Button
          onClick={handleUploadClick}
          variant="default"
          className="gap-2"
        >
          <Upload className="h-4 w-4" />
          <span>Upload</span>
        </Button>

        <Button variant="ghost" size="icon">
          <Bell className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
