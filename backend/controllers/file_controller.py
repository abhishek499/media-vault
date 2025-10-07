import os
import boto3
import hashlib
import json
from fastapi import UploadFile
from datetime import datetime
from models.file_model import Documents
from ai.whisper import transcribe_audio
from ai.fetchParameters import fetch_parameters
from ai.fetchInstumentsInAudio import fetch_instruments
# from ai.fetchInstruments import analyze_audio_from_url
import asyncio
import logging
from db import init_db 
from dotenv import load_dotenv
from fastapi.responses import StreamingResponse
from pymediainfo import MediaInfo
import io
from pinecone import Pinecone
from openai import OpenAI
from langchain_core.documents import Document
from langgraph.graph import StateGraph
from langchain_core.runnables import RunnableLambda
from langchain_core.messages import HumanMessage
from typing import TypedDict, List, Dict, Any
from langgraph.checkpoint.memory import MemorySaver

load_dotenv() 

# Setup Pinecone and OpenAI
openai_api_key = os.getenv("OPENAI_API_KEY")
pinecone_api_key = os.getenv("PINECONE_API_KEY")
pinecone_env = os.getenv("PINECONE_ENV")
pinecone_index_name = os.getenv("PINECONE_INDEX", "transcriptions")

pc = Pinecone(api_key=pinecone_api_key)
index = pc.Index(pinecone_index_name)
openai_client = OpenAI(api_key=openai_api_key)
AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")
AWS_REGION = os.getenv("AWS_REGION")
S3_BUCKET = os.getenv("S3_Bucket")
memory = MemorySaver()

s3_client = boto3.client(
    "s3",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION,
)

ALLOWED_CONTENT_TYPES = [
    "application/pdf",
    "video/mp4",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/mp4",
    "video/x-matroska",
    # Add more as needed
]

# Define the schema of the graph's state
class ChatState(TypedDict):
    question: str
    docs: List[Document]
    answer: str
    needs_retrieval: bool
    total_files: int
    messages: List[Dict[str, Any]]
    thread_id: str
    classification_confidence: float  # Added for classification confidence
    classification_reasoning: str     # Added for classification reasoning

TEMP_DIR = os.path.join(os.getcwd(), "temp")
os.makedirs(TEMP_DIR, exist_ok=True)

def embed_text(text: str):
    response = openai_client.embeddings.create(
        input=[text],
        model="text-embedding-3-small"
    )
    return response.data[0].embedding

def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200):
    """Split text into overlapping chunks for better retrieval"""
    words = text.split()
    chunks = []
    
    for i in range(0, len(words), chunk_size - overlap):
        chunk = " ".join(words[i:i + chunk_size])
        chunks.append(chunk)
        
        if i + chunk_size >= len(words):
            break
            
    return chunks

