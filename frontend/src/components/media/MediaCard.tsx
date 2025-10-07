'use client';

import { MediaItem, fetchMediaFiles, removeMedia } from '@/lib/redux/slices/mediaSlice';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MoreVertical, Play, Pause, Music, Video, FileVideo, FileAudio, Headphones, Film, ImageIcon, FileText, ExternalLink, Loader2, Download, PlayIcon, RefreshCw, CircleCheckBig } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { pauseMedia, playMedia, resumeMedia } from '@/lib/redux/slices/playerSlice';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { transcribeFile, fetchFileParams, deleteMediaFile } from '@/lib/services/api'; // Import the API function
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface MediaCardProps {
  media: MediaItem;
}

export function MediaCard({ media }: MediaCardProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const player = useAppSelector((state) => state.player);
  const isCurrentlyPlaying = player.currentMedia?.id === media.id && player.isPlaying;
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [hasParameters, setHasParameters] = useState(false);

  const handlePlay = () => {
    if (player.currentMedia?.id === media.id) {
      if (player.isPlaying) {
        dispatch(pauseMedia());
      } else {
        dispatch(resumeMedia());
      }
    } else {
      dispatch(playMedia(media));
    }
  };

  const handleDelete = async () => {
  await deleteMediaFile(media.id);
    toast.success(`${media.title} has been removed`);
  };

  const handleDownload = () => {
    window.open(media.fileUrl, '_blank');
    toast.info(`Downloading ${media.title}...`);
  };

  const handleRename = () => {
    toast.info(`Rename feature not implemented yet`);
  };

  const handleTranscribe = async () => {
    setIsTranscribing(true);
    try {
      const response = await transcribeFile(media.id);

      if (response.status === "success") {
        toast.success('Transcription started successfully');
        setTimeout(() => {
          dispatch(fetchMediaFiles());
          setIsTranscribing(false);
        }, 3000);
      } else {
        toast.error(response.message || 'Failed to start transcription');
        setIsTranscribing(false);
      }
    } catch (error) {
      console.error('Transcription error:', error);
      toast.error('Failed to transcribe file. Please try again later.');
      setIsTranscribing(false);
    }
  };

  const handleFetchDetails = async () => {
    setIsFetchingDetails(true);
    try {
      const response = await fetchFileParams(media.id);

      if (response.status === "success" && response.document) {
        const updatedMedia = response.document;

        // Check if parameters exist
        setHasParameters(!!updatedMedia.parameters);

        // Refresh media list to get updated data
        await dispatch(fetchMediaFiles());

        toast.success('File details fetched successfully');
      } else {
        toast.error(response.message || "Failed to fetch file details");
      }
    } catch (error) {
      console.error("Error fetching file details:", error);
      toast.error("Failed to fetch file details. Please try again.");
    } finally {
      setIsFetchingDetails(false);
    }
  };

  const handleViewDetails = () => {
    // Just navigate to the details page, no API call
    router.push(`/details/${media.id}`);
  };

  const getMediaTypeColor = () => {
    switch (media.type) {
      case 'music':
        return 'bg-violet-100 text-violet-600';
      case 'podcast':
        return 'bg-blue-100 text-blue-600';
      case 'documentary':
        return 'bg-amber-100 text-amber-600';
      case 'nature':
        return 'bg-green-100 text-green-600';
      case 'video':
        return 'bg-red-100 text-red-600';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  const getMediaIcon = () => {
    if (media.type === 'music' || ['MP3', 'WAV', 'FLAC', 'M4A'].includes(media.fileFormat as string)) {
      return <FileAudio className="h-12 w-12 text-violet-300" />;
    } else if (media.type === 'podcast') {
      return <Headphones className="h-12 w-12 text-blue-300" />;
    } else if (media.type === 'video' || ['MP4', 'MOV'].includes(media.fileFormat as string)) {
      return <FileVideo className="h-12 w-12 text-red-300" />;
    } else if (media.type === 'documentary') {
      return <Film className="h-12 w-12 text-amber-300" />;
    } else if (media.type === 'nature') {
      return <ImageIcon className="h-12 w-12 text-green-300" />;
    } else {
      return <FileAudio className="h-12 w-12 text-gray-300" />;
    }
  };

  const getFileFormatDisplay = () => {
    if (typeof media.fileFormat === 'string') {
      if (media.fileFormat.includes('/')) {
        return media.fileFormat.split('/')[1].toUpperCase();
      }
      return media.fileFormat.toUpperCase();
    }
    return media.fileFormat;
  };

  const hasTranscription = media.transcription !== null && media.transcription !== undefined;
  function formatMilliseconds(ms: number) {
    console.log('formatMilliseconds', ms,typeof ms);
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
  return (
    <div>
    
  <Card className="overflow-hidden group hover:shadow-md  transition-shadow duration-200 border-gray-200 relative">
  {media?.parameters ===null&&  <div className="flex absolute z-10 top-2   bg-orange-100 text-xs rounded-r-lg  gap-2 p-2 items-center mt-1">
      <RefreshCw className="w-3 h-3 animate-spin " />
       Agent is processing 
      </div>}
        {media?.parameters !==null&&  <div className="z-10 top-2 absolute flex bg-green-100 text-xs rounded-r-lg gap-2 p-2 items-center mt-1">
        <CircleCheckBig className='text-green-500 h-3 w-3' />
         Ready to chat 
        </div>}
      {/* <div className="aspect-square relative overflow-hidden bg-gray-50">
        {media.thumbnailUrl ? (
          <div
            className="w-full h-full bg-cover bg-center"
            style={{ backgroundImage: `url(${media.thumbnailUrl})` }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-50">
            {getMediaIcon()}
          </div>
        )}

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Button
            onClick={handlePlay}
            size="icon"
            className="h-12 w-12 rounded-full bg-white text-black hover:bg-white/90 hover:scale-105 transition"
          >
            {isCurrentlyPlaying ? (
              <Pause className="h-6 w-6" />
            ) : (
              <Play className="h-6 w-6 ml-1" />
            )}
          </Button>
        </div>
      </div> */}
      <div className="flex items-center justify-center h-40 bg-gray-50">
        {getMediaIcon()}
      </div>
      <CardContent className="p-3 pb-2">
        <div className="flex items-start justify-between">
          <div className="w-[calc(100%-32px)] overflow-hidden">
            <h3 className="font-poppins text-sm font-medium truncate">{media.title}</h3>
            <div className="flex items-center mt-1 text-xs text-muted-foreground font-inter">
              <span>{formatMilliseconds(media?.duration)}</span>
              <span className="mx-1">•</span>
              <span>{media.size}</span>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={handlePlay}>
                {isCurrentlyPlaying ? 'Pause' : 'Play'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownload}>
                Download
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleRename}>
                Rename
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleDelete}
                className="text-red-600 focus:text-red-600"
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <div className={`px-1.5 py-0.5 rounded text-[10px] leading-tight font-medium ${getMediaTypeColor()}`}>
              {getFileFormatDisplay()}
            </div>
            <div className="px-1.5 py-0.5 rounded text-[10px] leading-tight font-medium bg-gray-100 text-gray-600">
              {media.type.charAt(0).toUpperCase() + media.type.slice(1)}
            </div>
           {/* {media?.parameters !==null&& <div className="px-1.5 py-0.5 rounded text-[10px] leading-tight font-medium bg-green-200 text-gray-600">
              Complete
            </div>}
            {media?.parameters ===null&&  <div className="px-1.5 py-0.5 rounded text-[10px] flex items-center gap-1 leading-tight font-medium bg-orange-200 text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin " />
              Processing
            </div>} */}
          </div>

          <div className="text-[10px] text-muted-foreground font-inter">
            {media.uploadDate}
          </div>
        </div>
       
        {/* {media?.parameters !==null&&  <div className="flex bg-green-100 text-xs rounded-md gap-2 p-2 items-center mt-1">
        <CircleCheckBig className='text-green-500' />
         Agent processing Complete
        </div>} */}
      </CardContent>

      <CardFooter className="p-3 pt-0 flex flex-wrap gap-1.5">
        <div className='flex items-center gap-2'>
        <Button
          variant="outline"
          size="sm"
          className=" bg-violet-600 hover:bg-violet-700 text-white align-middle  flex-1 gap-1 text-[11px] h-8 px-2"
          // onClick={handleTranscribe}
        >
          <PlayIcon />
         <span className='flex items-center'>
           Play
        </span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="w-full gap-1 text-[11px] h-8"
          onClick={handleViewDetails}
        >
          <ExternalLink className="h-3 w-3 shrink-0" />
          <span className="truncate">View Details</span>
        </Button>
        </div>
       
        {/* <Button
          variant="outline"
          size="sm"
          className="flex-1 gap-1 text-[11px] h-8 px-2"
          onClick={handleTranscribe}
          disabled={isTranscribing || hasTranscription}
        >
          {isTranscribing ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="truncate">Processing...</span>
            </>
          ) : (
            <>
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate">{hasTranscription ? 'Transcribed' : 'Transcribe'}</span>
            </>
          )}
        </Button> */}

        {/* <Button
          variant="outline"
          size="sm"
          className="flex-1 gap-1 text-[11px] h-8 px-2"
          onClick={handleFetchDetails}
          disabled={isFetchingDetails}
        >
          {isFetchingDetails ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="truncate">Fetching...</span>
            </>
          ) : (
            <>
              <Download className="h-3 w-3 shrink-0" />
              <span className="truncate">Fetch Details</span>
            </>
          )}
        </Button> */}

      
      </CardFooter>
    </Card>
    
    </div>
  
  );
}
