from beanie import Document,PydanticObjectId
from pydantic import Field,BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class InstrumentInfo(BaseModel):
    """Individual instrument detection info"""
    name: str
    duration: float
    percentage: float
class InstrumentAnalysis(BaseModel):
    """Complete instrument analysis results"""
    success: bool
    total_duration: float
    confidence_threshold: float
    instruments_count: int
    instruments: List[InstrumentInfo]
    analyzed_at: Optional[datetime] = Field(default_factory=datetime.utcnow)
    model_version: Optional[str] = Field(default="Cnn14_mAP=0.431")
    processing_time: Optional[float] = None
    error: Optional[str] = None
class Documents(Document):
    id: Optional[PydanticObjectId] = Field(alias="_id", default=None)
    fileName: str = Field(..., min_length=2, max_length=100)
    fileFormat: str 
    fileSource: Optional[int] = Field(default=None, gt=0)
    hash: str = Field(..., min_length=2, max_length=100)
    fileSize: int
    transcription: Optional[str] 
    instrument_analysis: Optional[InstrumentAnalysis] = Field(default=None)
    file_url: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    parameters: Optional[dict] = Field(default=None)
    duration: Optional[float] = None
    deleted: bool = Field(default=False)

    class Settings:
        name = "documents"