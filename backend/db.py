import os
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
from models.file_model import Documents

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb+srv://abhishekshukla:4H6QsDFwRBzMiZ6e@cluster0.jjtnloc.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0")

async def init_db():
    client = AsyncIOMotorClient(MONGODB_URL)
    database = client["mediaVault"]
    await init_beanie(database=database, document_models=[Documents])