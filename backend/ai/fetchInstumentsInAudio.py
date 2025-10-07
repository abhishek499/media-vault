import requests
import torchaudio
from pydub import AudioSegment
import tempfile
import torch
import numpy as np
from panns_inference import config
from panns_inference.models import Cnn14
from collections import defaultdict
import os
import json
from typing import Dict, Optional
from urllib.parse import urlparse
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Define musical instruments from PANNs labels
MUSICAL_INSTRUMENTS = {
    # String instruments
    'Acoustic guitar', 'Electric guitar', 'Bass guitar', 'Guitar', 'Banjo', 'Mandolin',
    'Harp', 'Violin, fiddle', 'Viola', 'Cello', 'Double bass', 'Pizzicato',
    'Bowed string instrument', 'Plucked string instrument',
    
    # Piano and keyboards
    'Piano', 'Electric piano', 'Harpsichord', 'Organ', 'Hammond organ',
    'Keyboard (musical)', 'Synthesizer',
    
    # Wind instruments
    'Flute', 'Saxophone', 'Clarinet', 'Trumpet', 'Trombone', 'French horn',
    'Oboe', 'Bassoon', 'Harmonica', 'Bagpipes', 'Accordion', 'Harmonica',
    'Wind instrument, woodwind instrument', 'Brass instrument',
    
    # Percussion
    'Drum kit', 'Drum', 'Snare drum', 'Bass drum', 'Timpani', 'Tabla',
    'Cymbal', 'Hi-hat', 'Wood block', 'Tambourine', 'Maraca', 'Gong',
    'Xylophone', 'Glockenspiel', 'Marimba, xylophone', 'Vibraphone',
    'Bell', 'Chime', 'Percussion',
    
    # Other instruments
    'Ukulele', 'Sitar', 'Theremin', 'Musical instrument',
    'Plucked string instrument', 'Bowed string instrument'
}


class AudioTagging:
    def __init__(self, checkpoint_path=None, device=None):
        self.device = torch.device(device) if device else torch.device("cuda" if torch.cuda.is_available() else "cpu")

        if checkpoint_path is None:
            raise Exception("You must pass the path to a local model checkpoint.")

        # Load checkpoint with weights_only=False
        checkpoint = torch.load(checkpoint_path, map_location=self.device, weights_only=False)

        self.labels = config.labels
        self.model = Cnn14(
            sample_rate=32000,
            window_size=1024,
            hop_size=320,
            mel_bins=64,
            fmin=50,
            fmax=14000,
            classes_num=config.classes_num
        )

        self.model.load_state_dict(checkpoint["model"])
        self.model.to(self.device)
        self.model.eval()

    def infer(self, waveform: np.ndarray, sample_rate: int):
        waveform = torch.Tensor(waveform).to(self.device)

        with torch.no_grad():
            output_dict = self.model(waveform[None, ...])
            output = output_dict["clipwise_output"].data.cpu().numpy()[0]

        result = {
            "labels": self.labels,
            "scores": output
        }
        return result


