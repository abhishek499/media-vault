import whisper

def transcribe_audio(file_path: str) -> str:
    """
    Transcribe audio file to text using Whisper ASR.
    
    Args:
        file_path (str): Path to the audio file.
    
    Returns:
        str: Transcribed text.
    """
    model = whisper.load_model("small")  # or "base", "medium", "large"

    # Replace with your file name
    audio_file = file_path

    result = model.transcribe(audio_file)
    transcription = result["text"]

    print("Transcription:\n", transcription)
    return transcription
