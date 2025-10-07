'use client';

import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { UploadIcon, XIcon } from 'lucide-react';
import { useAppDispatch } from '@/lib/redux/hooks';
import { fetchMediaFiles, setUploadingStatus, setUploadProgress } from '@/lib/redux/slices/mediaSlice';
import { formatFileSize, extractFileNameFromPath } from '@/lib/utils';
import { toast } from 'sonner';
import { uploadFile } from '@/lib/services/api';

export function UploadDialog() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dispatch = useAppDispatch();

  const allowedMimeTypes = [
    'audio/mpeg', // MP3
    'audio/wav', // WAV
    'audio/flac', // FLAC
    'audio/mp4', // M4A
    'audio/x-m4a', // M4A
    'video/mp4', // MP4
    'video/quicktime', // MOV
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);

    if (!e.target.files || e.target.files.length === 0) {
      setFile(null);
      return;
    }

    const selectedFile = e.target.files[0];
    const fileType = selectedFile.type;

    // If no mime type is detected, try to determine from extension
    let fileTypeToCheck = fileType;
    if (!fileTypeToCheck) {
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      if (ext === 'mp3') fileTypeToCheck = 'audio/mpeg';
      else if (ext === 'wav') fileTypeToCheck = 'audio/wav';
      else if (ext === 'flac') fileTypeToCheck = 'audio/flac';
      else if (ext === 'm4a') fileTypeToCheck = 'audio/mp4';
      else if (ext === 'mp4') fileTypeToCheck = 'video/mp4';
      else if (ext === 'mov') fileTypeToCheck = 'video/quicktime';
    }

    if (!allowedMimeTypes.includes(fileTypeToCheck)) {
      setError('Invalid file type. Please upload audio (MP3, WAV, FLAC, M4A) or video (MP4, MOV) files.');
      setFile(null);
      return;
    }

    if (selectedFile.size > 500 * 1024 * 1024) { // 500MB max
      setError('File too large. Maximum size is 500MB.');
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };
  const pollForParametersCompletion = async () => {
    const maxAttempts = 0; // Maximum number of polling attempts
    const pollInterval = 60000; 
    let attempts = 0;
  
    return new Promise<void>((resolve, reject) => {
      const checkParameters = async () => {
        try {
          attempts++;
          
          // Fetch the latest media files
          const resultAction = await dispatch(fetchMediaFiles());
          
          // Check if the fetch was successful
          if (fetchMediaFiles.fulfilled.match(resultAction)) {
            const mediaFiles = resultAction.payload;
            
            // Check if all files have parameters populated
            const allHaveParameters = mediaFiles.every(file => 
              file.parameters && 
              Object.keys(file.parameters).length > 0
            );
  
            if (allHaveParameters) {
              console.log('All files have parameters populated');
              resolve();
              return;
            }
          }
  
          // If max attempts reached, stop polling
          if (attempts >= maxAttempts) {
            console.warn('Max polling attempts reached. Some files may not have parameters yet.');
            resolve(); // Don't reject, just resolve to continue
            return;
          }
  
          // Continue polling
          setTimeout(checkParameters, pollInterval);
          
        } catch (error) {
          console.error('Error during polling:', error);
          reject(error);
        }
      };
  
      // Start the first check
      checkParameters();
    });
  };
  
  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    dispatch(setUploadingStatus(true));
    setProgress(0);

    try {
      // Use the uploadFile function from our API service
      await uploadFile(file, (progressValue) => {
        setProgress(progressValue);
        dispatch(setUploadProgress(progressValue));
      });

      // Show success message
      toast.success(`${file.name} uploaded successfully!`);

      // Refresh the media list to show the newly uploaded file
      
      // Reset state
      setFile(null);
      setOpen(false);
      await pollForParametersCompletion();
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Upload error:', error);
      let errorMessage = 'An error occurred during upload.';

      if (error instanceof Error) {
        errorMessage = error.message;
      }

      toast.error(errorMessage);
      setError(errorMessage);
    } finally {
      setUploading(false);
      dispatch(setUploadingStatus(false));
      setProgress(0);
    }
  };

  const resetUpload = () => {
    setFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Get a truncated version of the filename if it's too long
  const getTruncatedFilename = (filename: string) => {
    if (filename.length <= 25) return filename;

    const extension = filename.split('.').pop() || '';
    const name = filename.substring(0, filename.length - extension.length - 1);

    if (name.length <= 20) return filename;

    return `${name.substring(0, 15)}...${name.substring(name.length - 5)}.${extension}`;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2 bg-violet-600 hover:bg-violet-700">
          <UploadIcon className="h-4 w-4" />
          Upload
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full max-w-[400px] p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle>Upload Media</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 p-6">
          {!file ? (
            <div className="flex flex-col items-center justify-center space-y-4">
              <div
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 w-full text-center cursor-pointer hover:border-violet-500 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon className="h-10 w-10 mx-auto text-gray-400" />
                <p className="mt-2 text-sm text-gray-600">Click to browse files</p>
                <p className="text-xs text-gray-500 mt-1">MP3, WAV, FLAC, M4A, MP4, MOV</p>
              </div>
              <Input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
                accept=".mp3,.wav,.flac,.m4a,.mp4,.mov"
              />
            </div>
          ) : (
            <div className="space-y-4 w-full">
              <div className="border rounded-lg w-full overflow-hidden">
                <div className="flex items-center gap-3 p-3 bg-gray-50">
                  <div className="bg-violet-100 p-2 rounded-md flex-shrink-0">
                    <UploadIcon className="h-5 w-5 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium" title={file.name}>
                      {getTruncatedFilename(file.name)}
                    </p>
                    <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 rounded-full flex-shrink-0"
                    onClick={resetUpload}
                  >
                    <XIcon className="h-4 w-4" />
                  </Button>
                </div>

                {uploading && (
                  <div className="px-3 pb-3">
                    <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-violet-600 rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <p className="text-xs text-gray-500 text-right mt-1">{progress}%</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex justify-end gap-2 p-4 border-t bg-gray-50">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="bg-violet-600 hover:bg-violet-700"
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