class AudioInstrumentProcessor:
    _instance = None
    _model_loaded = False

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(AudioInstrumentProcessor, cls).__new__(cls)
        return cls._instance

    def __init__(self):
        if not self._model_loaded:
            self._load_model()

    def _load_model(self):
        """Load the model (singleton pattern to avoid reloading)"""
        try:
            torch.serialization.add_safe_globals([np.core.multiarray._reconstruct])
            checkpoint_path = "panns_data/Cnn14_mAP=0.431.pth"  # Default path
            self.tagger = AudioTagging(checkpoint_path=checkpoint_path)
            self._model_loaded = True
            logger.info(f"Model loaded successfully on device: {self.tagger.device}")
        except Exception as e:
            logger.error(f"Failed to load model: {str(e)}")
            raise

    def is_musical_instrument(self, label: str) -> bool:
        """Check if a label represents a musical instrument"""
        return label in MUSICAL_INSTRUMENTS

    def download_audio(self, url: str) -> str:
        """Download audio from URL"""
        try:
            logger.info(f"Downloading audio from: {url}")
            
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            
            response = requests.get(url, headers=headers, stream=True, timeout=30)
            response.raise_for_status()
            
            # Determine file extension
            parsed_url = urlparse(url)
            file_extension = os.path.splitext(parsed_url.path)[1]
            
            if not file_extension:
                content_type = response.headers.get('content-type', '')
                if 'mp3' in content_type:
                    file_extension = '.mp3'
                elif 'wav' in content_type:
                    file_extension = '.wav'
                elif 'flac' in content_type:
                    file_extension = '.flac'
                else:
                    file_extension = '.mp3'
            
            # Save to temporary file
            temp_file = tempfile.NamedTemporaryFile(suffix=file_extension, delete=False)
            
            for chunk in response.iter_content(chunk_size=8192):
                if chunk:
                    temp_file.write(chunk)
            
            temp_file.close()
            return temp_file.name
            
        except Exception as e:
            logger.error(f"Error downloading audio: {str(e)}")
            raise

    def convert_to_wav(self, audio_path: str) -> str:
        """Convert audio to WAV format if needed"""
        if audio_path.lower().endswith('.wav'):
            return audio_path
        
        try:
            audio = AudioSegment.from_file(audio_path)
            wav_file = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
            audio.export(wav_file.name, format="wav")
            wav_file.close()
            
            # Clean up original file
            os.unlink(audio_path)
            return wav_file.name
            
        except Exception as e:
            logger.error(f"Error converting audio: {str(e)}")
            raise

    def process_audio(self, url: str, confidence_threshold: float = 0.5) -> Dict:
        """Process audio and return ONLY musical instrument detection results"""
        temp_files = []
        
        try:
            # Download and convert audio
            audio_path = self.download_audio(url)
            temp_files.append(audio_path)
            
            wav_path = self.convert_to_wav(audio_path)
            if wav_path != audio_path:
                temp_files.append(wav_path)
            
            # Load audio
            waveform, sr = torchaudio.load(wav_path)
            total_samples = waveform.size(1)
            total_duration = total_samples / sr
            
            # Process in 2-second chunks
            chunk_duration = 2
            chunk_samples = chunk_duration * sr
            instrument_durations = defaultdict(float)
            
            logger.info(f"Processing {total_duration:.1f}s audio for musical instruments only (threshold {confidence_threshold})")
            
            for i in range(0, total_samples, chunk_samples):
                chunk = waveform[:, i:i + chunk_samples]
                if chunk.size(1) < chunk_samples:
                    break
                
                # Analyze chunk
                result = self.tagger.infer(chunk[0].numpy(), sr)
                
                # Filter for musical instruments only
                detected_instruments = [
                    (label, score) for label, score in zip(result["labels"], result["scores"]) 
                    if score > confidence_threshold and self.is_musical_instrument(label)
                ]
                
                if detected_instruments:
                    start_sec = i / sr
                    end_sec = min((i + chunk_samples), total_samples) / sr
                    actual_duration = end_sec - start_sec
                    
                    # Update durations
                    for label, score in detected_instruments:
                        instrument_durations[label] += actual_duration
            
            # Format results
            instruments = []
            for instrument, duration in sorted(instrument_durations.items(), key=lambda x: x[1], reverse=True):
                percentage = (duration / total_duration) * 100
                instruments.append({
                    "name": instrument,
                    "duration": round(duration, 2),
                    "percentage": round(percentage, 2)
                })
            
            return {
                "success": True,
                "total_duration": round(total_duration, 2),
                "confidence_threshold": confidence_threshold,
                "instruments_count": len(instruments),
                "instruments": instruments,
                "note": "Only musical instruments are included in results"
            }
            
        except Exception as e:
            logger.error(f"Error processing audio: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "total_duration": 0,
                "confidence_threshold": confidence_threshold,
                "instruments_count": 0,
                "instruments": [],
                "note": "Only musical instruments are included in results"
            }
            
        finally:
            # Cleanup
            for temp_file in temp_files:
                try:
                    if os.path.exists(temp_file):
                        os.unlink(temp_file)
                except:
                    pass


# Global processor instance
_processor = None


