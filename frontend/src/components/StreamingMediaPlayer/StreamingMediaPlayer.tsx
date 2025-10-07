import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2, 
  VolumeX, 
  Repeat, 
  Shuffle,
  Maximize,
  Minimize
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface StreamingMediaPlayerProps {
  streamUrl: string;
  title?: string;
  mediaType?: 'audio' | 'video';
  className?: string;
  onClose?: () => void;
}

const StreamingMediaPlayer: React.FC<StreamingMediaPlayerProps> = ({ 
  streamUrl, 
  title = "Media Stream",
  mediaType = 'audio',
  className,
  onClose 
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [sliderValue, setSliderValue] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const currentMediaRef = mediaType === 'video' ? videoRef : audioRef;

  useEffect(() => {
    const mediaElement = currentMediaRef.current;
    if (mediaElement) {
      mediaElement.volume = volume;
      
      // Add debugging logs
      console.log('Setting up media element with URL:', streamUrl);
      console.log('Media type:', mediaType);
      
      // Set preload to auto for instant playback
      mediaElement.preload = 'auto';
      
      // Try to load the media immediately
      mediaElement.load();
    }
  }, [volume, currentMediaRef, streamUrl, mediaType]);

  // Update slider value when currentTime changes (but not when seeking)
  useEffect(() => {
    if (!isSeeking) {
      setSliderValue(currentTime);
    }
  }, [currentTime, isSeeking]);

  const formatTime = (time: number) => {
    if (time && !isNaN(time)) {
      const minutes = Math.floor(time / 60);
      const seconds = Math.floor(time % 60);
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
    return '0:00';
  };

  const handlePlayPause = () => {
    const mediaElement = currentMediaRef.current;
    if (mediaElement) {
      if (isPlaying) {
        mediaElement.pause();
        setIsPlaying(false);
      } else {
        console.log('Attempting to play media from:', streamUrl);
        const playPromise = mediaElement.play();
        
        if (playPromise !== undefined) {
          playPromise.then(() => {
            console.log('Playback started successfully');
            setIsPlaying(true);
          }).catch((err) => {
            console.error('Playback failed:', err);
            setError(`Failed to play media: ${err.message}`);
            setIsLoading(false);
          });
        }
      }
    }
  };

  const handleTimeUpdate = () => {
    const mediaElement = currentMediaRef.current;
    if (mediaElement && !isSeeking) {
      setCurrentTime(mediaElement.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    const mediaElement = currentMediaRef.current;
    if (mediaElement) {
      console.log('Media metadata loaded successfully');
      console.log('Duration:', mediaElement.duration);
      setDuration(mediaElement.duration);
      setIsLoading(false);
      setError(null);
    }
  };

  const handleCanPlay = () => {
    console.log('Media can play - ready for instant playback');
    setIsLoading(false);
    setError(null);
    setIsReady(true);
  };

  const handleCanPlayThrough = () => {
    console.log('Media can play through - fully buffered');
    setIsReady(true);
  };

  // Handle slider drag - only update visual position
  const handleSliderChange = (values: number[]) => {
    const newTime = values[0];
    setIsSeeking(true);
    setSliderValue(newTime);
    console.log('Slider moved to:', newTime);
  };

  // Handle actual seeking when user releases slider
  const handleSliderCommit = (values: number[]) => {
    const seekTime = values[0];
    console.log('Committing seek to time:', seekTime);
    
    const mediaElement = currentMediaRef.current;
    if (mediaElement && mediaElement.duration) {
      // Ensure the seek time is within valid range
      const clampedTime = Math.max(0, Math.min(seekTime, mediaElement.duration));
      
      try {
        mediaElement.currentTime = clampedTime;
        setCurrentTime(clampedTime);
        console.log('Successfully seeked to:', clampedTime);
      } catch (error) {
        console.error('Error seeking:', error);
      }
    }
    
    // Reset seeking state after a short delay
    setTimeout(() => {
      setIsSeeking(false);
    }, 100);
  };

  const handleVolumeChange = (values: number[]) => {
    const newVolume = values[0];
    setVolume(newVolume);
    
    const mediaElement = currentMediaRef.current;
    if (mediaElement) {
      mediaElement.volume = newVolume;
    }
    
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    const mediaElement = currentMediaRef.current;
    if (mediaElement) {
      if (isMuted) {
        mediaElement.volume = volume || 0.7;
        setIsMuted(false);
      } else {
        mediaElement.volume = 0;
        setIsMuted(true);
      }
    }
  };

  const toggleFullscreen = () => {
    if (mediaType === 'video' && containerRef.current) {
      if (!isFullscreen) {
        containerRef.current.requestFullscreen?.();
        setIsFullscreen(true);
      } else {
        document.exitFullscreen?.();
        setIsFullscreen(false);
      }
    }
  };

  const handleLoadStart = () => {
    console.log('Media load started');
    setIsLoading(true);
    setError(null);
    setIsReady(false);
  };

  const handleError = (event: React.SyntheticEvent<HTMLMediaElement, Event>) => {
    const mediaElement = currentMediaRef.current;
    console.error('Media error occurred:', event);
    console.error('Media element error:', mediaElement?.error);
    
    let errorMessage = 'Failed to load media stream';
    
    if (mediaElement?.error) {
      switch (mediaElement.error.code) {
        case MediaError.MEDIA_ERR_ABORTED:
          errorMessage = 'Media loading was aborted';
          break;
        case MediaError.MEDIA_ERR_NETWORK:
          errorMessage = 'Network error occurred while loading media';
          break;
        case MediaError.MEDIA_ERR_DECODE:
          errorMessage = 'Media format not supported or corrupted';
          break;
        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
          errorMessage = 'Media source not supported. The API endpoint may not support direct streaming.';
          break;
        default:
          errorMessage = `Media error: ${mediaElement.error.message || 'Unknown error'}`;
      }
    }
    
    setError(errorMessage);
    setIsLoading(false);
    setIsReady(false);
  };

  const handlePlay = () => {
    console.log('Media started playing');
    setIsPlaying(true);
  };

  const handlePause = () => {
    console.log('Media paused');
    setIsPlaying(false);
  };

  const handleWaiting = () => {
    console.log('Media is buffering...');
    setIsLoading(true);
  };

  const handlePlaying = () => {
    console.log('Media is playing smoothly');
    setIsLoading(false);
  };

  return (
    <div 
      ref={containerRef}
      className={cn('bg-background border border-border rounded-lg overflow-hidden', className)}
    >
      {/* Media Element */}
      <div className="relative">
        {mediaType === 'video' ? (
          <div className=" h-[350px] w-[100%] relative bg-black aspect-video">
            <video 
              ref={videoRef}
              src={streamUrl}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onLoadStart={handleLoadStart}
              onError={handleError}
              onCanPlay={handleCanPlay}
              onCanPlayThrough={handleCanPlayThrough}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={() => setIsPlaying(false)}
              onWaiting={handleWaiting}
              onPlaying={handlePlaying}
              onSeeked={() => console.log('Video seeked successfully')}
              onSeeking={() => console.log('Video seeking...')}
              className="w-full h-full"
              crossOrigin="anonymous"
              preload="auto"
            />
            {isLoading && !error && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <div className="text-white">
                  {isReady ? 'Starting playback...' : 'Loading stream...'}
                </div>
              </div>
            )}
            {error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 p-4">
                <div className="text-red-400 text-center text-sm">{error}</div>
                <div className="text-gray-400 text-xs mt-2 text-center">
                  The API endpoint may require authentication or special headers for direct streaming.
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="h-[350px] w-[100%] bg-gradient-to-r from-primary/10 to-primary/20 p-8">
            <audio 
              ref={audioRef}
              src={streamUrl}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onLoadStart={handleLoadStart}
              onError={handleError}
              onCanPlay={handleCanPlay}
              onCanPlayThrough={handleCanPlayThrough}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={() => setIsPlaying(false)}
              onWaiting={handleWaiting}
              onPlaying={handlePlaying}
              onSeeked={() => console.log('Audio seeked successfully')}
              onSeeking={() => console.log('Audio seeking...')}
              crossOrigin="anonymous"
              preload="auto"
            />
            <div className="flex items-center justify-center">
              <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center">
                <Volume2 className="h-16 w-16 text-primary" />
              </div>
            </div>
            {isLoading && !error && (
              <div className="text-center mt-4">
                <div className="text-muted-foreground">
                  {isReady ? 'Starting playback...' : 'Loading stream...'}
                </div>
              </div>
            )}
            {error && (
              <div className="text-center mt-4 px-4">
                <div className="text-red-500 text-sm">{error}</div>
                <div className="text-muted-foreground text-xs mt-2">
                  The API endpoint may require authentication or special headers for direct streaming.
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-4 bg-background">
        <div className="mb-4">
          <h3 className="font-medium text-lg">{title}</h3>
          <p className="text-sm text-muted-foreground">
            Streaming {mediaType} • {isReady ? 'Ready for instant playback' : 'Buffering...'}
          </p>
          {error && (
            <p className="text-xs text-red-500 mt-1">
              Debug: Check browser console for detailed error information
            </p>
          )}
        </div>

        {/* Progress Bar */}
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs text-muted-foreground w-12">
            {formatTime(isSeeking ? sliderValue : currentTime)}
          </span>
          <Slider
            value={[isSeeking ? sliderValue : currentTime]}
            max={duration || 100}
            step={0.1}
            onValueChange={handleSliderChange}
            onValueCommit={handleSliderCommit}
            className="flex-1"
            disabled={!isReady || !!error}
          />
          <span className="text-xs text-muted-foreground w-12">
            {formatTime(duration)}
          </span>
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" disabled>
              <Shuffle className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" disabled>
              <SkipBack className="h-5 w-5" />
            </Button>
            <Button 
              onClick={handlePlayPause}
              variant="default"
              size="icon"
              className="h-10 w-10 rounded-full"
              disabled={!isReady && !error}
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </Button>
            <Button variant="ghost" size="icon" disabled>
              <SkipForward className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" disabled>
              <Repeat className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {mediaType === 'video' && (
              <Button variant="ghost" size="icon" onClick={toggleFullscreen}>
                {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={toggleMute}>
              {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
            <Slider
              value={[isMuted ? 0 : volume]}
              max={1}
              step={0.01}
              onValueChange={handleVolumeChange}
              className="w-24"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StreamingMediaPlayer;