def store_vector_to_pinecone(file_id: str, file: object):
    """Store transcription text in Pinecone with proper chunking"""
    try:
        # Split long transcriptions into chunks for better retrieval
        transcription = file.get("transcription") if isinstance(file, dict) else getattr(file, "transcription", None)
        if transcription is None:
         raise ValueError("No transcription found in the file object")
        chunks = chunk_text(transcription, chunk_size=1000, overlap=200)

        print(f"${file} cat")
        
        # Extract instruments dynamically from instrument_analysis
        instruments = []
        
        # Debug: Print the file structure to understand what we're working with
        print(f"File type: {type(file)}")
        print(f"File keys/attributes: {dir(file) if hasattr(file, '__dict__') else list(file.keys()) if isinstance(file, dict) else 'Unknown'}")
        
        # Handle both dictionary and object access patterns
        instrument_analysis = None
        
        if isinstance(file, dict):
            # Dictionary access
            instrument_analysis = file.get('instrument_analysis')
            print(f"Dictionary access - instrument_analysis: {instrument_analysis}")
        else:
            # Object access
            instrument_analysis = getattr(file, 'instrument_analysis', None)
            print(f"Object access - instrument_analysis: {instrument_analysis}")
        
        # Extract instruments if instrument_analysis exists
        if instrument_analysis:
            print(f"Instrument analysis type: {type(instrument_analysis)}")
            print(f"Instrument analysis content: {instrument_analysis}")
            
            if isinstance(instrument_analysis, dict):
                # Handle dictionary structure
                if 'instruments' in instrument_analysis:
                    instruments_data = instrument_analysis['instruments']
                    if isinstance(instruments_data, list):
                        for instrument in instruments_data:
                            if isinstance(instrument, dict) and 'name' in instrument:
                                instruments.append(instrument['name'])
                            elif isinstance(instrument, str):
                                instruments.append(instrument)
                    print(f"Extracted instruments from dict: {instruments}")
                else:
                    print("No 'instruments' key found in instrument_analysis dictionary")
            
            elif hasattr(instrument_analysis, 'instruments'):
                # Handle object structure
                instruments_data = instrument_analysis.instruments
                if isinstance(instruments_data, list):
                    for instrument in instruments_data:
                        if hasattr(instrument, 'name'):
                            instruments.append(instrument.name)
                        elif isinstance(instrument, dict) and 'name' in instrument:
                            instruments.append(instrument['name'])
                        elif isinstance(instrument, str):
                            instruments.append(instrument)
                print(f"Extracted instruments from object: {instruments}")
            else:
                print("No 'instruments' attribute found in instrument_analysis object")
        else:
            print("No instrument_analysis found")
        
        print(f"Final instruments list: {instruments}")
        
        # Extract metadata from parameters section
        authors = []
        genres = []
        tags = []
        performers = []
        titles = []
        descriptions = []
        
        # Handle parameters extraction
        parameters = None
        if isinstance(file, dict):
            parameters = file.get('parameters')
        else:
            parameters = getattr(file, 'parameters', None)
        
        if parameters and isinstance(parameters, dict) and 'songs' in parameters:
            songs = parameters['songs']
            if isinstance(songs, list) and len(songs) > 0:
                # Process ALL songs, not just the first one
                for song_index, song in enumerate(songs):
                    print(f"Processing song {song_index + 1} of {len(songs)}")
                    
                    # Extract descriptive metadata
                    if 'descriptive' in song:
                        descriptive = song['descriptive']
                        
                        # Extract title
                        title = descriptive.get('title')
                        if title:
                            titles.append(title)
                        
                        # Extract description
                        description = descriptive.get('description')
                        if description:
                            descriptions.append(description)
                        
                        # Extract authors - handle both string and array formats
                        author_data = descriptive.get('author')
                        if author_data:
                            if isinstance(author_data, str):
                                # Split by comma and strip whitespace
                                song_authors = [author.strip() for author in author_data.split(',')]
                                # Add unique authors
                                for author in song_authors:
                                    if author and author not in authors:
                                        authors.append(author)
                            elif isinstance(author_data, list):
                                for author in author_data:
                                    if author and author not in authors:
                                        authors.append(author)
                        
                        # Extract artist as additional author source
                        artist_data = descriptive.get('artist')
                        if artist_data:
                            if isinstance(artist_data, str):
                                artist_list = [artist.strip() for artist in artist_data.split(',')]
                                # Add unique artists to authors
                                for artist in artist_list:
                                    if artist and artist not in authors:
                                        authors.append(artist)
                            elif isinstance(artist_data, list):
                                for artist in artist_data:
                                    if artist and artist not in authors:
                                        authors.append(artist)
                        
                        # Extract genre
                        genre_data = descriptive.get('genre')
                        if genre_data:
                            if isinstance(genre_data, str):
                                # Split by comma, slash, and strip whitespace
                                genre_parts = genre_data.replace('/', ',').split(',')
                                song_genres = [genre.strip() for genre in genre_parts if genre.strip()]
                                # Add unique genres
                                for genre in song_genres:
                                    if genre and genre not in genres:
                                        genres.append(genre)
                            elif isinstance(genre_data, list):
                                for genre in genre_data:
                                    if genre and genre not in genres:
                                        genres.append(genre)
                        
                        # Extract tags
                        tags_data = descriptive.get('tags')
                        if tags_data:
                            if isinstance(tags_data, list):
                                for tag in tags_data:
                                    if tag and tag not in tags:
                                        tags.append(tag)
                            elif isinstance(tags_data, str):
                                # Split by comma and strip whitespace
                                song_tags = [tag.strip() for tag in tags_data.split(',')]
                                for tag in song_tags:
                                    if tag and tag not in tags:
                                        tags.append(tag)
                        
                        # Extract performers
                        performers_data = descriptive.get('performers')
                        if performers_data:
                            if isinstance(performers_data, list):
                                for performer in performers_data:
                                    if performer and performer not in performers:
                                        performers.append(performer)
                            elif isinstance(performers_data, str):
                                # Split by comma and strip whitespace
                                song_performers = [performer.strip() for performer in performers_data.split(',')]
                                for performer in song_performers:
                                    if performer and performer not in performers:
                                        performers.append(performer)
        
        # Log extracted metadata
        print(f"Extracted metadata from {len(songs) if 'songs' in locals() else 0} songs:")
        print(f"  Titles: {titles}")
        print(f"  Descriptions: {descriptions}")
        print(f"  Authors: {authors}")
        print(f"  Genres: {genres}")
        print(f"  Tags: {tags}")
        print(f"  Performers: {performers}")
        
        vectors_to_upsert = []
        for i, chunk in enumerate(chunks):
            vector = embed_text(chunk)
            chunk_id = f"{file_id}_chunk_{i}" if len(chunks) > 1 else file_id
            
            # Handle file access consistently
            filename = file.get("fileName") if isinstance(file, dict) else getattr(file, 'fileName', 'unknown')
            duration = file.get("duration") if isinstance(file, dict) else getattr(file, 'duration', None)
            
            # Prepare metadata with all extracted fields
            metadata = {
                "file_id": file_id,
                "filename": filename,
                "text": chunk,  # Store the actual text content
                "type": "transcription",
                "chunk_index": i,
                "total_chunks": len(chunks),
                "created_at": datetime.utcnow().isoformat(),
                # Store dynamic instruments array
                "instrument": instruments,
                "duration": duration,
                # Store extracted metadata as arrays
                "authors": authors,
                "genres": genres,
                "tags": tags,
                "performers": performers,
                # Store titles and descriptions as arrays (since there can be multiple songs)
                "titles": titles,
                "descriptions": descriptions,
                # Optional: Store full instrument analysis if needed
                # "instrument_analysis": json.dumps(instrument_analysis) if instrument_analysis else None,
                # Optional: Store parameters if needed
                # "parameters": json.dumps(file.parameters) if hasattr(file, 'parameters') else None,
            }
            
            vectors_to_upsert.append({
                "id": chunk_id,
                "values": vector,
                "metadata": metadata
            })
        
        # Batch upsert for efficiency
        index.upsert(vectors_to_upsert)
        logging.info(f"Stored {len(vectors_to_upsert)} vectors in Pinecone for file_id: {file_id}")
        logging.info(f"Extracted instruments: {instruments}")
        logging.info(f"Extracted authors: {authors}")
        logging.info(f"Extracted genres: {genres}")
        logging.info(f"Extracted tags: {tags}")
        logging.info(f"Extracted performers: {performers}")
        logging.info(f"Extracted titles: {titles}")
        logging.info(f"Extracted descriptions: {descriptions}")
        
        return vectors_to_upsert  # Return for debugging purposes
        
    except Exception as e:
        logging.error(f"Failed to store vector in Pinecone: {str(e)}")
        logging.error(f"Error details: {type(e).__name__}: {e}")
        import traceback
        logging.error(f"Traceback: {traceback.format_exc()}")
        raise e
