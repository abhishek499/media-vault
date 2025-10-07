import json
import re
import os
from langchain_perplexity import ChatPerplexity
from datetime import datetime

def fetch_parameters(transcription: str, filename: str = None) -> dict:
    """
    Fetches parameters for the AI model from environment variables.
    
    Args:
        transcription (str): The audio transcription text
        filename (str, optional): The original filename for context
    
    Returns:
        dict: Extracted metadata in JSON format
    """
    # Get API key from environment variable for security
    api_key = os.getenv("PPLX_API_KEY")
    
    # Create the LLM instance
    chat = ChatPerplexity(
        temperature=0,
        pplx_api_key=api_key,
        model="sonar-pro"
    )

    # Build context information
    context_info = ""
    if filename:
        context_info = f"Original filename: {filename}\n"

    prompt = f"""
    You are a metadata extraction engine. Given a transcript of an audio file, extract all possible metadata according to the following schema.

    Context Information:
    {context_info}Current date: {datetime.now().strftime('%Y-%m-%d')}

    Key Metadata Categories:

    administrative: file_name, file_size_bytes, date_uploaded, upload_date, contributor, license, checksum_md5
    descriptive: title, description, tags, performers, genre, album, author, artist, composer, lyricist
    technical: file_format, bitrate_kbps, sample_rate_hz, resolution, frame_rate_fps, audio_codec, video_codec, duration, duration_seconds
    rights/Provenance: copyright_owner, source, record_label, publisher
    identification: ISRC, ISAN, UPC, series_title, episode_number, track_number
    access/Discovery: language, subtitles, location_created, geolocation_coordinates, release_date, year
    preservation: technical_specifications, color_depth, HDR, container, checksum_md5

    IMPORTANT REQUIREMENTS:
    1. ALWAYS structure the response as a JSON object with a "songs" array, even if there's only one song
    2. Each song object in the array should include all available metadata fields
    3. For each song, include the "lyrics" field with the extracted lyrics
    4. If author/artist information is mentioned, include it in both "author" and "artist" fields
    5. If duration is mentioned or can be inferred, include it in "duration" (human-readable MM:SS format) in the descriptive section and "duration_seconds" (numeric) in the technical section
    6. If upload date or release date is mentioned, include it in "upload_date" and "release_date" fields
    7. Extract as much information as possible from the transcript context
    8. Use empty strings ("") instead of null values for missing text fields
    9. Use empty arrays ([]) for missing array fields
    10. Use 0 for missing numeric fields

    Expected JSON Structure:
    {{
        "songs": [
            {{
                "administrative": {{
                    "file_name": "filename",
                    "file_size_bytes": 0,
                    "date_uploaded": "YYYY-MM-DD",
                    "upload_date": "YYYY-MM-DD",
                    "contributor": "",
                    "license": "",
                    "checksum_md5": ""
                }},
                "descriptive": {{
                    "title": "",
                    "description": "",
                    "tags": [],
                    "performers": [],
                    "genre": "",
                    "album": "",
                    "author": "",
                    "artist": "",
                    "composer": "",
                    "lyricist": "",
                    "lyrics": "",
                    "duration": ""
                }},
                "technical": {{
                    "file_format": "",
                    "bitrate_kbps": 0,
                    "sample_rate_hz": 0,
                    "resolution": "",
                    "frame_rate_fps": 0,
                    "audio_codec": "",
                    "video_codec": "",
                    "duration_seconds": 0
                }},
                "rights": {{
                    "copyright_owner": "",
                    "source": "",
                    "record_label": "",
                    "publisher": ""
                }},
                "identification": {{
                    "ISRC": "",
                    "ISAN": "",
                    "UPC": "",
                    "series_title": "",
                    "episode_number": 0,
                    "track_number": 0
                }},
                "access": {{
                    "language": "",
                    "subtitles": "",
                    "location_created": "",
                    "geolocation_coordinates": "",
                    "release_date": "",
                    "year": 0
                }},
                "preservation": {{
                    "technical_specifications": "",
                    "color_depth": "",
                    "HDR": "",
                    "container": "",
                    "checksum_md5": ""
                }}
            }}
        ]
    }}

    Here is the transcript of the audio file:
    \"\"\"{transcription}\"\"\"

    Return the result as valid JSON only, without any markdown formatting or code blocks. Do not wrap the JSON in ```json``` tags.
    """

    def is_valid_json(json_str):
        """Helper function to check if a string is valid JSON"""
        try:
            json.loads(json_str)
            return True
        except (json.JSONDecodeError, TypeError):
            return False

    def clean_json_response(response_content):
        """Clean response content to extract potential JSON"""
        # Remove markdown code blocks if present
        if response_content.startswith('```json'):
            response_content = re.sub(r'^```json\s*', '', response_content)
            response_content = re.sub(r'\s*```$', '', response_content)
        elif response_content.startswith('```'):
            response_content = re.sub(r'^```\s*', '', response_content)
            response_content = re.sub(r'\s*```$', '', response_content)
        
        return response_content.strip()

    def normalize_json_values(obj):
        """Normalize JSON values to handle nulls and empty values"""
        if isinstance(obj, dict):
            normalized = {}
            for key, value in obj.items():
                if value is None:
                    # Set appropriate default based on expected type
                    if key in ['file_size_bytes', 'bitrate_kbps', 'sample_rate_hz', 'frame_rate_fps', 
                              'episode_number', 'track_number', 'year', 'duration_seconds']:
                        normalized[key] = 0
                    elif key in ['tags', 'performers']:
                        normalized[key] = []
                    else:
                        normalized[key] = ""
                elif isinstance(value, (dict, list)):
                    normalized[key] = normalize_json_values(value)
                else:
                    normalized[key] = value
            return normalized
        elif isinstance(obj, list):
            return [normalize_json_values(item) for item in obj]
        else:
            return obj

    try:
        # Use chat to invoke the request
        response = chat.invoke(prompt)
        print("Response from LLM:", response.content)
        
        # Clean the response to extract JSON
        response_content = clean_json_response(response.content)
        print("Cleaned response content:", response_content)
        
        # Try to parse the JSON directly first
        try:
            parsed_json = json.loads(response_content)
            print("Successfully parsed JSON from cleaned response")
        except json.JSONDecodeError as e:
            print(f"JSON decode error: {e}")
            # Try to extract JSON from the response if it's embedded in text
            json_match = re.search(r'\{.*\}', response_content, re.DOTALL)
            if json_match:
                try:
                    parsed_json = json.loads(json_match.group())
                    print("Successfully extracted and parsed JSON from response")
                except json.JSONDecodeError:
                    # If still can't parse, return fallback
                    print("Could not parse extracted JSON, returning fallback structure")
                    return create_fallback_structure(filename, response_content)
            else:
                print("No JSON structure found in response, returning fallback structure")
                return create_fallback_structure(filename, response_content)
        
        # Normalize null values and empty fields
        parsed_json = normalize_json_values(parsed_json)
        
        # Validate and normalize the JSON structure
        # Ensure songs array exists
        if "songs" not in parsed_json:
            # Try to convert if data exists in root level
            if any(category in parsed_json for category in ["administrative", "descriptive", "technical", "rights", "identification", "access", "preservation"]):
                song_data = {k: v for k, v in parsed_json.items() if k in ["administrative", "descriptive", "technical", "rights", "identification", "access", "preservation"]}
                parsed_json = {"songs": [song_data]}
            else:
                parsed_json = {"songs": []}
        
        # Validate each song has the required structure
        for i, song in enumerate(parsed_json["songs"]):
            # Ensure all metadata categories exist
            categories = ["administrative", "descriptive", "technical", "rights", "identification", "access", "preservation"]
            for category in categories:
                if category not in song:
                    song[category] = {}
            
            # Add filename context if available
            if filename and (not song.get("administrative", {}).get("file_name") or song["administrative"]["file_name"] == ""):
                song["administrative"]["file_name"] = filename
        
        print("Final parsed and validated JSON:", parsed_json)
        return parsed_json
        
    except Exception as e:
        print(f"Unexpected error: {e}")
        return create_fallback_structure(filename, str(e))

