from app import db
from datetime import datetime

class Model(db.Model):
    """模型文件模型"""
    __tablename__ = 'models'
    
    id = db.Column(db.Integer, primary_key=True)
    model_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.BigInteger)
    upload_user_id = db.Column(db.Integer)
    project_name = db.Column(db.String(255))
    status = db.Column(db.String(20), default='pending')
    parsed_data = db.Column(db.JSON)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    parsed_at = db.Column(db.DateTime)
    
    def to_dict(self):
        return {
            'id': self.id,
            'model_name': self.model_name,
            'file_path': self.file_path,
            'file_size': self.file_size,
            'project_name': self.project_name,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'parsed_at': self.parsed_at.isoformat() if self.parsed_at else None
        }