async def upload_file_to_s3(file: UploadFile):
    print(f"Received file: {file.filename} {file.content_type}")
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        return {"error": "File type not allowed."}

    # Read file content once
    content = await file.read()

    # Hash the file content
    hasher = hashlib.sha256()
    hasher.update(content)
    file_hash = hasher.hexdigest()

    # Check if file with this hash already exists
    existing = await Documents.find_one(Documents.hash == file_hash)
    if existing:
        return {"message": "File already exists", "file_info": existing.dict()}

    # Upload to S3 from temp file
    key = f"{file_hash}/{file.filename}"
    print(f"S3 Credentials: {AWS_ACCESS_KEY_ID}, {AWS_SECRET_ACCESS_KEY}, {AWS_REGION},  {S3_BUCKET}")
    print(f"Uploading to S3 with key: {key}")
    print(f"Uploading to S3 with key1: {S3_BUCKET}")
    print(f"content in IO: {io.BytesIO(content)}")
    try:
        s3_client.upload_fileobj(io.BytesIO(content), S3_BUCKET, key)
    except Exception as e:
        return {"error": f"Failed to upload to S3: {str(e)}"}
    file_url = f"https://{S3_BUCKET}.s3.{AWS_REGION}.amazonaws.com/{key}"

    # Calculate file size
    size = len(content)
    print(f"File size: {size} bytes")

    # Store metadata in MongoDB
    now = datetime.utcnow()
    doc = Documents(
        fileName=file.filename,
        fileFormat=file.content_type,
        fileSource=None,
        hash=file_hash,
        fileSize=size,
        created_at=now,
        updated_at=now,
        transcription=None, 
        file_url=file_url,
        parameters=None,
    )
    await doc.insert()

    # Save file to temp folder
    file_ext = os.path.splitext(file.filename)[1]
    temp_file_path = os.path.join(TEMP_DIR, f"{str(doc.id)}{file_ext}")
    print(f"Temp file path: {temp_file_path}")
    with open(temp_file_path, "wb") as temp_file:
        temp_file.write(content)

    # Calculate duration using pymediainfo
    duration = None
    try:
        media_info = MediaInfo.parse(temp_file_path)
        print(f"Media info: {media_info}")
        for track in media_info.tracks:
            print(f"track info: {track}")
            if track.track_type in ["Audio", "Video"] and track.duration:
                duration = track.duration   # milliseconds
                print(f"Duration: {duration}")
                break
    except Exception as e:
        print(f"Could not extract duration: {e}")

    await Documents.get_motor_collection().update_one(
        {"_id": doc.id},
        {"$set": {"duration": duration, "updated_at": datetime.utcnow()}}
    )

    return {
        "message": "File uploaded successfully",
        "file_url": file_url,
        "file_info": doc.dict()
    }

async def transcribe_if_needed(file_path: str, file_id: str):
    """
    Checks if the transcription for the given file_id exists in MongoDB.
    If not, transcribes the file and saves the transcription back to MongoDB.
    Returns the transcription.
    """
    logger = logging.getLogger("transcribe_if_needed")
    try:
        logger.info(f"File received to transcribe: {file_path}, file_id: {file_id}")

        await init_db()
        # Fetch the document from the database
        doc = await Documents.get(file_id)
        if not doc:
            logger.error(f"File not found in database for file_id: {file_id}")
            return {"error": "File not found in database."}

        # If transcription already exists, return it
        if doc.transcription:
            logger.info(f"Transcription already exists for file_id: {file_id}")
            return {"transcription": doc.transcription}

        # Otherwise, transcribe using Whisper (run in executor for async)
        loop = asyncio.get_event_loop()
        try:
            logger.info(f"Starting transcription for file_id: {file_id}")
            transcription = await loop.run_in_executor(None, transcribe_audio, file_path)
            logger.info(f"Transcription completed for file_id: {file_id}")
        except Exception as e:
            logger.error(f"Transcription failed for file_id: {file_id}, error: {str(e)}")
            return {"error": f"Transcription failed: {str(e)}"}

        # Save the transcription back to MongoDB
        doc.transcription = transcription
        doc.updated_at = datetime.utcnow()
        print(doc)
        
        # Store in Pinecone with the actual transcription text
        await doc.save()
        logger.info(f"Transcription saved to DB for file_id: {file_id}")
        return {"transcription": transcription}
    except Exception as e:
        logger.error(f"Unexpected error for file_id: {file_id}, error: {str(e)}")
        return {"error": f"Unexpected error: {str(e)}"}

async def fetch_and_save_parameters_if_needed(file_id: str):
    """
    Fetches parameters from the transcription using fetch_parameters and saves them to the document.
    Retries until valid JSON is returned from Perplexity AI.
    """
    logger = logging.getLogger("fetch_and_save_parameters_if_needed")
    try:
        await init_db()
        doc = await Documents.get(file_id)
        if not doc:
            logger.error(f"File not found in database for file_id: {file_id}")
            return {"error": "File not found in database."}
        if not doc.transcription:
            logger.error(f"No transcription found for file_id: {file_id}")
            return {"error": "No transcription found for this file."}

        # Keep calling fetch_parameters until valid JSON is returned
        max_retries = 10
        for attempt in range(max_retries):
            try:
                logger.info(f"Attempt {attempt+1}: Fetching parameters from transcription for file_id: {file_id}")
                parameters = fetch_parameters(doc.transcription,doc.fileName)  # Pass the filename for context
                if isinstance(parameters, dict):
                    doc.parameters = parameters
                    doc.updated_at = datetime.utcnow()

                    await doc.save()
                    # Store in Pinecone with the parameters
                    store_vector_to_pinecone(str(doc.id), doc)

                    logger.info(f"Parameters saved to DB for file_id: {file_id}")
                    return {"parameters": parameters}
            except Exception as e:
                logger.warning(f"Attempt {attempt+1}: Invalid JSON from Perplexity AI for file_id: {file_id}, error: {str(e)}")
                continue  # Try again

        logger.error(f"Failed to fetch valid parameters after {max_retries} attempts for file_id: {file_id}")
        return {"error": f"Failed to fetch valid parameters after {max_retries} attempts."}

    except Exception as e:
        logger.error(f"Unexpected error for file_id: {file_id}, error: {str(e)}")
        return {"error": f"Unexpected error: {str(e)}"}