def fetch_instruments(file_url: str, confidence_threshold: float = 0.5) -> Dict:
    """
    Fetch ONLY musical instruments from audio URL
    
    Args:
        file_url: URL of the audio file
        confidence_threshold: Confidence threshold for detection (0.0-1.0)
    
    Returns:
        JSON dict with musical instrument detection results only
        
    Example:
        results = fetch_instruments(doc.file_url, confidence_threshold=0.3)
        
    Output format:
        {
            "success": True,
            "total_duration": 120.45,
            "confidence_threshold": 0.3,
            "instruments_count": 3,
            "instruments": [
                {
                    "name": "Piano",
                    "duration": 45.2,
                    "percentage": 37.5
                },
                {
                    "name": "Acoustic guitar",
                    "duration": 30.1,
                    "percentage": 25.0
                },
                {
                    "name": "Violin, fiddle",
                    "duration": 15.8,
                    "percentage": 13.1
                }
            ],
            "note": "Only musical instruments are included in results"
        }
    """
    global _processor
    
    # Initialize processor (singleton)
    if _processor is None:
        try:
            _processor = AudioInstrumentProcessor()
        except Exception as e:
            return {
                "success": False,
                "error": f"Failed to initialize model: {str(e)}",
                "total_duration": 0,
                "confidence_threshold": confidence_threshold,
                "instruments_count": 0,
                "instruments": [],
                "note": "Only musical instruments are included in results"
            }
    
    # Process audio
    return _processor.process_audio(file_url, confidence_threshold)


def fetch_instruments_json(file_url: str, confidence_threshold: float = 0.5) -> str:
    """
    Same as fetch_instruments but returns JSON string
    
    Args:
        file_url: URL of the audio file
        confidence_threshold: Confidence threshold for detection
    
    Returns:
        JSON string with musical instrument results only
    """
    results = fetch_instruments(file_url, confidence_threshold)
    return json.dumps(results, indent=2)


def get_supported_instruments() -> list:
    """
    Get the list of all supported musical instruments
    
    Returns:
        List of musical instrument names that can be detected
    """
    return sorted(list(MUSICAL_INSTRUMENTS))


def print_supported_instruments():
    """Print all supported musical instruments"""
    instruments = get_supported_instruments()
    print(f"Supported Musical Instruments ({len(instruments)}):")
    print("=" * 50)
    
    # Group by category for better readability
    categories = {
        'String': ['guitar', 'violin', 'viola', 'cello', 'bass', 'harp', 'banjo', 'mandolin', 'ukulele', 'sitar'],
        'Piano/Keys': ['piano', 'organ', 'keyboard', 'synthesizer', 'harpsichord'],
        'Wind': ['flute', 'saxophone', 'clarinet', 'trumpet', 'trombone', 'horn', 'oboe', 'bassoon', 'harmonica', 'bagpipes', 'accordion'],
        'Percussion': ['drum', 'cymbal', 'timpani', 'tabla', 'tambourine', 'maraca', 'gong', 'xylophone', 'glockenspiel', 'marimba', 'vibraphone', 'bell', 'chime'],
        'Other': []
    }
    
    categorized = {cat: [] for cat in categories}
    uncategorized = []
    
    for instrument in instruments:
        categorized_flag = False
        for category, keywords in categories.items():
            if any(keyword.lower() in instrument.lower() for keyword in keywords):
                categorized[category].append(instrument)
                categorized_flag = True
                break
        if not categorized_flag:
            uncategorized.append(instrument)
    
    categorized['Other'] = uncategorized
    
    for category, instr_list in categorized.items():
        if instr_list:
            print(f"\n{category} Instruments:")
            for instrument in instr_list:
                print(f"  • {instrument}")


# Example usage and testing
if __name__ == "__main__":
    # Print supported instruments
    print_supported_instruments()
    
    print("\n" + "="*50)
    
    # Test the function
    test_url = "https://example.com/audio/sample.mp3"
    
    # Your exact usage pattern
    results = fetch_instruments(test_url, confidence_threshold=0.3)
    
    print("\n=== RESULTS ===")
    print(json.dumps(results, indent=2))
    
    # Check if successful
    if results["success"]:
        print(f"\n✅ Successfully analyzed {results['total_duration']}s of audio")
        print(f"🎵 Found {results['instruments_count']} musical instruments:")
        
        for instrument in results["instruments"]:
            print(f"  • {instrument['name']}: {instrument['duration']}s ({instrument['percentage']}%)")
    else:
        print(f"\n❌ Analysis failed: {results['error']}")
    
    print(f"\n{results['note']}")