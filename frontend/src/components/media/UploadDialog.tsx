'use client';

import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Upload, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RootState } from '@/redux/store';
import { setUploadDialogOpen } from '@/redux/slices/uiSlice';
import { uploadMedia } from '@/redux/slices/mediaSlice';
import { MediaItem, FileType, MediaType } from '@/types';

export function UploadDialog() {
  const dispatch = useDispatch();
  const isOpen = useSelector((state: RootState) => state.ui.uploadDialogOpen);

  const [title, setTitle] = useState('');
  const [fileType, setFileType] = useState<FileType>('MP3');
  const [category, setCategory] = useState<MediaType>('music');
  const [fileSize, setFileSize] = useState('0 MB');
  const [duration, setDuration] = useState('0:00');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleClose = () => {
    dispatch(setUploadDialogOpen(false));
    resetForm();
  };

  const resetForm = () => {
    setTitle('');
    setFileType('MP3');
    setCategory('music');
    setFileSize('0 MB');
    setDuration('0:00');
    setSelectedFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setTitle(file.name.split('.')[0]);

    // Simulate file size calculation
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    setFileSize(`${sizeMB} MB`);

    // Set file type based on extension
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension === 'mp3') setFileType('MP3');
    else if (extension === 'mp4') setFileType('MP4');
    else if (extension === 'wav') setFileType('WAV');

    // For a real app, we would extract duration and other metadata here
    // This is just a placeholder
    setDuration('3:30');
  };

  const handleUpload = () => {
    if (!title) return;

    // In a real app, we would upload the file to a server here
    // For now, we'll just add it to our state
    const newMedia: MediaItem = {
      id: Math.random().toString(36).substring(2, 9),
      title,
      duration,
      fileSize,
      fileType,
      category,
      thumbnailUrl: fileType === 'MP4'
        ? 'https://ext.same-assets.com/1512244014/3348205116.jpeg'
        : 'https://ext.same-assets.com/1512244014/4081915825.svg',
      createdAt: 'Just now',
    };

    dispatch(uploadMedia(newMedia));
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Upload Media</DialogTitle>
          <DialogDescription>
            Add a new media file to your library.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {!selectedFile ? (
            <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 cursor-pointer hover:bg-muted/50 transition-colors">
              <Input
                id="file-upload"
                type="file"
                className="hidden"
                accept=".mp3,.mp4,.wav"
                onChange={handleFileChange}
              />
              <Label htmlFor="file-upload" className="cursor-pointer">
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to upload or drag and drop</p>
                  <p className="text-xs text-muted-foreground">MP3, MP4, WAV (max. 100MB)</p>
                </div>
              </Label>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-medium text-primary">
                      {fileType}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">{fileSize}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedFile(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MediaType)}
                  >
                    <option value="music">Music</option>
                    <option value="podcast">Podcast</option>
                    <option value="video">Video</option>
                    <option value="documentary">Documentary</option>
                    <option value="nature">Nature</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={!selectedFile || !title}>
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