async def fetch_instruments_details(file_id: str):
    """
    Fetches instruments details from the transcription using fetch_instruments_details.
    Saves the details to the document in MongoDB.
    """
    logger = logging.getLogger("fetch_instruments_details")
    try:
        await init_db()
        doc = await Documents.get(file_id)
        if not doc:
            logger.error(f"File not found in database for file_id: {file_id}")
            return {"error": "File not found in database."}
        if not doc.transcription:
            logger.error(f"No transcription found for file_id: {file_id}")
            return {"error": "No transcription found for this file."}

        # Fetch instruments details
        logger.info(f"Fetching instruments details for file_id: {file_id}")
        print(doc)
        results = fetch_instruments(doc.file_url, confidence_threshold=0.3)  # Replace with actual function
        doc.instrument_analysis=results
        doc.updated_at = datetime.utcnow()
        await doc.save()
        if results["success"]:
            print(f"Found {results['instruments_count']} instruments")
            print(results)
    # Access instruments
            for instrument in results["instruments"]:
             name = instrument["name"]
             duration = instrument["duration"]
             percentage = instrument["percentage"]
             print(f"{name}: {duration}s ({percentage}%)")
        else:
               print(f"Error: {results['error']}")
        # print(results['summary'])
        # if results['status'] == 'success':
        #     print(results['summary'])
        #     print(f"\nDetailed Results:")
        #     print(f"Total Duration: {results['total_duration']} seconds")
        #     print(f"Number of Instruments Detected: {len(results['instruments'])}")

        #     for instrument in results['instruments']:
        #         print(f"- {instrument['name']}: {instrument['duration_seconds']}s")
        # else:
        #     print(f"Analysis failed: {results['error_message']}")
    except Exception as e:
        logger.error(f"Unexpected error for file_id: {file_id}, error: {str(e)}")
        return {"error": f"Unexpected error: {str(e)}"}
def intelligent_classify_question(state):
    """
    Intelligently classify if the question needs retrieval using LLM-based classification
    """
    question = state["question"]
    messages = state.get("messages", [])
    total_files = state.get("total_files", 0)
    
    # Add current question to messages
    messages.append({"role": "user", "content": question})
    
    # Build conversation context
    conversation_context = ""
    if len(messages) > 1:
        conversation_context = "\n".join([
            f"{'User' if msg['role'] == 'user' else 'Assistant'}: {msg['content']}"
            for msg in messages[-6:]  # Last 6 messages for context
        ])
    
    # Create the classification prompt
    classification_prompt = f"""You are a classification agent that determines whether a user's question requires retrieval from a knowledge base of music files or can be answered directly using general knowledge.

CONTEXT:
- The system has {total_files} audio/video files with transcriptions, instrument analysis, and metadata
- Files contain music discussions, instrument analysis, audio parameters, and transcribed content
- The knowledge base includes information about instruments played, duration, conversations, and technical details

CONVERSATION HISTORY:
{conversation_context if conversation_context else "No previous conversation"}

CURRENT QUESTION: "{question}"

CLASSIFICATION CRITERIA:
🔍 NEEDS RETRIEVAL (return "retrieval") if the question:
- References specific uploaded files, recordings, or transcriptions
- Asks about content from user's audio/video files
- Requests information about instruments detected in uploaded files
- Asks about duration, parameters, or analysis of uploaded content
- References previous conversations or meetings in uploaded files
- Uses possessive pronouns (my, our) with content references
- Asks to summarize, analyze, or extract information from uploaded content
- Seeks specific quotes, mentions, or discussions from transcribed content

🎵 DIRECT ANSWER (return "direct") if the question:
- Asks general music theory, instrument information, or music history
- Requests explanations of musical concepts or techniques
- Asks about famous musicians, composers, or songs
- Seeks music recommendations or general advice
- Asks about music production techniques in general
- General "how to" questions about music or instruments
- Questions about music education or learning

IMPORTANT: Consider the conversation context. If previous messages established a context about uploaded files, lean towards retrieval.

Respond with ONLY a JSON object in this exact format:
{{
    "classification": "retrieval" or "direct",
    "confidence": 0.0-1.0,
    "reasoning": "Brief explanation of your decision"
}}"""

    try:
        # Use OpenAI to classify the question
        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system", 
                    "content": "You are a precise classification agent. Always respond with valid JSON only."
                },
                {
                    "role": "user", 
                    "content": classification_prompt
                }
            ],
            temperature=0.1,  # Low temperature for consistent classification
            max_tokens=200
        )
        
        # Parse the response
        classification_result = json.loads(response.choices[0].message.content.strip())
        
        needs_retrieval = classification_result["classification"] == "retrieval"
        confidence = classification_result.get("confidence", 0.5)
        reasoning = classification_result.get("reasoning", "No reasoning provided")
        
        print(f"🤖 LLM Classification: '{question}' -> {classification_result['classification'].upper()}")
        print(f"📊 Confidence: {confidence:.2f}")
        print(f"💭 Reasoning: {reasoning}")
        
        return {
            "question": question,
            "docs": [],
            "answer": "",
            "needs_retrieval": needs_retrieval,
            "messages": messages,
            "thread_id": state.get("thread_id", "default"),
            "total_files": total_files,
            "classification_confidence": confidence,
            "classification_reasoning": reasoning
        }
        
    except json.JSONDecodeError as e:
        print(f"❌ JSON parsing error in classification: {e}")
        # Fallback to simple keyword-based classification
        return fallback_classify_question(state, messages)
    except Exception as e:
        print(f"❌ Error in intelligent classification: {e}")
        # Fallback to simple keyword-based classification
        return fallback_classify_question(state, messages)

