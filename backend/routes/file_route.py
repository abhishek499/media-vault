import os
from fastapi import APIRouter, UploadFile, File, Form
from pydantic import BaseModel
from controllers.file_controller import (upload_file_to_s3, transcribe_file,extract_parameters_from_transcription, list_documents, transcribe_fileOld,stream_media_file, hard_delete_file, soft_delete_file, run_chatbot,fetch_instruments_details,store_vector_to_pinecone)
from typing import Optional, List
router = APIRouter()
class ChatInput(BaseModel):
    question: str
class FetchInstrument(BaseModel):
    # transcription: str
    file_id: str
   
class TranscribeRequest(BaseModel):
    file_id: str = None
    file_path: str = None


class FetchParamsRequest(BaseModel):
    # transcription: str
    file_id: str
class FileData(BaseModel):
    file_id: str
    file: object # This could be file content, file path, or base64 encoded data
    # metadata: Optional[dict] = None

class StoreResponse(BaseModel):
    success: bool
    message: str
    file_id: str
    vectors_stored: int

@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    return await upload_file_to_s3(file)

@router.post("/transcribe")
async def transcribe(request: TranscribeRequest):
    """
    Transcribe a file by file_id (from DB/S3).
    """
    if request.file_id or request.file_path:
        return await transcribe_file(file_id=request.file_id, file_path=request.file_path)
    else:
        return {"error": "Provide file_id in JSON body."}
    
@router.post("/transcribe2")
async def transcribe(request: TranscribeRequest):
    """
    Transcribe a file by file_id (from DB/S3).
    """
    if request.file_id or request.file_path:
        return await transcribe_fileOld(file_id=request.file_id, file_path=request.file_path)
    else:
        return {"error": "Provide file_id in JSON body."}

@router.post("/fetchparams")
async def fetch_params(request: FetchParamsRequest):
    """
    Extract parameters from a transcription string.
    """
    return await extract_parameters_from_transcription(request.file_id)

@router.get("/allfiles")
async def get_files():
    """
    Get a list of all documents in the database, excluding the hash field.
    """
    return await list_documents()

@router.post("/allfiles")
async def get_files():
    """
    Get a list of all documents in the database, excluding the hash field.
    """
    return await list_documents()

@router.get("/stream/{file_id}")
async def stream_file(file_id: str):
    return await stream_media_file(file_id)

@router.delete("/hard_delete/{file_id}")
async def delete_file(file_id: str):
    """
    Delete a file by file_id.
    """
    # Implement the delete logic here
    return await hard_delete_file(file_id)

@router.delete("/soft_delete/{file_id}")
async def delete_file(file_id: str):
    """
    Delete a file by file_id.
    """
    # Implement the delete logic here
    return await soft_delete_file(file_id)
@router.post("/chat")
async def chat_with_transcription(input: ChatInput):
    try:
        result = await run_chatbot(input.question,thread_id="1")
        return {"question": input.question, "answer": result["answer"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chatbot failed: {str(e)}")
    
@router.post("/find")
async def find_instrument():
    try:
       
        result = await fetch_instruments_details("685e76914561f654090a805e")
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chatbot failed: {str(e)}") 
@router.post("/store", response_model=StoreResponse)
async def store_data(data: FileData):
    """
    Store file data as vectors in Pinecone
    """
    try:
        print("Storing data to Pinecone...",data.file)
        result =  store_vector_to_pinecone(
            file_id=data.file_id,
            file=data.file,
            # metadata=data.metadata
        )
        
        # return StoreResponse(
        #     success=result["success"],
        #     message=result["message"],
        #     file_id=result["file_id"],
        #     vectors_stored=result["vectors_stored"]
        # )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Storage failed: {str(e)}")
