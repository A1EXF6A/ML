from pymongo import MongoClient
from backend.config import MONGO_URI, DATABASE_NAME

class MongoDBClient:
    _instance = None

    @classmethod
    def get_client(cls):
        if cls._instance is None:
            # Connect to MongoDB with timeout
            cls._instance = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
        return cls._instance

    @classmethod
    def get_db(cls):
        return cls.get_client()[DATABASE_NAME]

def get_database():
    return MongoDBClient.get_db()