def fallback_classify_question(state, messages):
    """
    Fallback classification method using improved keyword matching
    """
    question = state["question"]
    total_files = state.get("total_files", 0)
    
    question_lower = question.lower()
    
    # Enhanced keyword sets
    retrieval_indicators = {
        "strong": [
            "my file", "my audio", "my video", "my recording", "my transcription",
            "uploaded file", "uploaded audio", "uploaded video", "in the file",
            "from the file", "from my", "in my", "according to the", "based on the",
            "what did i", "what did they", "who said", "who mentioned", "when was said",
            "summarize the", "analyze the", "tell me about the", "what's in the",
            "from the recording", "in the recording", "from the transcription"
        ],
        "medium": [
            "transcription", "transcript", "recording", "audio", "video",
            "conversation", "meeting", "interview", "discussion", "mentioned",
            "said", "talked about", "discussed", "duration", "instrument played",
            "parameters", "analysis"
        ],
        "possessive": ["my", "our", "this", "that", "the"],
        "content_refs": ["file", "audio", "video", "recording", "transcription"]
    }
    
    # Check for strong indicators
    strong_match = any(indicator in question_lower for indicator in retrieval_indicators["strong"])
    
    # Check for possessive + content reference combinations
    possessive_match = any(
        poss in question_lower and ref in question_lower 
        for poss in retrieval_indicators["possessive"]
        for ref in retrieval_indicators["content_refs"]
    )
    
    # Check for medium indicators
    medium_match = any(indicator in question_lower for indicator in retrieval_indicators["medium"])
    
    # Determine classification
    if strong_match:
        needs_retrieval = True
        confidence = 0.9
        reasoning = "Strong retrieval indicators found"
    elif possessive_match:
        needs_retrieval = True
        confidence = 0.8
        reasoning = "Possessive pronouns with content references"
    elif medium_match and total_files > 0:
        needs_retrieval = True
        confidence = 0.6
        reasoning = "Medium indicators with available files"
    else:
        needs_retrieval = False
        confidence = 0.7
        reasoning = "No clear retrieval indicators"
    
    print(f"🔄 Fallback Classification: '{question}' -> {'RETRIEVAL' if needs_retrieval else 'DIRECT'}")
    print(f"📊 Confidence: {confidence:.2f}")
    print(f"💭 Reasoning: {reasoning}")
    
    return {
        "question": question,
        "docs": [],
        "answer": "",
        "needs_retrieval": needs_retrieval,
        "messages": messages,
        "thread_id": state.get("thread_id", "default"),
        "total_files": total_files,
        "classification_confidence": confidence,
        "classification_reasoning": reasoning
    }

def route_question(state):
    """
    Enhanced routing with confidence-based decisions
    """
    needs_retrieval = state.get("needs_retrieval", False)
    confidence = state.get("classification_confidence", 0.5)
    
    # If confidence is very low, we might want to try retrieval anyway
    if not needs_retrieval and confidence < 0.4 and state.get("total_files", 0) > 0:
        print("🤔 Low confidence, trying retrieval as fallback")
        return "retriever"
    
    if needs_retrieval:
        return "retriever"
    else:
        return "direct_answer"

def enhanced_direct_answer(state):
    """
    Enhanced direct answer with classification context
    """
    question = state["question"]
    messages = state.get("messages", [])
    total_files = state.get("total_files", 0)
    reasoning = state.get("classification_reasoning", "")
    
    # Build conversation history for context
    conversation_history = ""
    if len(messages) > 1:
        conversation_history = "\n".join([
            f"{'User' if msg['role'] == 'user' else 'Assistant'}: {msg['content']}"
            for msg in messages[-10:]
        ])
    
    prompt = f"""You are a knowledgeable music assistant with expertise in:
- Musical instruments (types, characteristics, history, playing techniques)
- Music theory (scales, chords, harmony, rhythm)
- Music genres and styles
- Music production and recording
- Famous musicians and composers
- Music education and learning

CONTEXT:
- The system has {total_files} music-related files available
- Classification reasoning: {reasoning}
- This question was classified as answerable with general knowledge

{f"Previous conversation:{conversation_history}" if conversation_history else ""}

Current question: {question}

Provide a helpful and informative answer using your musical knowledge. If the question seems to reference specific files or content that you don't have access to, politely explain that you'd need to access the uploaded files to answer accurately."""

    try:
        openai_messages = [
            {"role": "system", "content": "You are a helpful music expert assistant. Maintain conversation context and provide accurate, educational information about music."}
        ]
        
        # Add conversation history
        for msg in messages[-10:]:
            openai_messages.append({"role": msg["role"], "content": msg["content"]})
        
        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=openai_messages,
            temperature=0.3,
            max_tokens=500
        )
        
        answer = response.choices[0].message.content
        print("🎵 Enhanced direct answer:", answer)
        
        # Update messages with assistant's response
        messages.append({"role": "assistant", "content": answer})
        
        return {
            "question": question,
            "docs": [],
            "answer": answer,
            "messages": messages,
            "thread_id": state.get("thread_id", "default"),
            "total_files": total_files,
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": reasoning
        }
        
    except Exception as e:
        print(f"Error in enhanced_direct_answer: {str(e)}")
        error_msg = f"Sorry, I encountered an error: {str(e)}"
        messages.append({"role": "assistant", "content": error_msg})
        
        return {
            "question": question,
            "docs": [],
            "answer": error_msg,
            "messages": messages,
            "thread_id": state.get("thread_id", "default"),
            "total_files": total_files,
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": reasoning
        }

