import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function extractFileNameFromPath(filePath: string): string {
  // Remove the extension and path to get a clean name
  const name = filePath.split('\\').pop()?.split('/').pop() || '';
  const nameParts = name.split('.');

  // Remove the extension
  if (nameParts.length > 1) {
    nameParts.pop();
  }

  return nameParts.join('.').replace(/_/g, ' ');
}

export function getFileType(mimeType: string): string {
  if (mimeType.startsWith('audio/mpeg')) return 'MP3';
  if (mimeType.startsWith('audio/wav')) return 'WAV';
  if (mimeType.startsWith('audio/flac')) return 'FLAC';
  if (mimeType.startsWith('video/mp4')) return 'MP4';
  if (mimeType.startsWith('video/quicktime')) return 'MOV';
  return 'Unknown';
}

export function getMediaType(mimeType: string): string {
  if (mimeType.startsWith('audio/')) {
    // For audio, randomly assign 'music' or 'podcast'
    return Math.random() > 0.7 ? 'podcast' : 'music';
  }

  if (mimeType.startsWith('video/')) {
    // For video, randomly assign 'video', 'nature', or 'documentary'
    const randomVal = Math.random();
    if (randomVal < 0.33) return 'video';
    if (randomVal < 0.66) return 'nature';
    return 'documentary';
  }

  return 'music'; // Default to music
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffInMilliseconds = now.getTime() - date.getTime();

  // Convert to seconds
  const diffInSeconds = diffInMilliseconds / 1000;

  if (diffInSeconds < 60) {
    return 'Just now';
  }

  // Convert to minutes
  const diffInMinutes = diffInSeconds / 60;
  if (diffInMinutes < 60) {
    const minutes = Math.floor(diffInMinutes);
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  }

  // Convert to hours
  const diffInHours = diffInMinutes / 60;
  if (diffInHours < 24) {
    const hours = Math.floor(diffInHours);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }

  // Convert to days
  const diffInDays = diffInHours / 24;
  if (diffInDays < 7) {
    const days = Math.floor(diffInDays);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  }

  // If older than a week
  if (diffInDays < 30) {
    return `${Math.floor(diffInDays / 7)} weeks ago`;
  }

  if (diffInDays < 365) {
    return `${Math.floor(diffInDays / 30)} months ago`;
  }

  return `${Math.floor(diffInDays / 365)} years ago`;
}
