'use client';

import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import { pauseMedia, resumeMedia, setCurrentTime, setDuration, stopMedia } from '@/lib/redux/slices/playerSlice';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { formatDuration } from '@/lib/utils';
import { PlayIcon, PauseIcon, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

export function MediaPlayer() {
  const dispatch = useAppDispatch();
  const { isPlaying, currentMedia, volume, currentTime, duration } = useAppSelector((state) => state.player);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isAudio = currentMedia && ['MP3', 'WAV', 'FLAC'].includes(currentMedia.fileFormat);
  const isVideo = currentMedia && ['MP4', 'MOV'].includes(currentMedia.fileFormat);

  useEffect(() => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;

    if (!mediaElement || !currentMedia) return;

    if (isPlaying) {
      mediaElement.play().catch(() => {
        // Auto-play might be blocked
        dispatch(pauseMedia());
      });
    } else {
      mediaElement.pause();
    }
  }, [isPlaying, currentMedia, isAudio, isVideo, dispatch]);

  useEffect(() => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;
    if (!mediaElement) return;

    mediaElement.volume = isMuted ? 0 : volume;
  }, [volume, isMuted, isAudio, isVideo]);

  const handlePlayPause = () => {
    if (isPlaying) {
      dispatch(pauseMedia());
    } else {
      dispatch(resumeMedia());
    }
  };

  const handleTimeUpdate = (e: React.SyntheticEvent<HTMLAudioElement | HTMLVideoElement>) => {
    const currentTimeValue = e.currentTarget.currentTime;
    dispatch(setCurrentTime(currentTimeValue));
  };

  const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLAudioElement | HTMLVideoElement>) => {
    const durationValue = e.currentTarget.duration;
    dispatch(setDuration(durationValue));
  };

  const handleVolumeToggle = () => {
    setIsMuted(!isMuted);
  };

  const handleSeek = (value: number[]) => {
    const mediaElement = isAudio ? audioRef.current : videoRef.current;
    if (!mediaElement) return;

    const newTime = value[0];
    mediaElement.currentTime = newTime;
    dispatch(setCurrentTime(newTime));
  };

  if (!currentMedia) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-background border-t p-3 z-10">
      <div className="container flex items-center">
        <div className="flex items-center w-1/4">
          <div className="h-12 w-12 bg-gray-100 rounded overflow-hidden mr-3 flex-shrink-0">
            {currentMedia.thumbnailUrl ? (
              <Image
                src={currentMedia.thumbnailUrl}
                alt={currentMedia.title}
                width={48}
                height={48}
                className="object-cover h-full w-full"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center bg-gray-200">
                <span className="text-xs text-gray-500">No image</span>
              </div>
            )}
          </div>
          <div>
            <h4 className="font-medium text-sm line-clamp-1">{currentMedia.title}</h4>
            <p className="text-xs text-muted-foreground">{currentMedia.type}</p>
          </div>
        </div>

        <div className="flex-1 mx-4">
          <div className="flex items-center justify-center space-x-4">
            <Button variant="ghost" size="icon" className="text-muted-foreground">
              <SkipBack className="h-5 w-5" />
            </Button>
            <Button
              onClick={handlePlayPause}
              variant="outline"
              size="icon"
              className="h-10 w-10 rounded-full border-2"
            >
              {isPlaying ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5 ml-0.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="text-muted-foreground">
              <SkipForward className="h-5 w-5" />
            </Button>
          </div>

          <div className="flex items-center mt-1">
            <span className="text-xs w-10 text-right">{formatDuration(currentTime)}</span>
            <div className="mx-2 flex-1">
              <Slider
                value={[currentTime]}
                max={duration || 100}
                step={0.1}
                onValueChange={handleSeek}
                className="cursor-pointer"
              />
            </div>
            <span className="text-xs w-10">{formatDuration(duration)}</span>
          </div>
        </div>

        <div className="w-1/6 flex items-center justify-end">
          <Button variant="ghost" size="icon" onClick={handleVolumeToggle}>
            {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </Button>
          <div className="w-24 ml-2">
            <Slider
              value={[isMuted ? 0 : volume * 100]}
              max={100}
              step={1}
              onValueChange={(value) => {
                setIsMuted(value[0] === 0);
                dispatch({ type: 'player/setVolume', payload: value[0] / 100 });
              }}
            />
          </div>
        </div>
      </div>

      {/* Hidden audio and video elements */}
      {isAudio && (
        <audio
          ref={audioRef}
          src={currentMedia.fileUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => dispatch(stopMedia())}
          className="hidden"
        />
      )}

      {isVideo && (
        <video
          ref={videoRef}
          src={currentMedia.fileUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => dispatch(stopMedia())}
          className="hidden"
        />
      )}
    </div>
  );
}