def retrieve_docs(state):
    """Retrieve relevant documents from Pinecone based on the question"""
    query = state["question"]
    
    try:
        embedding = openai_client.embeddings.create(
            input=[query],
            model="text-embedding-3-small"
        ).data[0].embedding

        results = index.query(
            vector=embedding,
            top_k=5,
            include_metadata=True
        )
        
        print("🔍 Pinecone query results:", results)
        
        documents = []
        for match in results.matches:
            if match.metadata and "text" in match.metadata:
                doc = Document(
                    page_content=match.metadata["text"],
                    metadata={
                        "file_id": match.metadata.get("file_id", ""),
                        "filename": match.metadata.get("filename", ""),
                        "score": match.score,
                        "chunk_index": match.metadata.get("chunk_index", 0),
                        "instruments": match.metadata.get("instrument", []),
                        "duration": match.metadata.get("duration", None),
                        "authors": match.metadata.get("authors", []),
                        "genres": match.metadata.get("genres", []),
                        "tags": match.metadata.get("tags", []),
                        "performers": match.metadata.get("performers", []),
                        "titles": match.metadata.get("titles", []),

                    }
                )
                documents.append(doc)
        
        print(f"🔍 Retrieved {len(documents)} documents")
        
        return {
            "question": query, 
            "docs": documents,
            "answer": "",
            "needs_retrieval": True,
            "messages": state.get("messages", []),
            "thread_id": state.get("thread_id", "default"),
            "total_files": state.get("total_files", 0),
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": state.get("classification_reasoning", "")
        }
        
    except Exception as e:
        print(f"Error in retrieve_docs: {str(e)}")
        return {
            "question": query, 
            "docs": [],
            "answer": "",
            "needs_retrieval": True,
            "messages": state.get("messages", []),
            "thread_id": state.get("thread_id", "default"),
            "total_files": state.get("total_files", 0),
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": state.get("classification_reasoning", "")
        }

def answer_with_context(state):
    """Generate an answer based on retrieved documents"""
    question = state["question"]
    docs = state["docs"]
    messages = state.get("messages", [])
    total_files = state.get("total_files", 0)
    reasoning = state.get("classification_reasoning", "")
    
    if not docs:
        return enhanced_direct_answer(state)
    
    # Build conversation history
    conversation_history = ""
    if len(messages) > 1:
        conversation_history = "\n".join([
            f"{'User' if msg['role'] == 'user' else 'Assistant'}: {msg['content']}"
            for msg in messages[-8:]
        ])
    
    unique_files = set()
    context_parts = []
    
    for doc in docs:
        filename = doc.metadata.get("filename", "Unknown file")
        instruments = doc.metadata.get("instruments", [])
        duration = doc.metadata.get("duration", None)
        
        # Extract additional metadata
        genres = doc.metadata.get("genres", [])
        tags = doc.metadata.get("tags", [])
        performers = doc.metadata.get("performers", [])
        authors = doc.metadata.get("authors", [])
        
        
        # Format duration
        if duration:
            total_seconds = duration // 1000
            minutes = total_seconds // 60
            seconds = total_seconds % 60
            duration_str = f"{minutes}.{str(seconds).zfill(2)} minutes"
        else:
            duration_str = ""
        
        unique_files.add(filename)
        
        # Build metadata string
        metadata_parts = []
        if instruments:
            metadata_parts.append(f"Instruments: {', '.join(instruments)}")
        if duration_str:
            metadata_parts.append(f"Duration: {duration_str}")
        if genres:
            metadata_parts.append(f"Genres: {', '.join(genres)}")
        if tags:
            metadata_parts.append(f"Tags: {', '.join(tags)}")
        if performers:
            metadata_parts.append(f"Performers: {', '.join(performers)}")
        if authors:
            metadata_parts.append(f"Authors: {', '.join(authors)}")
       
        
        metadata_str = ", ".join(metadata_parts) if metadata_parts else "No additional metadata"
        
        context_parts.append(
            f"From {filename}: {doc.page_content}\nMetadata: {metadata_str}"
        )
    
    context = "\n\n".join(context_parts)
    num_audio_files = len(unique_files)
    
    prompt = f"""You are an AI assistant with expertise in music and musical instruments.

CONTEXT:
- Classification reasoning: {reasoning}
- Database contains {total_files} total files
- Retrieved information from {num_audio_files} relevant file(s)

{f"Previous conversation:{conversation_history}" if conversation_history else ""}

RETRIEVED INFORMATION:
{context}

QUESTION: {question}

Provide a concise and direct answer using the retrieved information and your music knowledge. Reference the specific files when relevant. Consider all metadata including genres, tags, performers, artists, and other musical attributes when formulating your response."""

    try:
        openai_messages = [
            {"role": "system", "content": f"You are a helpful music assistant answering questions using transcription context and general music knowledge. You have access to {num_audio_files} relevant file(s) with rich metadata including genres, tags, performers, and other musical attributes. Maintain conversation context."}
        ]
        
        # Add conversation history
        for msg in messages[-6:]:
            openai_messages.append({"role": msg["role"], "content": msg["content"]})
        
        # Add current context
        openai_messages.append({"role": "user", "content": prompt})
        
        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=openai_messages,
            temperature=0.3,
            max_tokens=600
        )
        
        answer = response.choices[0].message.content
        print(f"🤖 Context-based answer (using {num_audio_files} files):", answer)
        
        # Update messages with assistant's response
        messages.append({"role": "assistant", "content": answer})
        
        return {
            "question": question,
            "docs": docs,
            "answer": answer,
            "num_audio_files": num_audio_files,
            "audio_files": list(unique_files),
            "messages": messages,
            "thread_id": state.get("thread_id", "default"),
            "total_files": total_files,
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": reasoning
        }
        
    except Exception as e:
        print(f"Error in answer_with_context: {str(e)}")
        error_msg = f"Sorry, I encountered an error: {str(e)}"
        messages.append({"role": "assistant", "content": error_msg})
        
        return {
            "question": question,
            "docs": docs,
            "answer": error_msg,
            "num_audio_files": num_audio_files,
            "audio_files": list(unique_files),
            "messages": messages,
            "thread_id": state.get("thread_id", "default"),
            "total_files": total_files,
            "classification_confidence": state.get("classification_confidence", 0.5),
            "classification_reasoning": reasoning
        }