def create_fallback_structure(filename, error_info):
    """Create a fallback structure when parsing fails"""
    return {
        "songs": [{
            "administrative": {
                "file_name": filename or "",
                "file_size_bytes": 0,
                "date_uploaded": datetime.now().strftime('%Y-%m-%d'),
                "upload_date": datetime.now().strftime('%Y-%m-%d'),
                "contributor": "",
                "license": "",
                "checksum_md5": ""
            },
            "descriptive": {
                "title": "",
                "description": "",
                "tags": [],
                "performers": [],
                "genre": "",
                "album": "",
                "author": "",
                "artist": "",
                "composer": "",
                "lyricist": "",
                "lyrics": "",
                "duration": ""
            },
            "technical": {
                "file_format": "",
                "bitrate_kbps": 0,
                "sample_rate_hz": 0,
                "resolution": "",
                "frame_rate_fps": 0,
                "audio_codec": "",
                "video_codec": "",
                "duration_seconds": 0
            },
            "rights": {
                "copyright_owner": "",
                "source": "",
                "record_label": "",
                "publisher": ""
            },
            "identification": {
                "ISRC": "",
                "ISAN": "",
                "UPC": "",
                "series_title": "",
                "episode_number": 0,
                "track_number": 0
            },
            "access": {
                "language": "",
                "subtitles": "",
                "location_created": "",
                "geolocation_coordinates": "",
                "release_date": "",
                "year": 0
            },
            "preservation": {
                "technical_specifications": "",
                "color_depth": "",
                "HDR": "",
                "container": "",
                "checksum_md5": ""
            }
        }],
        "parsing_error": error_info
    }