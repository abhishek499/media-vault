'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAppSelector } from '@/lib/redux/hooks';
import { ApiFile } from '@/lib/services/api';
import { Button } from '@/components/ui/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from '@/components/ui/tabs';
import { Badge } from "@/components/ui/badge";
import {
  FileAudio,
  FileVideo,
  Clock,
  Calendar,
  HardDrive,
  FileText,
  Share,
  Bookmark,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Loader2,
  FileIcon,
  Play as PlayIcon,
  Info,
  ListMusic,
  Upload,
  File as FileDocument,
  ChevronLeft,
  Drum,
  Music,
  Guitar,
  Piano,
  Mic,
  Speaker,
  Headphones,
  Activity,
  Users,
  User
} from 'lucide-react';
import { formatFileSize } from '@/lib/utils';
import { toast } from 'sonner';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@radix-ui/react-accordion';


import { ChevronDown, Tag } from "lucide-react";
import StreamingMediaPlayer from '@/components/StreamingMediaPlayer/StreamingMediaPlayer';


const DetailsPage=({ params }: { params: Promise<{ id: string }> })=> {
  const { id } = React.use(params);
  const router = useRouter();
  const [file, setFile] = useState<ApiFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Find the file directly from the Redux store
  const mediaItems = useAppSelector((state) => state.media.items);

  useEffect(() => {
    const foundFile = mediaItems.find(item => item.id === id);
  console.log(foundFile)
    if (foundFile) {
      // Convert MediaItem to ApiFile format
      const apiFile: ApiFile = {
        AISummary:foundFile?.AISummary||"---",
        _id: {},
        fileName: foundFile.title,
        fileFormat: typeof foundFile.fileFormat === 'string' ? foundFile.fileFormat : 'unknown',
        fileSource: null,
        fileSize: foundFile.sizeInBytes,
        transcription: foundFile.transcription || '',
        duration: foundFile.duration || 0,
        file_url: foundFile.fileUrl,
        created_at: new Date().toISOString(), // We don't have this info in MediaItem
        updated_at: new Date().toISOString(),
        id: foundFile.id,
        instrument_analysis:foundFile?.instrument_analysis,
        
        parameters: {
          songs: (foundFile.parameters?.songs || []).map((song: {
            access?: { language?: string | null };
            administrative?: { file_name?: string; date_uploaded?: string };
            descriptive?: {
              file_name?: string;
              title?: string;
              genre?: string;
              description?: string;
              tags?: string[];
              author?: string;
              performers?: string[];
              lyrics?: string;
              duration?: string;
            };
          }) => ({
            access: {
              language: song.access?.language ?? null,
            },
            administrative: {
              file_name: song.administrative?.file_name ?? 'Unknown',
              date_uploaded: song.administrative?.date_uploaded ?? new Date().toISOString(),
            },
            descriptive: {
              file_name: song.descriptive?.file_name ?? song.administrative?.file_name ?? 'Unknown',
              title: song.descriptive?.title ?? '',
              genre: song.descriptive?.genre ?? '',
              description: song.descriptive?.description ?? '',
              tags: Array.isArray(song.descriptive?.tags) ? song.descriptive.tags : [],
              author: song.descriptive?.author ?? '',
              performers: Array.isArray(song.descriptive?.performers) ? song.descriptive.performers.length > 0 : false,
              lyrics: song.descriptive?.lyrics ?? '',
              duration: typeof song.descriptive?.duration === 'string'
                ? song.descriptive.duration
                : (song.descriptive?.duration !== undefined && song.descriptive?.duration !== null)
                  ? String(song.descriptive.duration)
                  : '0',
              // Add other required fields with defaults if needed
            }
          })),
         
        },
      };

      setFile(apiFile);
      setLoading(false);
    } else {
      setError('File not found');
      setLoading(false);
    }
  }, [id, mediaItems]);

  const isAudio = file?.fileFormat.includes('audio');
  const isVideo = file?.fileFormat.includes('video');

  // Format the duration (e.g., "7:15")
  // const formatDuration = (seconds: number): string => {
  //   if (!isFinite(seconds) || seconds < 0) return '0:00';
  //   const minutes = Math.floor(seconds / 60);
  //   const remainingSeconds = Math.floor(seconds % 60);
  //   return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  // };
  function formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
  // Format the upload date
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMilliseconds = now.getTime() - date.getTime();
    const diffInDays = diffInMilliseconds / (1000 * 60 * 60 * 24);

    if (diffInDays < 365) {
      return 'Less than 1 year ago';
    } else {
      const years = Math.floor(diffInDays / 365);
      return `Over ${years} ${years === 1 ? 'year' : 'years'} ago`;
    }
  };

  // Handle media playback
  const togglePlayPause = () => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;

    if (!mediaElement) return;

    if (isPlaying) {
      mediaElement.pause();
    } else {
      mediaElement.play().catch(err => {
        console.error('Error playing media:', err);
        toast.error('Failed to play media');
      });
    }

    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = (e: React.SyntheticEvent<HTMLAudioElement | HTMLVideoElement>) => {
    setCurrentTime(e.currentTarget.currentTime);
  };

  const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLAudioElement | HTMLVideoElement>) => {
    setDuration(e.currentTarget.duration);
  };

  const toggleMute = () => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;

    if (!mediaElement) return;

    mediaElement.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;

    if (!mediaElement) return;

    const time = parseFloat(e.target.value);
    mediaElement.currentTime = time;
    setCurrentTime(time);
  };

  const getDummyDuration = (index: number) => {
    // Create varied but realistic song durations
    const durations = ["0:00"]
    return durations[index % durations.length]
  }

  // Function to get appropriate icon for each instrument
  const getInstrumentIcon = (instrumentName: string) => {
    const name = instrumentName.toLowerCase();
    
    if (name.includes('drum') || name.includes('percussion')) {
      return <Drum className="w-6 h-6" />;
    } else if (name.includes('guitar') || name.includes('string')) {
      return <Guitar className="w-6 h-6" />;
    } else if (name.includes('piano') || name.includes('keyboard')) {
      return <Piano className="w-6 h-6" />;
    } else if (name.includes('vocal') || name.includes('voice')) {
      return <Mic className="w-6 h-6" />;
    } else if (name.includes('bass')) {
      return <Speaker className="w-6 h-6" />;
    } else if (name.includes('music')) {
      return <Music className="w-6 h-6" />;
    } else {
      return <Activity className="w-6 h-6" />;
    }
  };

  // Function to get appropriate color scheme for each instrument
  const getInstrumentColors = (index: number) => {
    const colorSchemes = [
      { bg: 'bg-purple-100', border: 'border-purple-200', text: 'text-purple-800', icon: 'text-purple-600' },
      { bg: 'bg-blue-100', border: 'border-blue-200', text: 'text-blue-800', icon: 'text-blue-600' },
      { bg: 'bg-green-100', border: 'border-green-200', text: 'text-green-800', icon: 'text-green-600' },
      { bg: 'bg-orange-100', border: 'border-orange-200', text: 'text-orange-800', icon: 'text-orange-600' },
      { bg: 'bg-pink-100', border: 'border-pink-200', text: 'text-pink-800', icon: 'text-pink-600' },
      { bg: 'bg-indigo-100', border: 'border-indigo-200', text: 'text-indigo-800', icon: 'text-indigo-600' },
      { bg: 'bg-red-100', border: 'border-red-200', text: 'text-red-800', icon: 'text-red-600' },
    ];
    
    return colorSchemes[index % colorSchemes.length];
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen py-20">
        <Loader2 className="h-12 w-12 text-violet-600 animate-spin mb-4" />
        <h3 className="text-xl font-poppins font-medium">Loading file details...</h3>
      </div>
    );
  }

  if (error || !file) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen py-20">
        <div className="p-4 bg-red-100 rounded-lg text-red-600 mb-4">
          <p>{error || 'File not found'}</p>
        </div>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  // Get file format display
  const getFileFormat = () => {
    if (file.fileFormat.includes('/')) {
      return file.fileFormat.split('/')[1].toUpperCase();
    }
    return file.fileFormat.toUpperCase();
  };

  // Get file type display
  const getFileType = () => {
    if (file.fileFormat.includes('audio')) {
      return 'Audio';
    } else if (file.fileFormat.includes('video')) {
      return 'Video';
    } else {
      return 'Unknown';
    }
  };

  console.log(file)
  return (
    <div className="">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
        <Button variant="link" onClick={() => router.back()} className="flex items-center gap-2 text-sm">
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>
        <h1 className="text-2xl font-poppins underline font-semibold text-gray-800">{file.fileName}</h1>
        </div>
        

        <div className="flex gap-2">
          <Button variant="outline" className="gap-1.5 text-sm">
            <Share className="h-4 w-4" />
            Share
          </Button>
          <Button variant="outline" className="gap-1.5 text-sm">
            <Bookmark className="h-4 w-4" />
            Add to Playlist
          </Button>
        </div>
      </div>

      <div className="bg-gray-50 rounded-lg p-5 shadow-sm border border-gray-100">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Media Player */}
          <div className="lg:col-span-2">
          <StreamingMediaPlayer
              streamUrl={`https://backend.mediavault.datacurve.io/file/stream/${file.id}`}
              title={file.fileName}
              mediaType={file.fileFormat.startsWith('audio/')||["WAV"].includes(file.fileFormat)? 'audio' : 'video'}
              className="mb-6"
            />
          </div>
       
          {/* Metadata Panel */}
          <div className="space-y-5">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid grid-cols-4 mb-4 bg-gray-100 p-1 rounded-lg">
                <TabsTrigger value="overview" className="flex items-center gap-1 text-sm data-[state=active]:bg-white data-[state=active]:text-violet-700">
                  <Info className="h-4 w-4" />
                  <span>Overview</span>
                </TabsTrigger>
                <TabsTrigger value="metadata" className="flex items-center gap-1 text-sm data-[state=active]:bg-white data-[state=active]:text-violet-700">
                  <FileDocument className="h-4 w-4" />
                  <span>Metadata</span>
                </TabsTrigger>
                {file.transcription && (
                  <TabsTrigger value="lyrics" className="flex items-center gap-1 text-sm data-[state=active]:bg-white data-[state=active]:text-violet-700">
                    <ListMusic className="h-4 w-4" />
                    <span>Lyrics</span>
                  </TabsTrigger>
                )}
                 <TabsTrigger value="instruments" className="flex items-center gap-1 text-sm data-[state=active]:bg-white data-[state=active]:text-violet-700">
                  <Drum  className="h-4 w-4" />
                  <span>Instruments</span>
                </TabsTrigger>
                 {/* <TabsTrigger value="summary" className="flex items-center gap-1 text-sm data-[state=active]:bg-white data-[state=active]:text-violet-700">
                  <Drum  className="h-4 w-4" />
                  <span>Summary</span>
                </TabsTrigger> */}
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className='h-[470px] overflow-y-auto pr-2 custom-scrollbar'>

                
                <div className="bg-white p-5 rounded-lg border border-gray-100">
                  <h2 className="text-base font-semibold mb-3 text-gray-800">File Information</h2>
                  <div className="grid grid-cols-1 gap-y-4">
                  <div className="space-y-1 py-4">
                      <p className="text-xs text-gray-500">Title</p>
                      <p className="font-medium text-gray-800">{file.fileName}</p>
                    </div>
                  </div>

                 
                  <div className="grid grid-cols-1 gap-y-4">
                 
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">Type</p>
                      <p className="font-medium text-gray-800">{getFileType()}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">Format</p>
                      <p className="font-medium text-gray-800">{getFileFormat()}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">Duration</p>
                      <p className="font-medium text-gray-800">{formatDuration(file.duration ?? 0)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">Size</p>
                      <p className="font-medium text-gray-800">{formatFileSize(file.fileSize)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">No. of songs</p>
                      <p className="font-medium text-gray-800">{file?.parameters?.songs?.length||0}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">Upload Date</p>
                      <p className="font-medium text-gray-800">{formatDate(file.created_at)}</p>
                    </div>
                      <div className="space-y-1">
                      <p className="text-xs text-gray-500">AI Summary</p>
                      <p className="font-medium text-gray-800">{file.AISummary||"---"}</p>
                    </div>
                  
                  </div>
                </div>

                {/* Description */}
               
                </div>
              </TabsContent>

            
              <TabsContent value="metadata" className="mt-4 space-y-4">
          <div className='h-[470px] overflow-y-auto pr-2 custom-scrollbar'>
            <h2 className="text-xl font-semibold mb-4">File Metadata</h2>

            <div className="rounded-lg border p-4">
              <h3 className="text-lg font-medium mb-4">Songs in this File</h3>
              <div className="space-y-2">
              {file?.parameters?.songs?.map((song, index) => (
  <Accordion 
    type="single" 
    collapsible 
    className="w-full space-y-2" 
    key={index}
    defaultValue={index === 0 ? `song-${index}` : undefined} // First item open by default
  >
    <AccordionItem 
      value={`song-${index}`} 
      className="w-full border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 bg-white"
    >
      <AccordionTrigger className="w-full px-4 py-3 hover:bg-gray-50/50 transition-colors duration-200 group [&[data-state=open]]:bg-gray-50">
        <div className="flex justify-between items-center w-full">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 bg-purple-100 rounded-full">
              <Music className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-left">
              <div className="text-sm font-medium text-gray-900">{song?.descriptive?.title ||song?.administrative?.file_name|| 'Untitled'}</div>
              {song?.descriptive?.genre && (
                <div className="text-xs text-gray-500 mt-0.5">{song?.descriptive?.genre}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {(
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                {/* {getDummyDuration(index)} */}
                {song?.descriptive?.duration ? song.descriptive.duration : '0:00'}
              </div>
            )}
            <ChevronDown className="w-4 h-4 text-gray-500 transition-transform duration-200 group-data-[state=open]:rotate-180" />
          </div>
        </div>
      </AccordionTrigger>
      
      <AccordionContent className="px-4 pb-4 pt-2">
        <div className="space-y-4 border-t border-gray-100 pt-4">
          {song?.descriptive?.description && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <div className="w-1 h-4 bg-purple-500 rounded-full"></div>
                Description
              </h4>
              <p className="text-sm text-gray-700 leading-relaxed pl-3">{song?.descriptive?.description}</p>
            </div>
          )}

        

          {/* {song?.access_discovery?.language && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                Language
              </h4>
              <p className="text-sm text-gray-700 pl-3">{song?.access_discovery?.language}</p>
            </div>
          )} */}

                      {song?.descriptive?.author && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <User className="w-3 h-3 text-gray-600" />
                            Author
                          </h4>
                          <p className="text-sm text-gray-700 pl-5">{song?.descriptive?.author}</p>
                        </div>
                      )}

                      {song?.descriptive?.performers && Array.isArray(song?.descriptive?.performers) && song?.descriptive?.performers?.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <Users className="w-3 h-3 text-gray-600" />
                            Performers
                          </h4>
                          <div className="flex flex-wrap gap-2 pl-5">
                            {song?.descriptive?.performers?.map((performer, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-100 to-indigo-100 px-3 py-1 text-xs font-medium text-blue-800 border border-blue-200/50 hover:shadow-sm transition-shadow duration-200"
                              >
                                <Mic className="w-3 h-3" />
                                {performer || ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {song?.descriptive?.tags && Array.isArray(song?.descriptive?.tags) && song?.descriptive?.tags?.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <Tag className="w-3 h-3 text-gray-600" />
                            Tags
                          </h4>
                          <div className="flex flex-wrap gap-2 pl-5">
                            {song?.descriptive?.tags?.map((tag, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center rounded-full bg-gradient-to-r from-purple-100 to-blue-100 px-3 py-1 text-xs font-medium text-purple-800 border border-purple-200/50 hover:shadow-sm transition-shadow duration-200"
                              >
                                {tag || ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {song?.access?.language && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                            Language
                          </h4>
                          <p className="text-sm text-gray-700 pl-3">{song?.access?.language}</p>
                        </div>
                      )}

          {song?.descriptive?.lyrics && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <div className="w-1 h-4 bg-green-500 rounded-full"></div>
                Lyrics
              </h4>
              <div className="whitespace-pre-line text-sm text-gray-700 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-3 bg-gray-50/30 ml-3 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
                {song?.descriptive?.lyrics}
              </div>
            </div>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
))}
              </div>
            </div>
          </div>
        </TabsContent>
              {file.transcription && (
                <TabsContent value="lyrics" className="space-y-4">
                  <div className="bg-white p-5 rounded-lg border border-gray-100">
                    <div className="flex items-center gap-2 mb-3">
                      <ListMusic className="h-5 w-5 text-violet-500" />
                      <h2 className="text-base font-semibold text-gray-800">Transcription</h2>
                    </div>

                    <div className="max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                      <pre className="whitespace-pre-line font-inter text-gray-700 leading-relaxed text-sm">
                        {file.transcription}
                      </pre>
                    </div>
                  </div>
                </TabsContent>
              )}
               <TabsContent value="instruments" className="space-y-4">
                <div className='h-[470px] overflow-y-auto pr-2 custom-scrollbar'>
                  <div className="flex items-center gap-2 mb-6">
                    <Music className="w-5 h-5 text-purple-600" />
                    <h2 className="text-xl font-semibold text-gray-800">Instruments Detected</h2>
                  </div>
                  
                  {/* Check if instruments exist */}
                  {file?.instrument_analysis?.instruments?.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-1 gap-4">
                      {file.instrument_analysis.instruments.map((instrument, index) => {
                        const colors = getInstrumentColors(index);
                        return (
                          <div 
                            key={index} 
                            className={`relative group p-4 ${colors.bg} ${colors.border} border-2 rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer`}
                          >
                            {/* Icon and Title */}
                            <div className="flex items-center gap-3 mb-3">
                              <div className={`p-2 bg-white rounded-lg ${colors.icon} shadow-sm`}>
                                {getInstrumentIcon(instrument.name)}
                              </div>
                              <div className="flex-1">
                                <h3 className={`font-semibold text-lg ${colors.text} capitalize`}>
                                  {instrument.name}
                                </h3>
                              </div>
                            </div>
                            
                            {/* Duration Info */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Clock className={`w-4 h-4 ${colors.icon}`} />
                                <span className={`text-sm font-medium ${colors.text}`}>
                                  Duration
                                </span>
                              </div>
                              <div className={`px-3 py-1 bg-white rounded-full ${colors.text} text-sm font-bold shadow-sm`}>
                                {instrument.duration}s
                              </div>
                            </div>
                            
                            {/* Hover Effect Indicator */}
                            <div className={`absolute top-2 right-2 w-2 h-2 ${colors.bg.replace('100', '400')} rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* No instruments found state */
                    <div className="flex flex-col items-center justify-center py-12 text-gray-500">
                      <Music className="w-12 h-12 text-gray-300 mb-4" />
                      <h3 className="text-lg font-medium text-gray-600 mb-2">No Instruments Detected</h3>
                      <p className="text-sm text-gray-500 text-center max-w-md">
                        This audio file doesn't have instrument analysis data available, or no instruments were detected during processing.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>
                <TabsContent value="summary" className="space-y-4">
              
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DetailsPage;