# Build the enhanced StateGraph
builder = StateGraph(state_schema=ChatState)

# Add nodes with the new intelligent classifier
builder.add_node("classifier", RunnableLambda(intelligent_classify_question))
builder.add_node("direct_answer", RunnableLambda(enhanced_direct_answer))
builder.add_node("retriever", RunnableLambda(retrieve_docs))
builder.add_node("context_answer", RunnableLambda(answer_with_context))

# Set entry point
builder.set_entry_point("classifier")

# Add conditional routing
builder.add_conditional_edges(
    "classifier",
    route_question,
    {
        "direct_answer": "direct_answer",
        "retriever": "retriever"
    }
)

# Add edges
builder.add_edge("retriever", "context_answer")
builder.add_edge("direct_answer", "__end__")
builder.add_edge("context_answer", "__end__")

# Compile the graph with memory
chat_graph = builder.compile(checkpointer=memory)

# Global thread storage for session management
active_threads = {}

async def run_chatbot(question: str, user_id: str = None, thread_id: str = None):
    """Run the chatbot with the given question and maintain conversation memory"""
    try:
        # Generate thread_id if not provided
        if not thread_id:
            if user_id:
                thread_id = f"user_{user_id}"
            else:
                thread_id = "default_thread"
        
        # Create config for thread-specific memory
        config = {
            "configurable": {
                "thread_id": thread_id,
            }
        }
        
        # Get total files count
        total_files = await Documents.all().count() or 0
        
        # Get existing conversation history from memory
        existing_messages = []
        if thread_id in active_threads:
            existing_messages = active_threads[thread_id].get("messages", [])
        
        # Prepare initial state
        initial_state = {
            "question": question,
            "docs": [],
            "answer": "",
            "needs_retrieval": False,
            "total_files": total_files,
            "messages": existing_messages.copy(),
            "thread_id": thread_id
        }
        
        # Run the graph
        result = chat_graph.invoke(initial_state, config=config)
        
        # Update active threads with conversation history
        active_threads[thread_id] = {
            "messages": result.get("messages", []),
            "last_activity": datetime.utcnow()
        }
        
        # Clean up old threads (optional - keep last 24 hours)
        current_time = datetime.utcnow()
        threads_to_remove = []
        for tid, thread_data in active_threads.items():
            if (current_time - thread_data["last_activity"]).total_seconds() > 86400:  # 24 hours
                threads_to_remove.append(tid)
        
        for tid in threads_to_remove:
            del active_threads[tid]
        
        return result
        
    except Exception as e:
        print(f"Error in run_chatbot: {str(e)}")
        return {
            "question": question,
            "answer": f"Sorry, I encountered an error: {str(e)}",
            "docs": [],
            "needs_retrieval": False,
            "messages": [],
            "thread_id": thread_id or "default"
        }

# Additional utility functions for memory management
def get_conversation_history(thread_id: str) -> List[Dict[str, Any]]:
    """Get conversation history for a specific thread"""
    return active_threads.get(thread_id, {}).get("messages", [])

def clear_conversation_history(thread_id: str) -> bool:
    """Clear conversation history for a specific thread"""
    if thread_id in active_threads:
        del active_threads[thread_id]
        return True
    return False

def get_active_threads() -> List[str]:
    """Get list of active thread IDs"""
    return list(active_threads.keys())
# Rest of your existing functions remain the same...
async def transcribe_fileOld(file_id: str = None, file_path: str = None):
    """
    Transcribe an audio/video file using Whisper.
    You can provide either a MongoDB document id (file_id) or a direct file_path.
    If file_id is provided, fetch file info from DB and download from S3 to temp folder if not already present.
    If file_path is provided, transcribe directly.
    """
    # If file_path is not provided, fetch from DB and S3
    if not file_path:
        if not file_id:
            return {"error": "Either file_id or file_path must be provided."}
        # Fetch document from MongoDB
        doc = await Documents.get(file_id)
        if not doc:
            return {"error": "File not found in database."}
        # Prepare temp file path
        file_path = os.path.join(TEMP_DIR, doc.fileName)
        # Download from S3 only if file does not exist in temp
        if not os.path.exists(file_path):
            key = f"{doc.hash}/{doc.fileName}"
            s3_client.download_file(S3_BUCKET, key, file_path)

    # Transcribe using Whisper
    try:
        transcription = transcribe_audio(file_path)
    except Exception as e:
        return {"error": f"Transcription failed: {str(e)}"}

    # If file_id is provided, update the document in MongoDB
    if file_id:
        await Documents.get_motor_collection().update_one(
            {"_id": doc.id},
            {"$set": {"transcription": transcription, "updated_at": datetime.utcnow()}}
        )

    # Optionally remove temp file after transcription
    if os.path.exists(file_path):
        os.remove(file_path)

    return {"transcription": transcription}

async def transcribe_file(file_id: str = None, file_path: str = None):
    """
    Transcribe an audio/video file using Whisper asynchronously.
    You can provide either a MongoDB document id (file_id) or a direct file_path.
    If file_id is provided, fetch file info from DB and download from S3 to temp folder if not already present.
    If file_path is provided, transcribe directly.
    """
    # If file_path is not provided, fetch from DB and S3
    if not file_path:
        if not file_id:
            return {"error": "Either file_id or file_path must be provided."}
        # Fetch document from MongoDB
        doc = await Documents.get(file_id)
        if not doc:
            return {"error": "File not found in database."}
        # Prepare temp file path
        file_path = os.path.join(TEMP_DIR, doc.fileName)
        # Download from S3 only if file does not exist in temp
        if not os.path.exists(file_path):
            key = f"{doc.hash}/{doc.fileName}"
            s3_client.download_file(S3_BUCKET, key, file_path)

    # Transcribe using Whisper asynchronously
    try:
        loop = asyncio.get_event_loop()
        transcription = await loop.run_in_executor(None, transcribe_audio, file_path)
    except Exception as e:
        return {"error": f"Transcription failed: {str(e)}"}

    # If file_id is provided, update the document in MongoDB
    if file_id:
        await Documents.get_motor_collection().update_one(
            {"_id": doc.id},
            {"$set": {"transcription": transcription, "updated_at": datetime.utcnow()}}
        )

    # Optionally remove temp file after transcription
    if os.path.exists(file_path):
        os.remove(file_path)

    return {"transcription": transcription}

async def extract_parameters_from_transcription(file_id: str):
    """
    Fetch the document by file_id, extract parameters from its transcription,
    save the parameters in the document, and return them.
    """
    # Fetch the document from the database
    doc = await Documents.get(file_id)
    if not doc:
        return {"error": "File not found in database."}
    if not doc.transcription:
        return {"error": "No transcription found for this file."}

    try:
        # Extract parameters from the transcription
        parameters = fetch_parameters(doc.transcription)
        # Save parameters to the document
        doc.parameters = parameters
        doc.updated_at = datetime.utcnow()
        await doc.save()
        return {"parameters": parameters}
    except Exception as e:
        return {"error": f"Parameter extraction failed: {str(e)}"}

async def list_documents():
    """
    Get a list of all documents in the database, excluding the hash field.
    """
    docs = await Documents.find(
        {"deleted": False},
        sort=[("-created_at")]
    ).to_list()
    result = []
    for doc in docs:
        doc_dict = doc.model_dump(by_alias=True)
        doc_dict.pop("hash", None)
        print("id", doc_dict["_id"])
        doc_dict["id"]= str(doc_dict["_id"])
        # Convert id to string for JSON serialization
        if "id" in doc_dict and doc_dict["id"] is not None:
            doc_dict["id"] = str(doc_dict["_id"])
        result.append(doc_dict)
    return {"documents": result}

async def stream_media_file(file_id: str):
    """
    Streams the audio or video file associated with the given file_id to the frontend.
    If the file does not exist in the temp folder, fetch it from S3.
    """
    # Fetch the document from the database
    doc = await Documents.get(file_id)
    if not doc:
        return {"error": "File not found in database."}
    if not doc.file_url:
        return {"error": "File URL not found for this file."}

    # Get the file extension to determine content type
    file_ext = os.path.splitext(doc.fileName)[1].lower()
    content_type = "application/octet-stream"
    if file_ext in [".mp3", ".mpeg"]:
        content_type = "audio/mpeg"
    elif file_ext == ".mp4":
        content_type = "video/mp4"
    elif file_ext == ".wav":
        content_type = "audio/wav"
    elif file_ext == ".mkv":
        content_type = "video/x-matroska"
    elif file_ext == ".pdf":
        content_type = "application/pdf"

    # The file is stored locally in TEMP_DIR with <id><ext>
    local_file_path = os.path.join(TEMP_DIR, f"{str(doc.id)}{file_ext}")
    if not os.path.exists(local_file_path):
        # Download from S3 if not present locally
        key = f"{doc.hash}/{doc.fileName}"
        try:
            s3_client.download_file(S3_BUCKET, key, local_file_path)
        except Exception as e:
            return {"error": f"Failed to download file from S3: {str(e)}"}

    def iterfile():
        with open(local_file_path, "rb") as file_like:
            while chunk := file_like.read(1024 * 1024):
                yield chunk

    return StreamingResponse(iterfile(), media_type=content_type)

async def hard_delete_file(file_id: str):
    """
    Deletes the file associated with the given file_id from S3 and MongoDB.
    """
    # Fetch the document from the database
    doc = await Documents.get(file_id)
    if not doc:
        return {"error": "File not found in database."}

    # Delete from S3
    key = f"{doc.hash}/{doc.fileName}"
    try:
        s3_client.delete_object(Bucket=S3_BUCKET, Key=key)
    except Exception as e:
        return {"error": f"Failed to delete file from S3: {str(e)}"}

    # Delete from MongoDB
    await doc.delete()
    
    return {"message": "File deleted successfully"}

async def soft_delete_file(file_id: str):
    """
    Soft deletes the file associated with the given file_id in MongoDB.
    """
    # Fetch the document from the database
    doc = await Documents.get(file_id)
    if not doc:
        return {"error": "File not found in database."}

    # Soft delete in MongoDB
    doc.deleted = True
    await doc.save()
    
    return {"message": "File soft-deleted successfully"}